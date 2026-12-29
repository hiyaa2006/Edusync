import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  buildEmptyRevisionPlan,
  createEmptyDatabase,
  getMasteryBand,
  hashPassword,
  retrieveCitationsForQuestion,
  verifyPassword,
  type StoredUser,
} from './server/store.ts';
import type {
  DashboardSummary,
  DoubtEntry,
  PerformanceOverview,
  QuizAttemptResult,
  TopicMastery,
  User,
} from './src/types/api.ts';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const REFRESH_COOKIE_NAME = 'edusync_refresh';
const ACCESS_TTL_SECONDS = 60 * 30;
const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const db = createEmptyDatabase();

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signJwt(payload: Record<string, unknown>, ttlSeconds: number): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds }));
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(user: StoredUser): User {
  const { password_hash: _h, password_salt: _s, ...publicUser } = user;
  return publicUser;
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const result: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function isSecureRequest(req?: Request): boolean {
  if (req) {
    if (req.secure) return true;
    const proto = req.headers['x-forwarded-proto'];
    if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  }
  return process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https://'));
}

function setRefreshCookie(res: Response, token: string, req?: Request): void {
  const isHttps = isSecureRequest(req);
  const attrs = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/api/v1/auth',
    `Max-Age=${Math.floor(REFRESH_TTL_MS / 1000)}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) attrs.push('Secure', 'Partitioned');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearRefreshCookie(res: Response, req?: Request): void {
  const isHttps = isSecureRequest(req);
  const attrs = [
    `${REFRESH_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/api/v1/auth',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) attrs.push('Secure', 'Partitioned');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function issueTokenPair(res: Response, user: StoredUser, req?: Request) {
  const accessToken = signJwt({ sub: user.id, role: user.role, email: user.email }, ACCESS_TTL_SECONDS);
  const rawRefresh = crypto.randomBytes(32).toString('base64url');
  const refreshHash = crypto.createHash('sha256').update(rawRefresh).digest('hex');
  db.refreshTokens.set(refreshHash, user.id);
  setRefreshCookie(res, rawRefresh, req);
  return {
    access_token: accessToken,
    refresh_token: rawRefresh,
    token_type: 'bearer' as const,
    expires_in: ACCESS_TTL_SECONDS,
    user: sanitizeUser(user),
  };
}

interface AuthedRequest extends Request {
  user?: StoredUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload || typeof payload.sub !== 'string') {
    res.status(401).json({ detail: 'Session expired or invalid token.' });
    return;
  }
  const user = db.users.get(payload.sub);
  if (!user) {
    res.status(401).json({ detail: 'Account not found.' });
    return;
  }
  req.user = user;
  next();
}

function requireStudent(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'STUDENT') {
      res.status(403).json({
        detail: 'Access restricted to STUDENT accounts.',
        code: 'ROLE_FORBIDDEN',
      });
      return;
    }
    next();
  });
}

