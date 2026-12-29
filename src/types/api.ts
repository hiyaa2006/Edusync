export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url?: string;
  program: string;
  term: string;
  created_at: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token?: string;
  token_type: 'bearer';
  expires_in: number;
  user: User;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_next: boolean;
}

export interface ApiErrorShape {
  detail: string;
  code?: string;
  status: number;
}

export interface UnitResource {
  id: string;
  title: string;
  type: 'note' | 'slide_deck' | 'ai_summary' | 'flashcard_deck' | 'quiz' | 'assignment';
  published: boolean;
  page_range?: string;
  slide_count?: number;
  provenance: 'teacher_approved' | 'ai_suggested';
  updated_at: string;
}

export interface CourseUnit {
  id: string;
  number: number;
  title: string;
  summary: string;
  completed_resources: number;
  total_resources: number;
  resources: UnitResource[];
}

export interface EnrolledClass {
  id: string;
  code: string;
  title: string;
  subject: string;
  instructor_name: string;
  term: string;
  schedule: string;
  join_code_hint?: string;
  progress_percent: number;
  unit_count: number;
  published_resource_count: number;
  units: CourseUnit[];
}

export interface AvailableClassPreview {
  id: string;
  code: string;
  title: string;
  subject: string;
  instructor_name: string;
}

export interface SourceReference {
  document_id: string;
  document_title: string;
  class_code: string;
  unit_title: string;
  page_number?: number;
  slide_number?: number;
  section_heading?: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  source_ref: SourceReference;
  provenance: 'teacher_approved' | 'ai_suggested';
  confidence?: 'review_again' | 'got_it' | 'mastered';
}

export interface StudyMaterial {
  id: string;
  class_id: string;
  class_code: string;
  subject: string;
  unit_id: string;
  unit_title: string;
  title: string;
  material_type: 'note' | 'ai_summary' | 'flashcard_deck';
  provenance: 'teacher_approved' | 'ai_suggested';
  body: string;
  key_takeaways?: string[];
  source_ref: SourceReference;
  read_time_minutes: number;
  updated_at: string;
  published: boolean;
  flashcards?: FlashcardItem[];
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  topic: string;
  options: { id: string; text: string }[];
  source_hint?: string;
}

export interface QuizSummary {
  id: string;
  class_id: string;
  class_code: string;
  subject: string;
  unit_title: string;
  topic: string;
  title: string;
  kind: 'practice' | 'assigned_assessment';
  due_date?: string;
  time_limit_minutes: number;
  question_count: number;
  attempt_count: number;
  best_score: number | null;
  last_attempted_at: string | null;
  difficulty: 'Foundational' | 'Standard' | 'Exam Prep';
}

export interface QuizDetail extends QuizSummary {
  instructions: string;
  questions: QuizQuestion[];
}

export interface QuestionBreakdown {
  question_id: string;
  prompt: string;
  selected_option_id: string | null;
  correct_option_id: string;
  is_correct: boolean;
  explanation: string;
  source_citation: string;
  topic: string;
}

export interface QuizAttemptResult {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  class_code: string;
  score_percent: number;
  correct_count: number;
  total_questions: number;
  time_taken_seconds: number;
  submitted_at: string;
  mastery_band: MasteryBand;
  attempt_number: number;
  breakdown: QuestionBreakdown[];
  idempotency_replayed?: boolean;
}

export interface CitationChunk {
  citation_id: string;
  document_id: string;
  document_title: string;
  class_code: string;
  unit_title: string;
  page_number?: number;
  slide_number?: number;
  excerpt: string;
  relevance_score: number;
  teacher_approved: boolean;
}

export interface DoubtEntry {
  id: string;
  class_id: string;
  class_code: string;
  subject: string;
  question: string;
  answer: string;
  abstained: boolean;
  confidence_level: 'grounded' | 'partial' | 'insufficient_evidence';
  abstention_reason?: string;
  citations: CitationChunk[];
  forwarded_to_teacher: boolean;
  teacher_queue_status?: 'not_forwarded' | 'queued' | 'in_review' | 'answered';
  forwarded_note?: string;
  teacher_reply?: string;
  created_at: string;
}

export interface RubricCriterion {
  id: string;
  criterion: string;
  description: string;
  max_points: number;
  awarded_points: number | null;
  ai_draft_points?: number | null;
  comment?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignment_id: string;
  content: string;
  submitted_at: string;
  word_count: number;
  review_status: 'pending_teacher_review' | 'approved';
  final_score: number | null;
  max_score: number;
  teacher_feedback?: string;
  ai_draft_feedback?: string;
  rubric_evaluations: RubricCriterion[];
}

export interface AssignmentItem {
  id: string;
  class_id: string;
  class_code: string;
  subject: string;
  unit_title: string;
  title: string;
  instructions: string;
  due_date: string;
  max_score: number;
  status: 'not_started' | 'pending_review' | 'graded';
  rubric: RubricCriterion[];
  submission: AssignmentSubmission | null;
  source_ref_note?: string;
}

export type MasteryBand = 'Needs attention' | 'Weak' | 'Developing' | 'Strong';

export interface TopicMastery {
  topic: string;
  class_code: string;
  subject: string;
  score: number;
  attempt_count: number;
  question_count: number;
  band: MasteryBand;
  last_practiced: string;
  recommended_quiz_id?: string;
}

export interface ProgressTrendPoint {
  date: string;
  label: string;
  score: number;
  attempts: number;
}

export interface QuizHistoryEntry {
  attempt_id: string;
  quiz_id: string;
  title: string;
  class_code: string;
  topic: string;
  score: number;
  question_count: number;
  submitted_at: string;
  band: MasteryBand;
}

export interface PerformanceOverview {
  overall_mastery: number;
  overall_band: MasteryBand;
  total_attempts: number;
  total_questions_answered: number;
  sample_size_note: string;
  topic_mastery: TopicMastery[];
  weak_topics: TopicMastery[];
  progress_trend: ProgressTrendPoint[];
  quiz_history: QuizHistoryEntry[];
}

export interface RevisionTask {
  id: string;
  day_index: number;
  day_label: string;
  date: string;
  title: string;
  class_code: string;
  topic: string;
  task_type: 'review_notes' | 'flashcards' | 'retest_quiz' | 'assignment_prep';
  estimated_minutes: number;
  status: 'pending' | 'completed' | 'skipped';
  reason: string;
  linked_quiz_id?: string;
  linked_material_id?: string;
}

export interface RevisionPlan {
  id: string;
  generated_at: string;
  focus_summary: string;
  total_tasks: number;
  completed_tasks: number;
  skipped_tasks: number;
  tasks: RevisionTask[];
}

export interface DashboardSummary {
  student_name: string;
  term: string;
  overall_progress: number;
  total_attempts: number;
  classes_count: number;
  today_tasks: RevisionTask[];
  upcoming_deadlines: {
    id: string;
    title: string;
    class_code: string;
    kind: 'assignment' | 'assessment';
    due_date: string;
    status: string;
    route: string;
  }[];
  recommended_action: {
    title: string;
    description: string;
    cta_label: string;
    route: string;
    basis_note: string;
  } | null;
  recent_classes: {
    id: string;
    code: string;
    title: string;
    progress_percent: number;
    published_resource_count: number;
  }[];
}
