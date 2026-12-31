// The full list of study tasks, generated from the syllabus. IDs are stable, so
// a task can be finished once and never comes back when dates change.
import { SUBTOPICS, SUBTOPIC_BY_ID, SYLLABUS, type Subtopic } from '../data/syllabus'

export const PHASES = ['diagnostic', 'content', 'mixed', 'timed', 'paper2'] as const
export type Phase = (typeof PHASES)[number]

export const PHASE_LABEL: Record<Phase, string> = {
  diagnostic: 'Diagnostic',
  content: 'Content and topical practice',
  mixed: 'Mixed revision and calculations',
  timed: 'Timed papers and corrections',
  paper2: 'Paper 2 preparation',
}

export type TaskKind =
  | 'diagnostic'
  | 'learn'
  | 'practise'
  | 'cumulative'
  | 'mixed'
  | 'calculation'
  | 'skill'
  | 'weak'
  | 'paper'
  | 'extra-paper'
  | 'final'
  | 'review'

export interface Task {
  id: string
  phase: Phase
  kind: TaskKind
  title: string
  /** Syllabus reference as shown to the student. */
  ref: string
  /** Set only when the task belongs to one subtopic. */
  subtopicId?: string
  goal: string
  /** Checklist points this task covers. */
  covers: string[]
  resource: string
  method: string
  notes: string
  recall: string
  questions: string
  minutes: number
}

const READ_FIRST = 'Read the textbook first. Watch a video only if you are still confused.'
const PAPER_SOURCE =
  'A 0264 specimen or past paper if you have one. Otherwise use 0450 questions as Legacy practice.'
const CALCULATION_TOPICS = new Set([
  '3.1.2', '4.1.1', '4.4.1', '4.4.3', '5.1.1', '5.2.1', '5.3.2', '5.4.1', '5.5.1', '5.5.2',
])
const POINTS_PER_PART = 8

function topicTasks(t: Subtopic): Task[] {
  const parts = Math.ceil(t.points.length / POINTS_PER_PART)
  const size = Math.ceil(t.points.length / parts)
  const base = { phase: 'content' as const, ref: t.id, subtopicId: t.id }
  const learn = Array.from({ length: parts }, (_, i): Task => {
    const covers = t.points.slice(i * size, (i + 1) * size).map((p) => p.text)
    return {
      ...base,
      id: `learn:${t.id}:${i + 1}`,
      kind: 'learn',
      title: `Learn ${t.title}${parts > 1 ? `, part ${i + 1} of ${parts}` : ''}`,
      goal: `Explain each of these ${covers.length} points in your own words.`,
      covers,
      resource: `Your textbook pages on ${t.title}`,
      method: READ_FIRST,
      notes: 'One line for each point, with a business example.',
      recall: `Close the book. Write down all ${covers.length} points from memory, then check.`,
      questions: 'Define, identify and state',
      minutes: Math.round((10 + 4 * covers.length) / 5) * 5,
    }
  })
  return [
    ...learn,
    {
      ...base,
      id: `practise:${t.id}`,
      kind: 'practise',
      title: `Practise ${t.title}`,
      goal: 'Answer exam-style questions on this topic, then mark and correct them.',
      covers: [],
      resource: `Textbook or worksheet questions on ${t.title}`,
      method: 'Work without notes. Reread the textbook only for points you got wrong.',
      notes: 'Write the correct answer next to each mistake.',
      recall: `Before you start, say the main points of ${t.title} aloud.`,
      questions: CALCULATION_TOPICS.has(t.id)
        ? 'Calculate, explain and justify'
        : 'Outline, explain and justify',
      minutes: Math.min(40, Math.round((15 + 2 * t.points.length) / 5) * 5),
    },
  ]
}

const TOPICS_PER_CHECK = 6
function contentTasks(): Task[] {
  return SUBTOPICS.flatMap((t, i) => {
    const tasks = topicTasks(t)
    if ((i + 1) % TOPICS_PER_CHECK === 0)
      tasks.push({
        id: `cumulative:${(i + 1) / TOPICS_PER_CHECK}`,
        phase: 'content',
        kind: 'cumulative',
        title: `Cumulative review up to ${t.id}`,
        ref: `1.1.1 to ${t.id}`,
        goal: 'Check that earlier topics have not faded.',
        covers: [],
        resource: 'Your own notes and earlier questions',
        method: 'Answer from memory first, then read your notes.',
        notes: 'List the topics you could not remember.',
        recall: 'Pick five earlier topics. Write three points on each without notes.',
        questions: 'A mix of short questions from different sections',
        minutes: 30,
      })
    return tasks
  })
}

