import type { Task } from '../types'

export type TutorialItem = { step: string; code: string; notes: string[] }

export type TutorialMap = {
  /** byCell[cellIndex][lineIndex] = 该行上方要显示的教程注释 */
  byCell: Record<number, Record<number, TutorialItem[]>>
  /** 没能定位到具体代码行的条目 */
  leftover: TutorialItem[]
}

const BLANK = /_{3,}/
const norm = (s: string) => s.replace(/\s+/g, '').replace(/[‘’“”'"]/g, '"').toLowerCase()
const stripComment = (line: string) => line.replace(/#.*$/, '')

/** 把教程代码片段和骨架行对上：有下划线的行按字面片段匹配，普通行要求整行被片段包含 */
function scoreLine(line: string, code: string): number {
  const raw = stripComment(line).trim()
  if (!raw) return 0
  const nline = norm(raw)
  const c = norm(code)
  if (!BLANK.test(raw)) {
    return nline.length >= 6 && c.includes(nline) ? nline.length : 0
  }
  const parts = raw.split(BLANK).map(norm).filter(p => p.length > 1)
  if (!parts.length) return 0
  if (!parts.every(p => c.includes(p))) return 0
  return parts.reduce((a, p) => a + p.length, 0) + 2
}

export function buildTutorial(task: Task): TutorialMap {
  const items: TutorialItem[] = task.steps.flatMap(s =>
    s.items.map(it => ({ step: s.title, code: it.code, notes: it.notes })),
  )
  const byCell: Record<number, Record<number, TutorialItem[]>> = {}
  const leftover: TutorialItem[] = []

  const cells = task.skeleton.map(cell => cell.split('\n'))

  for (const item of items) {
    let bestScore = 0
    let bestCi = -1
    let bestLi = -1
    cells.forEach((lines, ci) => {
      lines.forEach((line, li) => {
        const s = scoreLine(line, item.code)
        if (s > bestScore) {
          bestScore = s
          bestCi = ci
          bestLi = li
        }
      })
    })
    if (bestCi < 0) {
      leftover.push(item)
      continue
    }
    const cellMap = (byCell[bestCi] ??= {})
    ;(cellMap[bestLi] ??= []).push(item)
  }

  return { byCell, leftover }
}
