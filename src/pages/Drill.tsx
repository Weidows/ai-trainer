import { useEffect, useMemo, useRef, useState } from 'react'
import theory from '../data/theory.json'
import practical from '../data/practical.json'
import type { Kind, Question, Task } from '../types'
import { Badge, Bar, Card, Empty, SectionTitle } from '../components/ui'
import QuestionCard from '../components/QuestionCard'
import TaskDetail from '../components/TaskDetail'
import { cn, isRight, pct, shuffleWithSeed } from '../lib/utils'
import { useMarks, useStored, useTaskAnswers } from '../lib/store'

const THEORY = theory as Question[]
const TASKS = practical as Task[]

type Filter = 'all' | Kind
const KIND_LABEL: Record<Filter, string> = { all: '全部', judge: '判断题', single: '单选题', multi: '多选题' }

type DrillProps = {
  tab: 'theory' | 'practical'
  onTabChange: (t: 'theory' | 'practical') => void
  openTaskId: string | null
  onOpenTask: (id: string | null) => void
}

export default function Drill({ tab, onTabChange, openTaskId, onOpenTask }: DrillProps) {
  return (
    <div className="enter space-y-5">
      <h1 className="sr-only">刷题</h1>
      {/* 桌面端在左侧栏切换，只有窄屏才显示这里的切换条 */}
      <div className="flex flex-wrap items-center gap-3 lg:hidden">
        <div className="flex rounded-xl border border-line bg-panel p-1">
          {(
            [
              ['theory', `理论 ${THEORY.length}`],
              ['practical', `实操 ${TASKS.length}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => onTabChange(k)}
              className={cn(
                'focus-ring press min-h-[40px] rounded-lg px-5 py-2 text-[15.5px] font-medium transition-all duration-200 sm:min-h-0',
                tab === k ? 'scale-[1.02] bg-ink text-paper shadow-sm' : 'text-ink2 hover:bg-panel2 hover:text-ink',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div key={tab} className="enter">
        {tab === 'theory' ? <TheoryDrill /> : <PracticalDrill openId={openTaskId} setOpenId={onOpenTask} />}
      </div>
    </div>
  )
}

/* ----------------------------- 理论 ----------------------------- */

function TheoryDrill() {
  const { marks, record, reset } = useMarks()
  const [filter, setFilter] = useState<Filter>('all')
  const [chapter, setChapter] = useState('all')
  const [scope, setScope] = useState<'all' | 'wrong' | 'todo'>('all')
  const [mix, setMix] = useState(false)
  const [seed, setSeed] = useState(() => Date.now())
  const [idx, setIdx] = useState(0)
  // 每次点筛选按钮都 +1，用于重新取一批题（即使点的还是同一个筛选）
  const [nonce, setNonce] = useState(0)

  const chapters = useMemo(() => {
    const seen: { key: string; name: string; n: number }[] = []
    for (const q of THEORY) {
      const cur = seen.find(s => s.key === q.chapter)
      if (cur) cur.n++
      else seen.push({ key: q.chapter, name: q.chapterName, n: 1 })
    }
    return seen
  }, [])

  // 题目列表按「筛选条件」定格：答题后不会因为 marks 变化把当前题挤出列表
  const filterKey = `${filter}|${chapter}|${scope}|${mix}|${seed}|${nonce}`
  const snapRef = useRef<{ key: string; ids: string[] } | null>(null)
  const list = useMemo(() => {
    if (snapRef.current?.key !== filterKey) {
      let arr = THEORY
      if (filter !== 'all') arr = arr.filter(q => q.kind === filter)
      if (chapter !== 'all') arr = arr.filter(q => q.chapter === chapter)
      if (scope === 'wrong') arr = arr.filter(q => marks[q.id]?.r === 'wrong')
      if (scope === 'todo') arr = arr.filter(q => !marks[q.id])
      if (mix) arr = shuffleWithSeed(arr, seed)
      snapRef.current = { key: filterKey, ids: arr.map(q => q.id) }
    }
    const byId = new Map(THEORY.map(q => [q.id, q]))
    return snapRef.current.ids.map(id => byId.get(id)!).filter(Boolean)
    // marks 故意不进依赖：只在筛选条件变化时重新取题
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey])

  useEffect(() => {
    setIdx(0)
  }, [filterKey])

  const q = list[Math.min(idx, list.length - 1)]
  const mark = q ? marks[q.id] : undefined
  const doneInList = list.filter(x => marks[x.id]).length
  const rightInList = list.filter(x => marks[x.id]?.r === 'right').length

  const next = () => setIdx(i => Math.min(list.length - 1, i + 1))
  const prev = () => setIdx(i => Math.max(0, i - 1))

  // 背题模式：直接看答案和解析，不记录作答
  const [recite, setRecite] = useStored<boolean>('recite', false)

  // 滚轮翻题：默认开，可关；一次滚动只切一题，滚动停下才解锁
  const [wheelOn, setWheelOn] = useState(true)
  const wheelLock = useRef(false)
  const wheelTimer = useRef<number | undefined>(undefined)
  const wheelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = wheelRef.current
    if (!el) return
    // 必须用非被动监听，否则无法阻止页面跟着一起滚
    const onWheel = (e: WheelEvent) => {
      if (!wheelOn) return
      // 只认纵向滚动，横向滚动交给浏览器
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
      // 抖动一下的小 delta 不算
      if (Math.abs(e.deltaY) < 6) return
      const dir = e.deltaY > 0 ? 1 : -1
      const atEdge = dir > 0 ? idx >= list.length - 1 : idx <= 0
      if (atEdge) return
      e.preventDefault()
      // 一次手势只翻一题：滚动期间不断续期，停下来才解锁
      if (!wheelLock.current) {
        wheelLock.current = true
        dir > 0 ? next() : prev()
      }
      window.clearTimeout(wheelTimer.current)
      wheelTimer.current = window.setTimeout(() => {
        wheelLock.current = false
      }, 320)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    // 注意：清理时只解绑监听，不能清掉解锁定时器，
    // 否则翻题导致 idx 变化会重新跑这个 effect，把定时器一起取消，锁就再也解不开
    return () => el.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wheelOn, idx, list.length])

  // 卸载时才清定时器
  useEffect(() => () => window.clearTimeout(wheelTimer.current), [])

  // 侧栏「最近作答」：按作答时间倒序取 5 条，仅显示当前列表里的题
  const recent = useMemo(() => {
    const inList = new Set(list.map(x => x.id))
    return Object.entries(marks)
      .filter(([id]) => inList.has(id))
      .sort((a, b) => b[1].t - a[1].t)
      .slice(0, 5)
      .map(([id, m]) => ({ id, r: m.r, stem: THEORY.find(x => x.id === id)?.stem ?? '' }))
  }, [marks, list])

  return (
    <div className="flex min-h-[calc(100dvh_-_12rem)] flex-col gap-4">
      {/* 工具栏 */}
      <Card className="shrink-0 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-lg border border-line bg-panel2 p-1">
            {(['all', 'judge', 'single', 'multi'] as Filter[]).map(f => (
              <button
                key={f}
                onClick={() => {
                  setFilter(f)
                  setNonce(n => n + 1)
                }}
                className={cn(
                  'min-h-[38px] rounded-md px-3.5 py-1.5 text-[14.5px] font-medium transition sm:min-h-0',
                  filter === f ? 'bg-panel text-ink shadow-sm' : 'text-ink3 hover:text-ink2',
                )}
              >
                {KIND_LABEL[f]}
              </button>
            ))}
          </div>

          <select
            value={chapter}
            onChange={e => {
              setChapter(e.target.value)
              setNonce(n => n + 1)
            }}
            className="focus-ring min-h-[38px] max-w-[52%] flex-1 rounded-lg border border-line bg-panel px-3 py-1.5 text-[14.5px] text-ink2 sm:flex-none"
          >
            <option value="all">全部单元（{THEORY.length}）</option>
            {chapters.map(c => (
              <option key={c.key} value={c.key}>
                {c.name}（{c.n}）
              </option>
            ))}
          </select>

          <div className="flex gap-1">
            {(
              [
                ['all', '全部'],
                ['todo', '未做'],
                ['wrong', `错题 ${Object.values(marks).filter(m => m.r === 'wrong').length}`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => {
                  setScope(k)
                  setNonce(n => n + 1)
                }}
                className={cn(
                  'press min-h-[38px] rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
                  scope === k ? 'border-ink/30 bg-panel2 font-medium text-ink' : 'border-line text-ink3 hover:text-ink2',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setMix(v => !v)
                setNonce(n => n + 1)
              }}
              aria-pressed={mix}
              title="打散题目顺序，跨题型、跨单元随机排列"
              className={cn(
                'focus-ring press flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
                mix
                  ? 'border-accent/40 bg-accentsoft font-medium text-accent'
                  : 'border-line text-ink3 hover:text-ink2',
              )}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
              </svg>
              混排
            </button>
            {mix && (
              <button
                onClick={() => {
                  setSeed(Date.now())
                  setNonce(n => n + 1)
                }}
                title="重新洗一副"
                className="focus-ring press min-h-[38px] rounded-lg border border-line px-3 py-1.5 text-[14px] text-ink3 hover:text-ink sm:min-h-0"
              >
                ↻ 重洗
              </button>
            )}
          </div>

          <button
            onClick={() => setWheelOn(v => !v)}
            aria-pressed={wheelOn}
            title="在题目区域上下滚动鼠标滚轮切换题目"
            className={cn(
              'focus-ring press flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
              wheelOn
                ? 'border-accent/40 bg-accentsoft font-medium text-accent'
                : 'border-line text-ink3 hover:text-ink2',
            )}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="7" y="2" width="10" height="20" rx="5" />
              <path d="M12 6v3" />
            </svg>
            滚轮翻题
          </button>

          <button
            onClick={() => setRecite(v => !v)}
            aria-pressed={recite}
            title="背题模式：直接显示正确答案和解析，不需要作答、不记录进度"
            className={cn(
              'focus-ring press flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
              recite
                ? 'border-accent/40 bg-accentsoft font-medium text-accent'
                : 'border-line text-ink3 hover:text-ink2',
            )}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 4.5A2.5 2.5 0 0 1 4.5 2H20v18H4.5A2.5 2.5 0 0 1 2 17.5z" />
              <path d="M6 7h9M6 11h6" />
            </svg>
            背题
          </button>

          <div className="ml-auto flex items-center gap-3 text-[14px] text-ink3">
            <span className="tabular hidden xl:inline">
              本组 {doneInList}/{list.length} · 正确率 {doneInList ? pct(rightInList, doneInList) : 0}%
            </span>
            <button
              onClick={() => {
                reset()
                setNonce(n => n + 1)
              }}
              className="hover:text-bad"
            >
              重置进度
            </button>
          </div>
        </div>
        <div className="mt-3">
          <Bar value={doneInList} max={list.length || 1} />
        </div>
      </Card>

      {!q ? (
        <Empty>{scope === 'wrong' ? '还没有错题，继续刷。' : '这个筛选条件下没有题目。'}</Empty>
      ) : (
        <div className="grid flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_268px]">
        <div ref={wheelRef} className="flex min-w-0 flex-1 flex-col gap-4">
          <QuestionCard
            className="min-h-[320px] flex-1"
            q={q}
            picked={mark?.picked}
            revealed={Boolean(mark)}
            study={recite}
            onAnswer={picked => record(q.id, isRight(q, picked), picked)}
            onNext={next}
            onPrev={prev}
          />

          <div className="flex shrink-0 items-center justify-between gap-2">
            <button
              onClick={prev}
              disabled={idx === 0}
              className="focus-ring press min-h-[44px] rounded-lg border border-line bg-panel px-5 py-2 text-[15px] text-ink2 transition hover:border-line2 hover:text-ink disabled:opacity-40 sm:min-h-0"
            >
              ← 上一题
            </button>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={list.length}
                value={idx + 1}
                onChange={e => setIdx(Math.max(0, Math.min(list.length - 1, Number(e.target.value) - 1)))}
                className="tabular w-[76px] rounded-lg border border-line bg-panel px-2 py-1.5 text-center text-[14.5px]"
              />
              <span className="tabular text-[14.5px] text-ink3">/ {list.length}</span>
            </div>
            <button
              onClick={next}
              disabled={idx >= list.length - 1}
              className="focus-ring press min-h-[44px] rounded-lg border border-line bg-panel px-5 py-2 text-[15px] text-ink2 transition hover:border-line2 hover:text-ink disabled:opacity-40 sm:min-h-0"
            >
              下一题 →
            </button>
          </div>

          <p className="shrink-0 text-center text-[12.5px] text-ink3 xl:hidden">
            快捷键：← → 翻题 · 滚轮翻题 · 1–5 选选项 · Enter 提交多选或进下一题{recite ? ' · 背题模式直接看答案' : ''}
          </p>
        </div>

          <aside className="hidden flex-col gap-3 xl:flex">
            <Card className="p-4">
              <div className="text-[13px] font-semibold text-ink3">本组进度</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="tabular text-[28.5px] leading-none font-semibold text-ink">{doneInList}</span>
                <span className="tabular text-[14px] text-ink3">/ {list.length} 题</span>
              </div>
              <div className="mt-3">
                <Bar value={doneInList} max={list.length || 1} />
              </div>
              <div className="mt-3 flex items-center justify-between text-[13px] text-ink3">
                <span>答对 {rightInList}</span>
                <span className="tabular">正确率 {doneInList ? pct(rightInList, doneInList) : 0}%</span>
              </div>
            </Card>

            <Card className="p-4">
              <div className="text-[13px] font-semibold text-ink3">题型分布</div>
              <div className="mt-2.5 space-y-2">
                {(['judge', 'single', 'multi'] as const).map(k => {
                  const all = list.filter(x => x.kind === k)
                  const done = all.filter(x => marks[x.id]).length
                  return (
                    <div key={k}>
                      <div className="mb-1 flex items-baseline justify-between text-[13px]">
                        <span className="text-ink2">{KIND_LABEL[k]}</span>
                        <span className="tabular text-ink3">
                          {done}/{all.length}
                        </span>
                      </div>
                      <Bar value={done} max={all.length || 1} tone={k === 'judge' ? 'accent' : k === 'single' ? 'brand' : 'ok'} />
                    </div>
                  )
                })}
              </div>
            </Card>

            <Card className="p-4">
              <div className="text-[13px] font-semibold text-ink3">最近作答</div>
              {recent.length === 0 ? (
                <p className="mt-2 text-[13px] leading-relaxed text-ink3">还没有作答记录。</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {recent.map(r => (
                    <li key={r.id} className="flex items-start gap-1.5 text-[13px] leading-snug">
                      <span
                        className={cn(
                          'mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full',
                          r.r === 'right' ? 'bg-ok' : 'bg-bad',
                        )}
                      />
                      <span className="line-clamp-2 min-w-0 text-ink2">{r.stem}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="rounded-xl border border-line bg-panel2 px-4 py-3 text-[12.5px] leading-[1.9] text-ink3">
              <div className="mb-1 font-semibold text-ink2">快捷键</div>
              <div>← → 翻题</div>
              <div>滚轮上下翻题{wheelOn ? '' : '（已关）'}</div>
              <div>背题{recite ? '（已开：直接看答案）' : ''}</div>
              <div>1–5 选选项</div>
              <div>Enter 提交多选 / 下一题</div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

/* ----------------------------- 实操 ----------------------------- */

function PracticalDrill({
  openId,
  setOpenId,
}: {
  openId: string | null
  setOpenId: (id: string | null) => void
}) {
  const { answers } = useTaskAnswers()
  const [unit, setUnit] = useState<string>('all')
  const [mix, setMix] = useState(false)
  const [seed, setSeed] = useState(() => Date.now())

  const units = useMemo(() => {
    const seen: string[] = []
    for (const t of TASKS) if (!seen.includes(t.unit)) seen.push(t.unit)
    return seen
  }, [])

  const list = useMemo(() => {
    const arr = unit === 'all' ? TASKS : TASKS.filter(t => t.unit === unit)
    return mix ? shuffleWithSeed(arr, seed) : arr
  }, [unit, mix, seed])
  const task = TASKS.find(t => t.id === openId)

  if (task) {
    return (
      <div className="space-y-3">
        <button
          onClick={() => setOpenId(null)}
          className="focus-ring press rounded-lg border border-line bg-panel px-4 py-2 text-[14.5px] text-ink2 transition hover:border-line2 hover:text-ink lg:hidden"
        >
          ← 返回题目列表
        </button>
        <TaskDetail task={task} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setUnit('all')}
          className={cn(
            'press min-h-[38px] rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
            unit === 'all' ? 'border-ink/30 bg-panel2 font-medium text-ink' : 'border-line text-ink3 hover:text-ink2',
          )}
        >
          全部 40 题
        </button>
        {units.map(u => (
          <button
            key={u}
            onClick={() => setUnit(u)}
            className={cn(
              'press min-h-[38px] rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
              unit === u ? 'border-ink/30 bg-panel2 font-medium text-ink' : 'border-line text-ink3 hover:text-ink2',
            )}
          >
            {u}
          </button>
        ))}

        <button
          onClick={() => setMix(v => !v)}
          aria-pressed={mix}
          title="打散题目顺序"
          className={cn(
            'focus-ring press ml-auto flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[14.5px] transition sm:min-h-0',
            mix ? 'border-accent/40 bg-accentsoft font-medium text-accent' : 'border-line text-ink3 hover:text-ink2',
          )}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
          </svg>
          混排
        </button>
        {mix && (
          <button
            onClick={() => setSeed(Date.now())}
            className="focus-ring press min-h-[38px] rounded-lg border border-line px-3 py-1.5 text-[14px] text-ink3 hover:text-ink sm:min-h-0"
          >
            ↻ 重洗
          </button>
        )}
      </div>

      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {list.map(t => {
          const mine = answers[t.id]?.blanks ?? []
          const total = t.blanks.length
          const filled = mine.filter(x => x && x.trim()).length
          const checked = Boolean(answers[t.id]?.checked)
          return (
            <button
              key={t.id}
              onClick={() => setOpenId(t.id)}
              className="focus-ring lift group rounded-xl border border-line bg-panel p-4 text-left hover:border-line2"
            >
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[14px] font-semibold text-accent">{t.id}</span>
                <Badge tone="neutral">{t.duration}</Badge>
                <Badge tone={t.hasCode ? 'brand' : 'neutral'}>{t.hasCode ? `${total} 空` : '非代码'}</Badge>
                <span className="tabular ml-auto text-[12.5px] text-ink3">{t.fullScore} 分</span>
              </div>
              <h3 className="mt-2 line-clamp-2 text-[15.5px] leading-snug font-medium text-ink">{t.title}</h3>
              <div className="mt-2 flex items-center gap-2 text-[12.5px] text-ink3">
                <span>{t.subName}</span>
                {t.hasCode && (
                  <span className="ml-auto tabular">
                    {checked ? <span className="text-ok">已检查</span> : filled ? `已填 ${filled}/${total}` : '未开始'}
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>

      <SectionTitle
        eyebrow="说明"
        title="怎么练这 40 道题"
        desc="先看题干和评分细则，自己想代码，然后在空白里敲；敲完点「检查」对写法，再去 Jupyter 里跑一遍确认输出，最后按考场的命名要求截图。"
      />
    </div>
  )
}
