import { useMemo, useState, type ReactNode } from 'react'
import type { Section, Step, Task } from '../types'
import { Badge, Card, CopyButton } from './ui'
import { blankRight, buildIpynb, cn, downloadFile, taskToText } from '../lib/utils'
import { useStored, useTaskAnswers } from '../lib/store'
import { buildTutorial, type TutorialMap } from '../lib/tutorial'

const BLANK = /_{3,}/

/** 粗判一段教程条目是代码还是说明文字 */
const looksLikeCode = (s: string) => /[=()]|\b(import|print|def|return|lambda|for|if)\b/.test(s)

/** 把答题卷里的挖空标记 ⟦…⟧ 渲染成高亮 */
function withMarks(text: string) {
  const out: ReactNode[] = []
  const re = /⟦([^⟧]*)⟧/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(
      <mark key={m.index} className="rounded bg-accentsoft px-1 py-[1px] font-medium text-accent">
        {m[1]}
      </mark>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out.length ? out : text
}

function Blocks({
  sections,
  title,
  hideTitlePrefix,
  textifyCode,
}: {
  sections: Section[]
  title?: string
  hideTitlePrefix?: string
  textifyCode?: boolean
}) {
  return (
    <div className="space-y-2.5">
      {sections.map(s => (
        <div key={s.title}>
          {s.title !== title && !(hideTitlePrefix && s.title.startsWith(hideTitlePrefix)) && (
            <h3 className="mt-3 mb-1.5 text-[14.5px] font-semibold text-ink">{s.title}</h3>
          )}
          <div className="space-y-2">
            {s.blocks.map((b, i) => {
              if (b.k === 'h1') return null
              if (b.k === 'h3') {
                return (
                  <h4 key={i} className="mt-2 text-[13px] font-semibold text-ink">
                    {b.t as string}
                  </h4>
                )
              }
              if (b.k === 'code') {
                if (textifyCode && !looksLikeCode(b.t as string)) {
                  return (
                    <p
                      key={i}
                      className="whitespace-pre-wrap rounded-lg border border-line bg-panel2 px-3.5 py-3 text-[13px] leading-[1.9] text-ink2"
                    >
                      {withMarks(b.t as string)}
                    </p>
                  )
                }
                return (
                  <div key={i} className="relative">
                    <pre className="overflow-x-auto rounded-lg border border-line bg-codebg px-3 py-2 text-[13px] leading-[1.6]">
                      <code>{withMarks(b.t as string)}</code>
                    </pre>
                  </div>
                )
              }
              if (b.k === 'table') {
                const rows = b.t as string[][]
                return (
                  <div key={i} className="overflow-x-auto rounded-lg border border-line">
                    <table className="w-full text-[13px]">
                      <tbody>
                        {rows.map((r, ri) => (
                          <tr key={ri} className="border-b border-line/60 last:border-0">
                            {r.map((c, ci) => (
                              <td key={ci} className={cn('px-2.5 py-1.5 align-top', ri === 0 && 'bg-panel2 font-medium')}>
                                {c}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }
              if (b.k === 'li') {
                return (
                  <div key={i} className="flex gap-2 text-[14.5px] leading-[1.75] text-ink2">
                    <span className="mt-[9px] h-[3px] w-[3px] shrink-0 rounded-full bg-ink3" />
                    <span>{b.t as string}</span>
                  </div>
                )
              }
              return (
                <p key={i} className="text-[14.5px] leading-[1.85] text-ink2 whitespace-pre-wrap">
                  {b.t as string}
                </p>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** 把骨架渲染成「文字 + 输入框」 */
function SkeletonEditor({
  task,
  filled,
  onChange,
  checked,
  showAnswer,
  tutorial,
}: {
  task: Task
  filled: string[]
  onChange: (idx: number, v: string) => void
  checked: boolean
  showAnswer: boolean
  tutorial?: TutorialMap | null
}) {
  const cells = useMemo(() => {
    let idx = 0
    return task.skeleton.map((src, ci) => {
      const lines = src.split('\n').map((line, li) => {
        const parts = line.split(BLANK)
        const nBlanks = parts.length - 1
        const myIdx = Array.from({ length: nBlanks }, (_, k) => idx + k)
        idx += nBlanks
        return { parts, myIdx, li, ci }
      })
      return { ci, lines }
    })
  }, [task])

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-codebg">
      <div className="min-w-[560px] px-4 py-3.5 font-mono text-[14.5px] leading-[2.3]">
        {cells.map(cell => (
          <div key={cell.ci} className={cn(cell.ci > 0 && 'mt-3 border-t border-line/60 pt-2.5')}>
            {cell.lines.map((line, i) => {
              const isComment = line.parts[0].trim().startsWith('#')
              const notes = tutorial?.byCell[line.ci]?.[line.li] ?? []
              return (
              <div key={i}>
                {notes.map((it, ni) =>
                  it.notes.map((n, nj) => (
                    <div key={`t-${ni}-${nj}`} className="whitespace-pre-wrap text-teal">
                      # {nj === 0 ? `${it.step}：` : '　'}{n}
                    </div>
                  )),
                )}
                <div className="flex flex-wrap items-baseline">
                {line.parts.map((part, pi) => (
                  <span key={pi} className="whitespace-pre-wrap">
                    <span className={isComment ? 'text-ink3' : 'text-ink'}>{part}</span>
                    {pi < line.myIdx.length && (
                      <BlankInput
                        idx={line.myIdx[pi]}
                        value={filled[line.myIdx[pi]] ?? ''}
                        answer={task.blanks[line.myIdx[pi]]?.answer ?? ''}
                        onChange={onChange}
                        checked={checked}
                        showAnswer={showAnswer}
                      />
                    )}
                  </span>
                ))}
                </div>
              </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function BlankInput({
  idx,
  value,
  answer,
  onChange,
  checked,
  showAnswer,
}: {
  idx: number
  value: string
  answer: string
  onChange: (i: number, v: string) => void
  checked: boolean
  showAnswer: boolean
}) {
  const ok = blankRight(value, answer)
  const width = Math.max(9, Math.min(46, value.length + 2))
  if (showAnswer) {
    return (
      <span className="mx-[1px] rounded-sm bg-accentsoft px-1 text-[14px] font-medium text-accent">
        {answer || '　'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-baseline">
      <input
        value={value}
        onChange={e => onChange(idx, e.target.value)}
        spellCheck={false}
        autoComplete="off"
        style={{ width: `${width}ch` }}
        placeholder="________"
        className={cn(
          'mx-[1px] rounded-sm border-b bg-transparent px-1 text-[14.5px] outline-none transition placeholder:text-ink3/70',
          !checked && 'border-line2 focus:border-accent focus:bg-panel',
          !checked && !value && 'border-dashed bg-panel2/60',
          checked && ok && 'border-ok/60 bg-oksoft text-ok',
          checked && !ok && 'border-bad/60 bg-badsoft text-bad',
        )}
      />
    </span>
  )
}

function StepsView({ steps }: { steps: Step[] }) {
  return (
    <div className="space-y-4">
      {steps.map((st, i) => (
        <section key={i}>
          <h4 className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-ink">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-brandsoft text-[10.5px] font-semibold text-brand">
              {i + 1}
            </span>
            {st.title}
          </h4>
          {st.lead?.map((l, li) => (
            <p key={li} className="mb-1 text-[12.5px] leading-relaxed text-ink2">
              {l}
            </p>
          ))}
          {st.items.map((it, ii) => (
            <div key={ii} className="mb-2 last:mb-0">
              {looksLikeCode(it.code) ? (
                <pre className="overflow-x-auto rounded-md border border-line bg-codebg px-3 py-2 text-[12.5px] leading-[1.7]">
                  <code>{it.code}</code>
                </pre>
              ) : (
                <p className="whitespace-pre-wrap rounded-md border border-line bg-panel2 px-3 py-2 text-[12.5px] leading-[1.85] text-ink2">
                  {withMarks(it.code)}
                </p>
              )}
              {it.notes.length > 0 && (
                <ul className="mt-1 space-y-0.5 pl-1">
                  {it.notes.map((n, ni) => (
                    <li key={ni} className="text-[11.5px] leading-relaxed text-ink3">
                      · {n}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

export default function TaskDetail({ task }: { task: Task }) {
  const { answers, setBlank, markChecked, clear } = useTaskAnswers()
  const [showAnswer, setShowAnswer] = useState(false)
  const [rubricOn, setRubricOn] = useState(false)
  const [tutorialOn, setTutorialOn] = useStored<boolean>('tutorial', false)
  const mine = answers[task.id]?.blanks ?? []
  const checked = Boolean(answers[task.id]?.checked)

  const total = task.blanks.length
  const right = task.blanks.reduce((a, b, i) => a + (blankRight(mine[i] ?? '', b.answer) ? 1 : 0), 0)
  const filledCount = mine.filter(x => x && x.trim()).length
  const fillRate = total ? Math.round((filledCount / total) * 100) : 0
  const rubricTotal = task.rubric.reduce((a, r) => a + r.score, 0)
  const tutorial = useMemo(
    () => (task.hasCode && tutorialOn && task.steps.length ? buildTutorial(task) : undefined),
    [task, tutorialOn],
  )
  const answerHasMarks = task.answer.some(s =>
    s.blocks.some(b => typeof b.t === 'string' && b.t.includes('⟦')),
  )
  // 代码题里纯文字、非代码的教程步骤 = 主观题答案
  const subjective = task.hasCode ? task.steps.filter(st => st.items.some(it => !looksLikeCode(it.code))) : []

  const check = () => markChecked(task.id, true)

  // 页面级按钮：描边胶囊；面板内小工具：文字按钮
  const pageBtn =
    'focus-ring press flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-[13px] font-medium transition sm:min-h-0'
  const pageIdle = 'border-line bg-panel2 text-ink2 hover:border-line2 hover:text-ink'
  const pageOn = 'border-accent/40 bg-accentsoft text-accent'
  const chip = 'tabular rounded bg-panel px-1.5 py-[1px] text-[12px] font-normal text-ink3'
  const tool = 'focus-ring press rounded-md px-2 py-1 text-[12.5px] font-medium transition'
  const toolIdle = 'text-ink3 hover:bg-panel2 hover:text-ink'
  const toolOn = 'bg-accentsoft text-accent'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge tone="brand">{task.id}</Badge>
          <Badge tone="neutral">{task.unitName}</Badge>
          <Badge tone="accent">{task.subName}</Badge>
          <Badge tone="neutral">{task.duration}</Badge>
          <Badge tone="neutral">满分 {task.fullScore}</Badge>
          {task.hasCode && <Badge tone="ok">{total} 个空</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setRubricOn(v => !v)}
            aria-pressed={rubricOn}
            className={cn(pageBtn, rubricOn ? pageOn : pageIdle)}
            title="展开 / 收起评分细则"
          >
            评分细则
            <span className={chip}>{rubricTotal} 分</span>
          </button>
          <CopyButton text={() => taskToText(task)} label="复制整题" />
          {task.hasCode && (
            <button
              onClick={() => downloadFile(`${task.id}.ipynb`, buildIpynb(task, mine))}
              className={cn(pageBtn, pageIdle)}
            >
              下载填好的 ipynb
            </button>
          )}
        </div>
      </div>

      {rubricOn && (
        <Card className="enter overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-panel2 px-4 py-3">
            <h3 className="text-[13.5px] font-semibold">评分细则</h3>
            <span className="tabular text-[12px] text-ink3">
              共 {task.rubric.length} 项 · 合计 {rubricTotal} 分
            </span>
          </div>
          <div className="max-h-[380px] overflow-auto">
            <table className="w-full text-[12.5px]">
              <tbody>
                {task.rubric.map((r, ri) => (
                  <tr
                    key={r.id}
                    style={{ animationDelay: `${Math.min(ri, 14) * 20}ms` }}
                    className="anim-slide border-b border-line/60 last:border-0"
                  >
                    <td className="w-[46px] px-3 py-2 align-top font-mono text-[11.5px] text-ink3">{r.id}</td>
                    <td className="w-[36px] px-1 py-2 align-top text-right font-semibold tabular">{r.score}</td>
                    <td className="px-3 py-2 leading-relaxed text-ink2">{r.desc}</td>
                  </tr>
                ))}
                {!task.rubric.length && (
                  <tr>
                    <td className="px-3 py-6 text-center text-ink3">该题站点未提供逐项细则</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 左侧题干；右侧代码（代码题）或参考答案（非代码题） */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 p-5 sm:p-6">
          <Blocks sections={task.sections} title={task.title} />
        </Card>

        {task.hasCode ? (
          <Card className="flex min-w-0 flex-col p-4 sm:p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh_-_2rem)] lg:self-start">
            <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="text-[13.5px] font-semibold">代码骨架</h3>
              <span className="tabular text-[12px] text-ink3">
                已填 {filledCount}/{total}
              </span>
              <div className="ml-auto flex items-center gap-1">
                {task.steps.length > 0 && (
                  <button
                    onClick={() => setTutorialOn(v => !v)}
                    aria-pressed={tutorialOn}
                    className={cn(tool, tutorialOn ? toolOn : toolIdle)}
                    title="把图文教程展开成代码注释"
                  >
                    教程
                  </button>
                )}
                <button
                  onClick={() => setShowAnswer(v => !v)}
                  aria-pressed={showAnswer}
                  className={cn(tool, showAnswer ? toolOn : toolIdle)}
                  title="在空里显示参考答案"
                >
                  答案
                </button>
                <button
                  onClick={() => {
                    clear(task.id)
                    setShowAnswer(false)
                  }}
                  className={cn(tool, toolIdle)}
                  title="清空本题所有填空"
                >
                  清空
                </button>
              </div>
            </div>
            <div className="mt-2 h-[3px] w-full shrink-0 overflow-hidden rounded-full bg-line/60">
              <div
                className="h-full rounded-full bg-accent/70 transition-[width] duration-500 ease-out"
                style={{ width: `${fillRate}%` }}
              />
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-auto">
              <SkeletonEditor
                task={task}
                filled={mine}
                onChange={(i, v) => setBlank(task.id, i, v)}
                checked={checked}
                showAnswer={showAnswer}
                tutorial={tutorial}
              />
              {tutorial && tutorial.leftover.length > 0 && (
                <div className="mt-3 rounded-lg border border-teal/30 bg-panel2 px-3 py-2 font-mono text-[13px] leading-[2]">
                  <div className="mb-1 font-sans text-[12px] font-semibold text-ink2">补充说明</div>
                  {tutorial.leftover.map((it, i) =>
                    it.notes.map((n, j) => (
                      <div key={`l-${i}-${j}`} className="whitespace-pre-wrap text-teal">
                        # {j === 0 ? `${it.step}：` : '　'}{n}
                      </div>
                    )),
                  )}
                </div>
              )}
            </div>

            <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2.5 border-t border-line pt-3">
              <button
                onClick={check}
                className="focus-ring press rounded-lg bg-ink px-4 py-2 text-[13px] font-medium text-paper transition hover:opacity-90"
              >
                检查
              </button>
              {checked ? (
                <span
                  key={`${right}-${total}`}
                  className={cn('anim-pop text-[14px] font-semibold', right === total ? 'text-ok' : 'text-accent')}
                >
                  {right} / {total} 空正确
                </span>
              ) : (
                <span className="text-[12px] text-ink3">填完点「检查」，只比对写法、不执行代码</span>
              )}
            </div>
          </Card>
        ) : (
          <Card className="flex min-w-0 flex-col overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh_-_2rem)] lg:self-start">
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-panel2 px-4 py-3">
              <h3 className="text-[13.5px] font-semibold">参考答案</h3>
              {answerHasMarks && (
                <span className="rounded bg-accentsoft px-1.5 py-[1px] text-[11px] font-medium text-accent">
                  底色 = 原题挖空处
                </span>
              )}
              <span className="ml-auto text-[12px] text-ink3">
                {task.steps.length > 0 ? '来自图文教程步骤' : '来自站点答题卷'}
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
              {task.steps.length > 0 ? (
                <StepsView steps={task.steps} />
              ) : task.answer.length > 0 ? (
                <Blocks sections={task.answer} hideTitlePrefix={task.id} textifyCode />
              ) : (
                <p className="text-[13px] text-ink3">站点未提供该题参考答案。</p>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* 代码题的主观部分单独附在下方 */}
      {task.hasCode && subjective.length > 0 && (
        <Card className="enter overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-panel2 px-4 py-3">
            <h3 className="text-[13.5px] font-semibold">主观题参考答案</h3>
            <span className="text-[12px] text-ink3">规范 / 方案 / 报告类</span>
          </div>
          <div className="px-5 py-4">
            <StepsView steps={subjective} />
          </div>
        </Card>
      )}
    </div>
  )
}