const diagnosticTasks = (): Task[] => [
  ...SYLLABUS.map((s): Task => ({
    id: `diagnostic:${s.id}`,
    phase: 'diagnostic',
    kind: 'diagnostic',
    title: `Diagnostic: ${s.title}`,
    ref: `Section ${s.id}`,
    goal: 'Find out what you already know, before you study it.',
    covers: s.subtopics.map((t) => `${t.id} ${t.title}`),
    resource: 'The checklists on the Syllabus screen, and a few questions on this section',
    method: 'Do not read first. Guessing is fine here.',
    notes: 'List the topics that felt unfamiliar.',
    recall: 'Write what you know about each topic in one minute.',
    questions: 'Two or three short questions per section',
    minutes: 45,
  })),
  {
    id: 'diagnostic:skills',
    phase: 'diagnostic',
    kind: 'diagnostic',
    title: 'Learn the command words',
    ref: 'All sections',
    goal: 'Know what each of the eight command words asks you to write.',
    covers: [],
    resource: 'The Practice screen in this app',
    method: 'Read the examples, then cover them.',
    notes: 'One line for each command word.',
    recall: 'Name all eight command words and what each one needs.',
    questions: 'One question for each of explain, consider and justify',
    minutes: 45,
  },
]

const CALCULATIONS: [id: string, title: string, ref: string, covers: string[]][] = [
  ['market', 'market share and productivity', '3.1.2, 4.1.1', ['Market share', 'Labour productivity']],
  ['costs', 'costs', '4.4.1', ['Total variable cost', 'Total cost', 'Average cost']],
  ['break-even', 'break-even', '4.4.3', ['Contribution', 'Break-even output', 'Margin of safety']],
  ['profit', 'revenue and profit', '5.3.2', ['Revenue', 'Gross profit', 'Profit']],
  ['ratios', 'profitability ratios', '5.5.1', ['Gross profit margin', 'Profit margin', 'ROCE']],
  ['liquidity', 'working capital and liquidity', '5.4.1, 5.5.2', ['Working capital', 'Current ratio', 'Acid test ratio']],
]

const mixedTasks = (): Task[] => [
  ...[1, 2].flatMap((round) =>
    SYLLABUS.map((s): Task => ({
      id: `mixed:${s.id}:${round}`,
      phase: 'mixed',
      kind: 'mixed',
      title: `Mixed revision: ${s.title}${round === 2 ? ', second round' : ''}`,
      ref: `Section ${s.id}`,
      goal:
        round === 1
          ? 'Connect the topics in this section and find the gaps.'
          : 'Close the gaps you found in the first round.',
      covers: s.subtopics.map((t) => `${t.id} ${t.title}`),
      resource: 'Your notes for this section',
      method: 'Recall first, then reread only what you missed.',
      notes: 'One page that links the topics together.',
      recall: 'Draw the whole section from memory as a mind map.',
      questions: 'Explain and justify, using topics from the whole section',
      minutes: 45,
    })),
  ),
  ...CALCULATIONS.map(([id, title, ref, covers]): Task => ({
    id: `calculation:${id}`,
    phase: 'mixed',
    kind: 'calculation',
    title: `Calculations: ${title}`,
    ref,
    goal: 'Use each formula correctly and explain what the answer means.',
    covers,
    resource: 'Textbook calculation questions',
    method: 'Write the formula from memory before you use it.',
    notes: 'Each formula, its unit and one worked example.',
    recall: 'Write every formula in this set without looking.',
    questions: 'Calculate, then explain the result',
    minutes: 40,
  })),
  ...[
    ['explain', 'Explain answers', 'Point, context, reason, result'],
    ['decision', 'Decision answers', 'Choice, reason, evidence, consequence, limit, conclusion'],
    ['data', 'Using data from the question', 'Quote a figure or fact, then use it in your reason'],
  ].map(([id, title, how]): Task => ({
    id: `skill:${id}`,
    phase: 'mixed',
    kind: 'skill',
    title: `Exam skill: ${title}`,
    ref: 'All sections',
    goal: `Write answers that follow this pattern: ${how!.toLowerCase()}.`,
    covers: [],
    resource: 'The Practice screen in this app',
    method: 'Read the pattern, then write without looking at it.',
    notes: 'Underline each part of the pattern in your answer.',
    recall: 'Write the pattern from memory.',
    questions: 'Explain, consider and justify',
    minutes: 40,
  })),
]