function computePerformance(userId: string): PerformanceOverview {
  const attempts = db.attempts.get(userId) || [];
  const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
  const topicBuckets = new Map<
    string,
    {
      class_code: string;
      subject: string;
      scores: number[];
      totalQuestions: number;
      lastPracticed: string;
      quizId: string;
    }
  >();

  for (const quiz of db.quizzes) {
    if (!enrolled.has(quiz.class_id)) continue;
    const qAttempts = attempts.filter((a) => a.quiz_id === quiz.id);
    if (qAttempts.length === 0) continue;
    const bucket = topicBuckets.get(quiz.topic) || {
      class_code: quiz.class_code,
      subject: quiz.subject,
      scores: [],
      totalQuestions: 0,
      lastPracticed: qAttempts[0].submitted_at,
      quizId: quiz.id,
    };
    for (const att of qAttempts) {
      bucket.scores.push(att.score_percent);
      bucket.totalQuestions += att.total_questions;
      if (att.submitted_at > bucket.lastPracticed) bucket.lastPracticed = att.submitted_at;
    }
    topicBuckets.set(quiz.topic, bucket);
  }

  const topic_mastery: TopicMastery[] = Array.from(topicBuckets.entries()).map(([topic, data]) => {
    const avgScore = Math.round(data.scores.reduce((s, v) => s + v, 0) / data.scores.length);
    return {
      topic,
      class_code: data.class_code,
      subject: data.subject,
      score: avgScore,
      attempt_count: data.scores.length,
      question_count: data.totalQuestions,
      band: getMasteryBand(avgScore),
      last_practiced: data.lastPracticed,
      recommended_quiz_id: data.quizId,
    };
  });

  topic_mastery.sort((a, b) => a.score - b.score);
  const weak_topics = topic_mastery.filter((t) => t.score < 60);
  const overall_mastery =
    topic_mastery.length > 0
      ? Math.round(topic_mastery.reduce((s, t) => s + t.score, 0) / topic_mastery.length)
      : 0;

  const sortedAttempts = [...attempts].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));
  const totalQuestions = attempts.reduce((sum, a) => sum + a.total_questions, 0);

  return {
    overall_mastery,
    overall_band: getMasteryBand(overall_mastery),
    total_attempts: attempts.length,
    total_questions_answered: totalQuestions,
    sample_size_note:
      attempts.length === 0
        ? ''
        : `Based on ${attempts.length} recorded attempt${attempts.length === 1 ? '' : 's'} (${totalQuestions} questions).`,
    topic_mastery,
    weak_topics,
    progress_trend: sortedAttempts.map((att) => ({
      date: att.submitted_at.slice(0, 10),
      label: new Date(att.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      score: att.score_percent,
      attempts: 1,
    })),
    quiz_history: [...sortedAttempts].reverse().map((att) => {
      const quizMeta = db.quizzes.find((q) => q.id === att.quiz_id);
      return {
        attempt_id: att.attempt_id,
        quiz_id: att.quiz_id,
        title: att.quiz_title,
        class_code: att.class_code,
        topic: quizMeta?.topic || '',
        score: att.score_percent,
        question_count: att.total_questions,
        submitted_at: att.submitted_at,
        band: att.mastery_band,
      };
    }),
  };
}

