export type Kind = 'judge' | 'single' | 'multi'

export type Option = { k: string; t: string }

export type Question = {
  id: string
  kind: Kind
  kindName: string
  no: number
  chapter: string
  chapterName: string
  part: string
  stem: string
  options: Option[]
  answer: string
  explain: string
}

export type Block = { k: string; t: string | string[][] }

export type Section = { title: string; blocks: Block[] }

export type RubricRow = { id: string; score: number; desc: string; ref: string }

export type Blank = { cell: number; line: number; answer: string }

export type StepItem = { code: string; notes: string[] }
export type Step = { title: string; items: StepItem[]; lead?: string[] }

export type Task = {
  id: string
  unit: string
  unitName: string
  subName: string
  part: string
  title: string
  duration: string
  fullScore: number
  sections: Section[]
  rubric: RubricRow[]
  skeleton: string[]
  blanks: Blank[]
  steps: Step[]
  /** 站点答题卷解析出的参考答案（非代码题才有） */
  answer: Section[]
  hasCode: boolean
}

export type OutlineGroup = { name: string; points: string[] }
export type OutlineUnit = {
  key: string
  name: string
  part: string
  groups: OutlineGroup[]
  pointCount: number
}
export type Outline = {
  theory: OutlineUnit[]
  skills: { unit: string; points: string[] }[]
}

export type MemoRow = {
  chapter: string
  point: string
  meaning: string
  code: string
  analogy: string
  mnemonic: string
}

export type CheatStats = {
  count: number
  kinds: Record<string, number>
  judgeAnswer: Record<string, number>
  multiAnswerLen: Record<string, number>
  singleAnswer: Record<string, number>
  judgeAbsolute: { total: number; wrong: number; rate: number; words: string[] }
}

export type Pitfall = {
  tag: string
  level: string
  title: string
  body: string
  code: string | null
}

export type TipSignal = {
  label: string
  n: number
  rate: number
  basis: 'x' | 'y'
  call: string
  note: string
}

export type TipRule = { title: string; body: string }

export type TipTrap = {
  id: string
  kind: string
  type: string
  severity: '高' | '中' | '低'
  title: string
  body: string
}

export type Tips = {
  judge: {
    total: number
    yes: number
    no: number
    bands: { label: string; n: number; yesRate: number }[]
    signals: TipSignal[]
  }
  single: {
    total: number
    negCount: number
    negRate: number
    longestN: number
    longestRate: number
    avgCorrectLen: number
    avgDistractorLen: number
    aboveCount: number
  }
  multi: {
    total: number
    avgLen: number
    twoCount: number
    all5: number
    all5Rate: number
    lenDist: { len: number; n: number }[]
    inclAll5Rate: number
    inclCount: number
  }
  note: string
  traps: TipTrap[]
  rules: { judge: TipRule[]; single: TipRule[]; multi: TipRule[] }
  tactics: TipRule[]
}

export type Cheat = {
  memo: { name: string; rows: MemoRow[] }[]
  memoCount: number
  stats: CheatStats
  pitfalls: Pitfall[]
  tips: Tips
  practicalCount: number
  blankCount: number
}
