import crypto from 'node:crypto';
import type {
  AssignmentItem,
  CitationChunk,
  DoubtEntry,
  EnrolledClass,
  MasteryBand,
  QuizAttemptResult,
  QuizDetail,
  RevisionPlan,
  StudyMaterial,
  User,
} from '../src/types/api.ts';

export interface StoredUser extends User {
  password_hash: string;
  password_salt: string;
}

export interface InternalQuiz extends QuizDetail {
  answer_key: Record<
    string,
    { correct_option_id: string; explanation: string; source_citation: string }
  >;
}

export interface KnowledgeChunk {
  citation_id: string;
  class_id: string;
  class_code: string;
  subject: string;
  document_id: string;
  document_title: string;
  unit_title: string;
  page_number?: number;
  slide_number?: number;
  excerpt: string;
  keywords: string[];
  teacher_approved: boolean;
}

export function getMasteryBand(score: number): MasteryBand {
  if (score <= 39) return 'Needs attention';
  if (score <= 59) return 'Weak';
  if (score <= 79) return 'Developing';
  return 'Strong';
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export interface AppDatabase {
  users: Map<string, StoredUser>;
  refreshTokens: Map<string, string>;
  enrolledClassIds: Map<string, Set<string>>;
  classes: EnrolledClass[];
  availableJoinCodes: Map<string, EnrolledClass>;
  materials: StudyMaterial[];
  quizzes: InternalQuiz[];
  attempts: Map<string, QuizAttemptResult[]>;
  doubts: Map<string, DoubtEntry[]>;
  assignments: AssignmentItem[];
  revisionPlans: Map<string, RevisionPlan>;
  knowledgeChunks: KnowledgeChunk[];
  idempotencyCache: Map<string, { status: number; body: unknown }>;
  flashcardConfidence: Map<string, Record<string, 'review_again' | 'got_it' | 'mastered'>>;
}

export function createEmptyDatabase(): AppDatabase {
  return {
    users: new Map(),
    refreshTokens: new Map(),
    enrolledClassIds: new Map(),
    classes: [],
    availableJoinCodes: new Map(),
    materials: [],
    quizzes: [],
    attempts: new Map(),
    doubts: new Map(),
    assignments: [],
    revisionPlans: new Map(),
    knowledgeChunks: [],
    idempotencyCache: new Map(),
    flashcardConfidence: new Map(),
  };
}

export function buildEmptyRevisionPlan(userId: string): RevisionPlan {
  return {
    id: `plan_${userId}`,
    generated_at: new Date().toISOString(),
    focus_summary: '',
    total_tasks: 0,
    completed_tasks: 0,
    skipped_tasks: 0,
    tasks: [],
  };
}

export function retrieveCitationsForQuestion(
  db: AppDatabase,
  question: string,
  enrolledClassIds: Set<string>,
  classIdFilter?: string
): { citations: CitationChunk[]; abstained: boolean; confidence: 'grounded' | 'partial' | 'insufficient_evidence' } {
  const normalized = question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const stopWords = new Set([
    'what', 'why', 'how', 'when', 'where', 'does', 'the', 'and', 'for', 'with',
    'from', 'about', 'can', 'you', 'explain', 'please', 'this', 'that', 'are',
    'difference', 'between', 'into', 'have', 'notes', 'teacher',
  ]);
  const queryTerms = Array.from(new Set(normalized.filter((w) => !stopWords.has(w))));

  const candidateChunks = db.knowledgeChunks.filter(
    (chunk) => enrolledClassIds.has(chunk.class_id) && (!classIdFilter || chunk.class_id === classIdFilter)
  );

  const scored = candidateChunks
    .map((chunk) => {
      let score = 0;
      const excerptLower = chunk.excerpt.toLowerCase();
      for (const term of queryTerms) {
        if (chunk.keywords.some((k) => k === term || k.includes(term) || term.includes(k))) {
          score += 2;
        } else if (excerptLower.includes(term)) {
          score += 1;
        }
      }
      const normScore =
        queryTerms.length > 0
          ? Math.min(0.98, Number((score / Math.max(3, queryTerms.length * 1.4)).toFixed(2)))
          : 0;
      return { chunk, rawScore: score, normScore };
    })
    .filter((x) => x.rawScore > 0)
    .sort((a, b) => b.rawScore - a.rawScore);

  if (scored.length === 0 || scored[0].rawScore < 2) {
    return { citations: [], abstained: true, confidence: 'insufficient_evidence' };
  }

  const top = scored.slice(0, 2);
  const citations: CitationChunk[] = top.map((item) => ({
    citation_id: item.chunk.citation_id,
    document_id: item.chunk.document_id,
    document_title: item.chunk.document_title,
    class_code: item.chunk.class_code,
    unit_title: item.chunk.unit_title,
    page_number: item.chunk.page_number,
    slide_number: item.chunk.slide_number,
    excerpt: item.chunk.excerpt,
    relevance_score: item.normScore,
    teacher_approved: item.chunk.teacher_approved,
  }));

  return {
    citations,
    abstained: false,
    confidence: top[0].rawScore >= 3 ? 'grounded' : 'partial',
  };
}