function getScopedClasses(userId: string) {
  const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
  return db.classes
    .filter((c) => enrolled.has(c.id))
    .map((cls) => ({
      ...cls,
      units: cls.units.map((u) => {
        const publishedResources = u.resources.filter((r) => r.published);
        return {
          ...u,
          total_resources: publishedResources.length,
          completed_resources: Math.min(u.completed_resources, publishedResources.length),
          resources: publishedResources,
        };
      }),
      published_resource_count: cls.units.reduce(
        (sum, u) => sum + u.resources.filter((r) => r.published).length,
        0
      ),
    }));
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();

  api.use('/auth', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'POST' && req.path === '/refresh') {
      const origin = req.headers.origin;
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host && !originHost.startsWith('localhost:')) {
            res.status(403).json({ detail: 'Invalid request origin.' });
            return;
          }
        } catch {
          res.status(403).json({ detail: 'Malformed origin header.' });
          return;
        }
      }
    }
    next();
  });

  // --- AUTH ---
  api.post('/auth/login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ detail: 'Email and password are required.' });
      return;
    }
    const found = Array.from(db.users.values()).find((u) => u.email.toLowerCase() === email);
    if (!found || !verifyPassword(password, found.password_hash, found.password_salt)) {
      res.status(401).json({ detail: 'Incorrect email or password.' });
      return;
    }
    res.json(issueTokenPair(res, found, req));
  });

  api.post('/auth/register', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
    if (!email || !email.includes('@') || password.length < 8 || fullName.length < 2) {
      res.status(400).json({ detail: 'Provide a valid email, full name, and a password of at least 8 characters.' });
      return;
    }
    const exists = Array.from(db.users.values()).some((u) => u.email.toLowerCase() === email);
    if (exists) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const newUser: StoredUser = {
      id,
      email,
      full_name: fullName,
      role: 'STUDENT',
      program: '',
      term: '',
      created_at: new Date().toISOString(),
      password_hash: hash,
      password_salt: salt,
    };
    db.users.set(id, newUser);
    db.enrolledClassIds.set(id, new Set());
    db.attempts.set(id, []);
    db.doubts.set(id, []);
    db.revisionPlans.set(id, buildEmptyRevisionPlan(id));
    res.status(201).json(issueTokenPair(res, newUser, req));
  });

  api.post('/auth/refresh', (req: Request, res: Response) => {
    const cookies = parseCookies(req);
    const provided =
      (typeof req.body?.refresh_token === 'string' && req.body.refresh_token) ||
      cookies[REFRESH_COOKIE_NAME];
    if (!provided) {
      res.status(401).json({ detail: 'Refresh token missing.' });
      return;
    }
    const providedHash = crypto.createHash('sha256').update(provided).digest('hex');
    const userId = db.refreshTokens.get(providedHash);
    if (!userId) {
      clearRefreshCookie(res, req);
      res.status(401).json({ detail: 'Refresh token invalid or revoked.' });
      return;
    }
    const user = db.users.get(userId);
    if (!user) {
      db.refreshTokens.delete(providedHash);
      clearRefreshCookie(res, req);
      res.status(401).json({ detail: 'Account not found.' });
      return;
    }
    db.refreshTokens.delete(providedHash);
    res.json(issueTokenPair(res, user, req));
  });

  api.post('/auth/logout', (req: Request, res: Response) => {
    const cookies = parseCookies(req);
    const provided =
      (typeof req.body?.refresh_token === 'string' && req.body.refresh_token) ||
      cookies[REFRESH_COOKIE_NAME];
    if (provided) {
      const providedHash = crypto.createHash('sha256').update(provided).digest('hex');
      db.refreshTokens.delete(providedHash);
    }
    clearRefreshCookie(res, req);
    res.json({ ok: true });
  });

  api.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json(sanitizeUser(req.user!));
  });

  // --- DASHBOARD ---
  api.get('/dashboard/me', requireStudent, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const classes = getScopedClasses(user.id);
    const enrolled = db.enrolledClassIds.get(user.id) || new Set<string>();
    const plan = db.revisionPlans.get(user.id) || buildEmptyRevisionPlan(user.id);
    const perf = computePerformance(user.id);

    const overallProgress =
      classes.length > 0
        ? Math.round(classes.reduce((s, c) => s + c.progress_percent, 0) / classes.length)
        : 0;

    const upcomingAssignments = db.assignments
      .filter((a) => enrolled.has(a.class_id) && a.status !== 'graded')
      .map((a) => ({
        id: a.id,
        title: a.title,
        class_code: a.class_code,
        kind: 'assignment' as const,
        due_date: a.due_date,
        status: a.status === 'pending_review' ? 'Pending review' : 'Due soon',
        route: '/assignments',
      }));

    const upcomingAssessments = db.quizzes
      .filter((q) => enrolled.has(q.class_id) && q.kind === 'assigned_assessment' && q.due_date)
      .map((q) => ({
        id: q.id,
        title: q.title,
        class_code: q.class_code,
        kind: 'assessment' as const,
        due_date: q.due_date!,
        status: q.best_score !== null ? `Best: ${q.best_score}%` : 'Assigned',
        route: `/practice?quiz=${q.id}`,
      }));

    const weakest = perf.topic_mastery[0];
    const summary: DashboardSummary = {
      student_name: user.full_name,
      term: user.term,
      overall_progress: overallProgress,
      total_attempts: perf.total_attempts,
      classes_count: classes.length,
      today_tasks: plan.tasks.filter((t) => t.day_index === 0),
      upcoming_deadlines: [...upcomingAssignments, ...upcomingAssessments]
        .sort((a, b) => a.due_date.localeCompare(b.due_date))
        .slice(0, 5),
      recommended_action: weakest
        ? {
            title: `Revisit ${weakest.topic} (${weakest.class_code})`,
            description: `Latest average is ${weakest.score}% across ${weakest.attempt_count} attempt${weakest.attempt_count === 1 ? '' : 's'} (${weakest.question_count} questions).`,
            cta_label: 'Start focused practice',
            route: weakest.recommended_quiz_id ? `/practice?quiz=${weakest.recommended_quiz_id}` : '/practice',
            basis_note: `Sample size: ${weakest.attempt_count} attempt${weakest.attempt_count === 1 ? '' : 's'} · ${weakest.band}`,
          }
        : null,
      recent_classes: classes.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        progress_percent: c.progress_percent,
        published_resource_count: c.published_resource_count,
      })),
    };
    res.json(summary);
  });

  // --- CLASSES ---
  api.get('/classes', requireStudent, (req: AuthedRequest, res: Response) => {
    const classes = getScopedClasses(req.user!.id);
    res.json({ items: classes, total: classes.length, page: 1, page_size: 20, has_next: false });
  });

  api.get('/classes/:classId', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    if (!enrolled.has(req.params.classId)) {
      res.status(403).json({ detail: 'You are not enrolled in this class.' });
      return;
    }
    const found = getScopedClasses(userId).find((c) => c.id === req.params.classId);
    if (!found) {
      res.status(404).json({ detail: 'Class not found.' });
      return;
    }
    res.json(found);
  });

  const handleJoinClass = (req: AuthedRequest, res: Response) => {
    const code = typeof req.body?.join_code === 'string' ? req.body.join_code.trim().toUpperCase() : '';
    if (!code) {
      res.status(400).json({ detail: 'Please enter a class join code.' });
      return;
    }
    const found = db.availableJoinCodes.get(code);
    if (!found) {
      res.status(404).json({ detail: `No active class matched join code "${code}".` });
      return;
    }
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    enrolled.add(found.id);
    db.enrolledClassIds.set(userId, enrolled);
    res.status(201).json({ message: `Joined ${found.code} — ${found.title}`, class: found });
  };

  api.post('/classes/join', requireStudent, handleJoinClass);
  api.post('/classes/:classId/join', requireStudent, handleJoinClass);

  // --- STUDY MATERIALS ---
  api.get('/materials', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    const classId = typeof req.query.class_id === 'string' ? req.query.class_id : '';
    const materialType = typeof req.query.material_type === 'string' ? req.query.material_type : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.page_size) || 20));

    if (classId && !enrolled.has(classId)) {
      res.status(403).json({ detail: 'Cannot access materials for an unenrolled class.' });
      return;
    }

    const userConf = db.flashcardConfidence.get(userId) || {};
    const filtered = db.materials
      .filter((m) => m.published && enrolled.has(m.class_id))
      .filter((m) => !classId || m.class_id === classId)
      .filter((m) => !materialType || m.material_type === materialType)
      .filter((m) => {
        if (!search) return true;
        return (
          m.title.toLowerCase().includes(search) ||
          m.body.toLowerCase().includes(search) ||
          m.unit_title.toLowerCase().includes(search) ||
          m.class_code.toLowerCase().includes(search)
        );
      })
      .map((m) => ({
        ...m,
        flashcards: m.flashcards?.map((fc) => ({
          ...fc,
          confidence: userConf[fc.id] || fc.confidence,
        })),
      }));

    const start = (page - 1) * pageSize;
    res.json({
      items: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page,
      page_size: pageSize,
      has_next: start + pageSize < filtered.length,
    });
  });

  api.patch('/flashcards/:cardId/confidence', requireStudent, (req: AuthedRequest, res: Response) => {
    const level = req.body?.confidence;
    if (level !== 'review_again' && level !== 'got_it' && level !== 'mastered') {
      res.status(400).json({ detail: 'Invalid confidence value.' });
      return;
    }
    const userId = req.user!.id;
    const map = db.flashcardConfidence.get(userId) || {};
    map[req.params.cardId] = level;
    db.flashcardConfidence.set(userId, map);
    res.json({ card_id: req.params.cardId, confidence: level });
  });

  // --- QUIZZES ---
  api.get('/quizzes', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    const attempts = db.attempts.get(userId) || [];
    const classId = typeof req.query.class_id === 'string' ? req.query.class_id : '';
    if (classId && !enrolled.has(classId)) {
      res.status(403).json({ detail: 'Cannot access quizzes for an unenrolled class.' });
      return;
    }
    const items = db.quizzes
      .filter((q) => enrolled.has(q.class_id))
      .filter((q) => !classId || q.class_id === classId)
      .map(({ answer_key: _key, questions: _qs, instructions: _ins, ...summary }) => {
        const qAttempts = attempts.filter((a) => a.quiz_id === summary.id);
        return {
          ...summary,
          attempt_count: qAttempts.length,
          best_score: qAttempts.length > 0 ? Math.max(...qAttempts.map((a) => a.score_percent)) : null,
          last_attempted_at: qAttempts.length > 0 ? qAttempts[qAttempts.length - 1].submitted_at : null,
        };
      });
    res.json({ items, total: items.length, page: 1, page_size: 20, has_next: false });
  });

  api.get('/quizzes/:quizId', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    const quiz = db.quizzes.find((q) => q.id === req.params.quizId);
    if (!quiz) {
      res.status(404).json({ detail: 'Quiz not found.' });
      return;
    }
    if (!enrolled.has(quiz.class_id)) {
      res.status(403).json({ detail: 'Not enrolled in this quiz’s class.' });
      return;
    }
    const { answer_key: _hidden, ...safeQuiz } = quiz;
    const attempts = (db.attempts.get(userId) || []).filter((a) => a.quiz_id === quiz.id);
    res.json({
      ...safeQuiz,
      attempt_count: attempts.length,
      best_score: attempts.length > 0 ? Math.max(...attempts.map((a) => a.score_percent)) : null,
      last_attempted_at: attempts.length > 0 ? attempts[attempts.length - 1].submitted_at : null,
    });
  });

  api.post('/quizzes/:quizId/attempts', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const idempotencyKey = req.headers['idempotency-key'];
    const cacheKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? `quiz:${userId}:${req.params.quizId}:${idempotencyKey.trim()}`
        : null;
    if (cacheKey && db.idempotencyCache.has(cacheKey)) {
      const cached = db.idempotencyCache.get(cacheKey)!;
      res.status(cached.status).json({ ...(cached.body as QuizAttemptResult), idempotency_replayed: true });
      return;
    }
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    const quiz = db.quizzes.find((q) => q.id === req.params.quizId);
    if (!quiz) {
      res.status(404).json({ detail: 'Quiz not found.' });
      return;
    }
    if (!enrolled.has(quiz.class_id)) {
      res.status(403).json({ detail: 'Not enrolled in this quiz’s class.' });
      return;
    }

    const answers = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<
      string,
      string
    >;
    const timeTakenSeconds = Math.max(0, Math.min(7200, Number(req.body?.time_taken_seconds) || 0));

    let correctCount = 0;
    const breakdown = quiz.questions.map((q) => {
      const selected = typeof answers[q.id] === 'string' ? answers[q.id] : null;
      const key = quiz.answer_key[q.id];
      const isCorrect = Boolean(selected && key && selected === key.correct_option_id);
      if (isCorrect) correctCount += 1;
      return {
        question_id: q.id,
        prompt: q.prompt,
        selected_option_id: selected,
        correct_option_id: key.correct_option_id,
        is_correct: isCorrect,
        explanation: key.explanation,
        source_citation: key.source_citation,
        topic: q.topic,
      };
    });

    const scorePercent = Math.round((correctCount / quiz.questions.length) * 100);
    const existing = db.attempts.get(userId) || [];
    const result: QuizAttemptResult = {
      attempt_id: `att_${crypto.randomUUID().slice(0, 8)}`,
      quiz_id: quiz.id,
      quiz_title: quiz.title,
      class_code: quiz.class_code,
      score_percent: scorePercent,
      correct_count: correctCount,
      total_questions: quiz.questions.length,
      time_taken_seconds: timeTakenSeconds,
      submitted_at: new Date().toISOString(),
      mastery_band: getMasteryBand(scorePercent),
      attempt_number: existing.filter((a) => a.quiz_id === quiz.id).length + 1,
      breakdown,
    };
    existing.push(result);
    db.attempts.set(userId, existing);
    if (cacheKey) db.idempotencyCache.set(cacheKey, { status: 201, body: result });
    res.status(201).json(result);
  });

  // --- DOUBTS ---
  api.get('/doubts', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const classId = typeof req.query.class_id === 'string' ? req.query.class_id : '';
    const items = (db.doubts.get(userId) || [])
      .filter((d) => !classId || d.class_id === classId)
      .slice()
      .reverse();
    res.json({ items, total: items.length, page: 1, page_size: 30, has_next: false });
  });

  api.post('/doubts/ask', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    if (enrolled.size === 0) {
      res.status(400).json({ detail: 'Join a class before asking questions about teacher notes.' });
      return;
    }
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const classId = typeof req.body?.class_id === 'string' ? req.body.class_id.trim() : '';
    if (question.length < 4) {
      res.status(400).json({ detail: 'Please enter a more detailed question.' });
      return;
    }
    if (classId && !enrolled.has(classId)) {
      res.status(403).json({ detail: 'Cannot query notes for an unenrolled class.' });
      return;
    }
    const retrieval = retrieveCitationsForQuestion(db, question, enrolled, classId || undefined);
    const chosenClass = db.classes.find((c) => enrolled.has(c.id));
    if (!chosenClass) {
      res.status(400).json({ detail: 'No enrolled class records found.' });
      return;
    }
    const entry: DoubtEntry = {
      id: `dbt_${crypto.randomUUID().slice(0, 8)}`,
      class_id: chosenClass.id,
      class_code: chosenClass.code,
      subject: chosenClass.subject,
      question,
      answer: retrieval.abstained
        ? 'Insufficient grounded evidence in your published teacher notes to answer reliably.'
        : retrieval.citations[0].excerpt,
      abstained: retrieval.abstained,
      confidence_level: retrieval.confidence,
      abstention_reason: retrieval.abstained
        ? 'No published note excerpt met the evidence threshold.'
        : undefined,
      citations: retrieval.citations,
      forwarded_to_teacher: false,
      teacher_queue_status: 'not_forwarded',
      created_at: new Date().toISOString(),
    };
    const list = db.doubts.get(userId) || [];
    list.push(entry);
    db.doubts.set(userId, list);
    res.status(201).json(entry);
  });

  api.post('/doubts/:doubtId/forward', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const list = db.doubts.get(userId) || [];
    const target = list.find((d) => d.id === req.params.doubtId);
    if (!target) {
      res.status(404).json({ detail: 'Doubt entry not found.' });
      return;
    }
    target.forwarded_to_teacher = true;
    target.teacher_queue_status = 'queued';
    res.json(target);
  });

  // --- ASSIGNMENTS ---
  api.get('/assignments', requireStudent, (req: AuthedRequest, res: Response) => {
    const enrolled = db.enrolledClassIds.get(req.user!.id) || new Set<string>();
    const classId = typeof req.query.class_id === 'string' ? req.query.class_id : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    if (classId && !enrolled.has(classId)) {
      res.status(403).json({ detail: 'Cannot view assignments for an unenrolled class.' });
      return;
    }
    const items = db.assignments
      .filter((a) => enrolled.has(a.class_id))
      .filter((a) => !classId || a.class_id === classId)
      .filter((a) => !status || a.status === status);
    res.json({ items, total: items.length, page: 1, page_size: 20, has_next: false });
  });

  api.post('/assignments/:assignmentId/submissions', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const enrolled = db.enrolledClassIds.get(userId) || new Set<string>();
    const target = db.assignments.find((a) => a.id === req.params.assignmentId);
    if (!target) {
      res.status(404).json({ detail: 'Assignment not found.' });
      return;
    }
    if (!enrolled.has(target.class_id)) {
      res.status(403).json({ detail: 'Cannot submit to an unenrolled class assignment.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (content.length < 20) {
      res.status(400).json({ detail: 'Please write at least 20 characters before submitting.' });
      return;
    }
    const submission = {
      id: `sub_${crypto.randomUUID().slice(0, 8)}`,
      assignment_id: target.id,
      content,
      submitted_at: new Date().toISOString(),
      word_count: content.split(/\s+/).filter(Boolean).length,
      review_status: 'pending_teacher_review' as const,
      final_score: null,
      max_score: target.max_score,
      rubric_evaluations: target.rubric.map((r) => ({ ...r, awarded_points: null })),
    };
    target.status = 'pending_review';
    target.submission = submission;
    res.status(201).json({ assignment: target, submission });
  });

  // --- PERFORMANCE ---
  api.get('/performance/me', requireStudent, (req: AuthedRequest, res: Response) => {
    res.json(computePerformance(req.user!.id));
  });

  // --- REVISION PLANNER ---
  api.get('/revision-plans/me', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const plan = db.revisionPlans.get(userId) || buildEmptyRevisionPlan(userId);
    res.json(plan);
  });

  api.patch('/revision-tasks/:taskId', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const status = req.body?.status;
    if (status !== 'pending' && status !== 'completed' && status !== 'skipped') {
      res.status(400).json({ detail: 'Status must be pending, completed, or skipped.' });
      return;
    }
    const plan = db.revisionPlans.get(userId);
    if (!plan) {
      res.status(404).json({ detail: 'Revision plan not found.' });
      return;
    }
    const task = plan.tasks.find((t) => t.id === req.params.taskId);
    if (!task) {
      res.status(404).json({ detail: 'Revision task not found.' });
      return;
    }
    task.status = status;
    plan.completed_tasks = plan.tasks.filter((t) => t.status === 'completed').length;
    plan.skipped_tasks = plan.tasks.filter((t) => t.status === 'skipped').length;
    res.json({ task, plan });
  });

  api.post('/revision-plans/recalculate', requireStudent, (req: AuthedRequest, res: Response) => {
    const userId = req.user!.id;
    const plan = buildEmptyRevisionPlan(userId);
    db.revisionPlans.set(userId, plan);
    res.json(plan);
  });

  app.use('/api/v1', api);

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ detail: 'Endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`EduSync AI Student Portal listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
