export type UserRole = 'student' | 'reviewer' | 'admin'
export type UserPlan = 'free'
export type TopicCategory = 'quant' | 'logical' | 'verbal'
export type QuestionType = 'mcq' | 'numeric' | 'text'
export type QuestionStatus =
  | 'draft'
  | 'reviewed'
  | 'published'
  | 'flagged'
  | 'retired'
export type QuestionDifficulty = 'easy' | 'medium' | 'hard'

export interface Profile {
  id: string
  name: string | null
  role: UserRole
  plan: UserPlan
  grad_year: number | null
  target_role: string | null
  org_id: string | null
  created_at: string
  updated_at: string
}

export interface ProfileUpdate {
  name?: string | null
  grad_year?: number | null
  target_role?: string | null
}

export interface Topic {
  id: string
  category: TopicCategory
  slug: string
  name: string
  parent_id: string | null
  sort_order: number
  created_at: string
}

export interface QuestionOption {
  id: string
  text: string
}

export interface Question {
  id: string
  topic_id: string
  type: QuestionType
  status: QuestionStatus
  current_version_id: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface QuestionVersion {
  id: string
  question_id: string
  version_number: number
  body: string
  options: QuestionOption[]
  difficulty: QuestionDifficulty
  seconds: number
  hash: string
  created_by: string | null
  created_at: string
}