function paperTasks(phase: 'timed' | 'paper2', paper: 1 | 2, n: number, extra: boolean): Task[] {
  const base = {
    phase,
    kind: extra ? ('extra-paper' as const) : ('paper' as const),
    ref: `Paper ${paper}`,
    covers: [],
    resource: PAPER_SOURCE,
  }
  return [
    {
      ...base,
      id: `paper:${paper}:${n}`,
      title: `Timed Paper ${paper}, attempt ${n}`,
      goal: 'Finish all four questions in 1 hour 30 minutes.',
      method: 'Exam conditions: no notes, no phone, one sitting.',
      notes: 'Mark any question you were unsure about.',
      recall: 'Before you start, write the command words and answer patterns.',
      questions:
        paper === 1 ? 'Short answer and data response, 80 marks' : 'Case study, 80 marks',
      minutes: 90,
    },
    {
      ...base,
      id: `corrections:${paper}:${n}`,
      title: `Correct Paper ${paper}, attempt ${n}`,
      goal: 'Understand every lost mark and rewrite the weakest answer.',
      method: 'Use the mark scheme, then the textbook for the topics you missed.',
      notes: 'For each mistake: what went wrong, why, and what to do next time.',
      recall: 'Rewrite your weakest answer without looking at the correction.',
      questions: 'The questions where you lost marks',
      minutes: 45,
    },
  ]
}

const weakTask = (n: number): Task => ({
  id: `weak:${n}`,
  phase: 'timed',
  kind: 'weak',
  title: `Repair weak topics, session ${n}`,
  ref: 'Your weakest topics',
  goal: 'Raise your two weakest topics.',
  covers: [],
  resource: 'The recommended topics on the Review screen',
  method: READ_FIRST,
  notes: 'Rewrite your notes for these topics in half the length.',
  recall: 'Explain both topics aloud without notes.',
  questions: 'Five short questions on each topic',
  minutes: 45,
})

const timedTasks = (): Task[] => [
  ...paperTasks('timed', 1, 1, false),
  weakTask(1),
  ...paperTasks('timed', 2, 1, false),
  weakTask(2),
  ...paperTasks('timed', 1, 2, false),
  weakTask(3),
  ...paperTasks('timed', 2, 2, false),
  weakTask(4),
  ...paperTasks('timed', 1, 3, true),
  ...paperTasks('timed', 2, 3, true),
  weakTask(5),
  ...paperTasks('timed', 2, 4, true),
  ...paperTasks('timed', 1, 4, true),
]

const final = (id: string, title: string, goal: string, recall: string, questions: string): Task => ({
  id: `final:${id}`,
  phase: 'paper2',
  kind: 'final',
  title,
  ref: 'Paper 2',
  goal,
  covers: [],
  resource: 'A case study you have already read, and your notes',
  method: 'Practise first. Read your notes only to fix gaps.',
  notes: 'Keep to one page.',
  recall,
  questions,
  minutes: 40,
})

const paper2Tasks = (): Task[] => [
  final(
    'case',
    'Read a case study actively',
    'Pull the useful facts out of a case quickly.',
    'List the business, its problem, its options and its figures from memory.',
    'Explain, using evidence from the case',
  ),
  ...paperTasks('paper2', 2, 5, false),
  final(
    'decisions',
    'Write two decision answers',
    'Reach a justified conclusion that uses case evidence.',
    'Write the decision answer pattern from memory.',
    'Consider and justify',
  ),
  ...paperTasks('paper2', 2, 6, true),
  final(
    'formulas',
    'Last check: formulas and key terms',
    'Go in knowing every formula and definition.',
    'Write all the formulas on a blank page.',
    'Calculate and define',
  ),
]

export const TASKS: Task[] = [
  ...diagnosticTasks(),
  ...contentTasks(),
  ...mixedTasks(),
  ...timedTasks(),
  ...paper2Tasks(),
]
export const TASK_BY_ID: ReadonlyMap<string, Task> = new Map(TASKS.map((t) => [t.id, t]))

export const TOPIC_TASKS: ReadonlyMap<string, Task[]> = new Map(
  SUBTOPICS.map((s) => [s.id, TASKS.filter((t) => t.subtopicId === s.id)]),
)

export const REVIEW_MINUTES = 10

export function reviewTask(subtopicId: string, stage: number): Task {
  const t = SUBTOPIC_BY_ID.get(subtopicId)
  const title = t?.title ?? subtopicId
  return {
    id: `review:${subtopicId}:${stage}`,
    phase: 'content',
    kind: 'review',
    title: `Review ${title}`,
    ref: subtopicId,
    subtopicId,
    goal: 'Remember this topic without notes.',
    covers: t?.points.map((p) => p.text) ?? [],
    resource: 'Your notes, but only after you try',
    method: 'Recall first, then check.',
    notes: 'Add anything you forgot.',
    recall: `Write everything you remember about ${title} in five minutes.`,
    questions: 'One or two short questions',
    minutes: REVIEW_MINUTES,
  }
}

/** Finds any task by ID, including reviews, which are created as needed. */
export function findTask(id: string): Task | undefined {
  const review = /^review:([\d.]+):(\d+)$/.exec(id)
  if (review) return reviewTask(review[1]!, Number(review[2]))
  return TASK_BY_ID.get(id)
}
