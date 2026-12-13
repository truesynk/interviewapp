export const BRAND = {
  name: 'Aptitude Prep',
  shortMark: 'AP',
  tagline: 'Diagnose where marks are lost in aptitude rounds, then fix the pattern.',
  legalDisclaimer: 'Practice only. Not affiliated with any company or recruiter.',
  privacySummary: 'We only read your name, email and photo.',
} as const

export const ALLOWED_TARGET_ROLES = [
  'Software Engineer',
  'Associate / Business Analyst',
  'Data / BI Analyst',
  'QA / Test Engineer',
  'IT Support / Operations',
  'Other Technical Role',
] as const

export type AllowedTargetRole = (typeof ALLOWED_TARGET_ROLES)[number]

export type MistakeDnaKey = 'formula' | 'slip' | 'misread' | 'trap'

export interface MistakeDnaLens {
  key: MistakeDnaKey
  label: string
  description: string
  color: string
  background: string
}

export const MISTAKE_DNA_LENSES: readonly MistakeDnaLens[] = [
  {
    key: 'formula',
    label: 'Wrong formula',
    description: 'Applied an incorrect concept or relation for the problem.',
    color: 'var(--dna-formula)',
    background: 'var(--dna-formula-bg)',
  },
  {
    key: 'slip',
    label: 'Calculation slip',
    description: 'Right approach, arithmetic or unit conversion mistake.',
    color: 'var(--dna-slip)',
    background: 'var(--dna-slip-bg)',
  },
  {
    key: 'misread',
    label: 'Misread',
    description: 'Missed a constraint, percentage base, or negative phrasing.',
    color: 'var(--dna-misread)',
    background: 'var(--dna-misread-bg)',
  },
  {
    key: 'trap',
    label: 'Trap option',
    description: 'Picked a deliberate distractor designed around common shortcuts.',
    color: 'var(--dna-trap)',
    background: 'var(--dna-trap-bg)',
  },
] as const

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Sign in with Google',
    description:
      'Start with a free student account. Your personal profile is created automatically on first sign-in.',
  },
  {
    step: '02',
    title: 'Practise under real rules',
    description:
      'Work through quantitative, logical, and verbal sets with honest timing and sectional cutoffs.',
  },
  {
    step: '03',
    title: 'Review how marks were lost',
    description:
      'See whether a miss came from a formula gap, slip, misread, or trap, then revisit it on schedule.',
  },
] as const

export const DIAGNOSTIC_FEATURES = [
  {
    id: 'mistake-dna',
    question: 'Where am I losing marks?',
    title: 'Mistake DNA',
    description:
      'Every wrong option maps to a concrete mistake type—wrong formula, calculation slip, misread, or trap—so revision targets the real cause.',
    statusLabel: 'Opens soon',
  },
  {
    id: 'revenge-queue',
    question: "What's due for revenge?",
    title: 'Revenge queue',
    description:
      'Missed questions return after 1, 3, and 7 days with fresh numbers so you prove mastery instead of memorizing answers.',
    statusLabel: 'Opens soon',
  },
  {
    id: 'skip-trainer',
    question: 'Which questions should I skip?',
    title: '20-second skip-or-solve',
    description:
      'Short triage drills train you to spot time-sink questions within 20 seconds and protect sectional cutoffs.',
    statusLabel: 'Opens soon',
  },
  {
    id: 'marks-replay',
    question: 'Where did my time go?',
    title: 'Marks-lost replay',
    description:
      'A post-mock timeline highlights slow patches and shows which smart skips would have cleared the cutoff.',
    statusLabel: 'Opens soon',
  },
] as const

export const COMING_SOON_ROUNDS = [
  {
    slug: 'technical-mcq',
    title: 'Technical MCQ',
    description: 'OOP, DBMS, operating systems, computer networks, and pseudocode output prediction.',
    stageLabel: 'Planned after aptitude',
  },
  {
    slug: 'coding',
    title: 'Coding Round',
    description: 'Timed programming problems checked against structured test cases.',
    stageLabel: 'Planned after aptitude',
  },
  {
    slug: 'communication',
    title: 'Communication',
    description: 'Written clarity and spoken English structure exercises.',
    stageLabel: 'Planned after aptitude',
  },
  {
    slug: 'hr-interview',
    title: 'HR Interview',
    description: 'Structured behavioural prompts paired with calm self-review checklists.',
    stageLabel: 'Planned after aptitude',
  },
  {
    slug: 'group-discussion',
    title: 'Group Discussion',
    description: 'Solo timed structuring drills before speaking in group settings.',
    stageLabel: 'Future milestone',
  },
  {
    slug: 'system-design',
    title: 'System Design',
    description: 'Low-level and high-level architecture prompts for product-track preparation.',
    stageLabel: 'Future milestone',
  },
] as const

export interface PracticeTopicSeed {
  id: string
  category: 'quant' | 'logical' | 'verbal'
  categoryLabel: string
  name: string
  summary: string
}

export const PRACTICE_TOPICS: readonly PracticeTopicSeed[] = [
  {
    id: 'quant-percentages',
    category: 'quant',
    categoryLabel: 'Quantitative',
    name: 'Percentages, Profit & Loss',
    summary: 'Successive changes, base shifts, and markup traps.',
  },
  {
    id: 'quant-time-work',
    category: 'quant',
    categoryLabel: 'Quantitative',
    name: 'Time, Work & Pipes',
    summary: 'Efficiency ratios, alternating shifts, and part-work problems.',
  },
  {
    id: 'quant-tsd',
    category: 'quant',
    categoryLabel: 'Quantitative',
    name: 'Time, Speed & Distance',
    summary: 'Relative motion, average speed traps, and boat problems.',
  },
  {
    id: 'logical-arrangements',
    category: 'logical',
    categoryLabel: 'Logical',
    name: 'Seating & Arrangements',
    summary: 'Linear, circular, and multi-constraint ordering sets.',
  },
  {
    id: 'logical-syllogisms',
    category: 'logical',
    categoryLabel: 'Logical',
    name: 'Syllogisms & Deductions',
    summary: 'Venn conditions, possibility cases, and conclusion validity.',
  },
  {
    id: 'verbal-rc',
    category: 'verbal',
    categoryLabel: 'Verbal',
    name: 'Reading Comprehension',
    summary: 'Main idea, inference boundaries, and author tone.',
  },
  {
    id: 'verbal-grammar',
    category: 'verbal',
    categoryLabel: 'Verbal',
    name: 'Sentence Correction',
    summary: 'Subject-verb agreement, modifiers, and parallel phrasing.',
  },
] as const

export const LANDING_FAQ = [
  {
    question: 'Is this really free?',
    answer:
      'Yes. Stage 1 runs on zero-cost tiers with no paid plans, no credit card, and no AI paywalls.',
  },
  {
    question: 'Why start with aptitude rounds only?',
    answer:
      'Most campus and off-campus drives screen heavily at the first online aptitude round. Getting the diagnostic loop right for quantitative, logical, and verbal comes before expanding to other rounds.',
  },
  {
    question: 'What data do you read from Google sign-in?',
    answer:
      'Only your name, email address, and profile photo so your account and readiness records stay linked.',
  },
  {
    question: 'Are these real leaked company questions?',
    answer:
      'No. Questions follow documented topic patterns and original templates rather than leaked tests.',
  },
] as const
