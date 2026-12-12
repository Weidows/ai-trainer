import { useEffect, useState, type ReactElement } from 'react'
import { cn } from './lib/utils'
import { useMarks, useTheme } from './lib/store'
import Overview from './pages/Overview'
import Drill from './pages/Drill'
import Cheat from './pages/Cheat'
import Mock from './pages/Mock'
import theory from './data/theory.json'
import practical from './data/practical.json'
import type { Question, Task } from './types'

const THEORY = theory as Question[]
const TASKS = practical as Task[]

type Route = 'overview' | 'drill' | 'cheat' | 'mock'

const NAV: { key: Route; label: string; hint: string; icon: ReactElement }[] = [
  {
    key: 'overview',
    label: '概览',
    hint: '考什么、怎么考',
    icon: (
      <>
        <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H12v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
        <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H12v16h6.5a1.5 1.5 0 0 0 1.5-1.5z" />
      </>
    ),
  },
  {
    key: 'drill',
    label: '刷题',
    hint: '900 理论 + 40 实操',
    icon: (
      <>
        <path d="M9 11l3 3 8-8" />
        <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
      </>
    ),
  },
  {
    key: 'cheat',
    label: '速查',
    hint: '考点 / 易错 / 口诀',
    icon: (
      <>
        <path d="M4 19.5V6a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 1.5z" />
        <path d="M8 8h7M8 12h7" />
      </>
    ),
  },
  {
    key: 'mock',
    label: '模拟考',
    hint: '按真实卷面组卷',
    icon: (
      <>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2M9 2h6" />
      </>
    ),
  },
]

function Credit() {
  const link = 'underline decoration-line2 underline-offset-2 hover:text-ink'
  return (
    <>
      题目与素材来自上海交通大学终身教育学院《人工智能训练师（三级）》指导手册、
      <a className={link} href="https://gjzs.sjtu.edu.cn/skill" target="_blank" rel="noreferrer">
        gjzs.sjtu.edu.cn
      </a>
      ，解析与图文教程整理自
      <a className={link} href="https://ai-trainer.nccloudservice.com/" target="_blank" rel="noreferrer">
        ai-trainer.nccloudservice.com
      </a>
      。仅供个人备考。
    </>
  )
}

function routeFromHash(): Route {
  const h = location.hash.replace(/^#\/?/, '')
  return (['overview', 'drill', 'cheat', 'mock'] as Route[]).includes(h as Route) ? (h as Route) : 'overview'
}

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromHash)
  // 刷题页的子页面（理论 / 实操）与当前打开的实操题，都放到侧栏控制
  const [drillTab, setDrillTab] = useState<'theory' | 'practical'>('theory')
  const [openTask, setOpenTask] = useState<string | null>(null)
  const { theme, toggle } = useTheme()
  const { marks } = useMarks()

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [route])

  const go = (r: Route) => {
    location.hash = `#/${r}`
    setRoute(r)
    if (r !== 'drill') setOpenTask(null)
  }

  const done = Object.keys(marks).length
  const right = Object.values(marks).filter(m => m.r === 'right').length

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex w-full max-w-[1840px] flex-col lg:flex-row">
        {/* 侧边栏 */}
        <aside className="sticky top-0 z-30 shrink-0 border-b border-line bg-paper/95 backdrop-blur lg:flex lg:h-screen lg:w-[268px] lg:flex-col lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between px-4 py-3.5 lg:block lg:px-5 lg:py-7">
            <button onClick={() => go('overview')} className="focus-ring flex items-center gap-2.5 text-left">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-[15.5px] font-bold text-paper transition-transform duration-300 hover:scale-105">
                AI
              </span>
              <span className="leading-tight">
                <span className="block text-[16.5px] font-semibold tracking-tight">人工智能训练师</span>
                <span className="block text-[12.5px] text-ink3">三级 · 备考工作台</span>
              </span>
            </button>
            <div className="flex items-center gap-1.5 lg:hidden">
              <a
                href="https://github.com/Weidows/ai-trainer"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub 项目地址"
                className="focus-ring rounded-lg border border-line p-1.5 text-ink3"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.55v-2.1c-3.2.7-3.88-1.35-3.88-1.35-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.41-5.26 5.7.41.36.78 1.06.78 2.14v3.17c0 .3.21.66.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
                </svg>
              </a>
              <button
                onClick={toggle}
                className="focus-ring rounded-lg border border-line p-1.5 text-ink2 hover:text-ink"
                aria-label="切换主题"
              >
                {theme === 'dark' ? '☀' : '☾'}
              </button>
            </div>
          </div>

          <nav className="hidden gap-1 px-3 pb-0 lg:flex lg:flex-col">
            {NAV.map(n => {
              const active = route === n.key
              return (
                <div key={n.key}>
                  <button
                    onClick={() => go(n.key)}
                    className={cn(
                      'focus-ring group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition',
                      active ? 'bg-panel text-ink shadow-[0_1px_0_rgba(0,0,0,0.03)]' : 'text-ink2 hover:bg-panel/70 hover:text-ink',
                    )}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={active ? 'text-accent' : 'text-ink3 group-hover:text-ink2'}
                    >
                      {n.icon}
                    </svg>
                    <span className="text-[16px] font-medium">{n.label}</span>
                    <span className="ml-auto hidden text-[12px] text-ink3 lg:block">{n.hint}</span>
                  </button>

                  {n.key === 'drill' && active && (
                    <div className="anim-slide mt-1 mb-1.5 ml-[26px] flex flex-col gap-0.5 border-l border-line pl-2">
                      {(
                        [
                          ['theory', '理论 900'],
                          ['practical', '实操 40'],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          onClick={() => {
                            setDrillTab(k)
                            setOpenTask(null)
                          }}
                          className={cn(
                            'focus-ring rounded-md px-2.5 py-1.5 text-left text-[14.5px] transition',
                            drillTab === k
                              ? 'bg-panel2 font-medium text-ink'
                              : 'text-ink3 hover:bg-panel2/60 hover:text-ink2',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                      {drillTab === 'practical' && openTask && (
                        <button
                          onClick={() => setOpenTask(null)}
                          className="focus-ring mt-0.5 rounded-md px-2.5 py-1.5 text-left text-[13.5px] text-accent transition hover:bg-accentsoft"
                        >
                          ← 返回题目列表
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          <div className="hidden px-4 pt-6 pb-6 lg:mt-auto lg:block">
            <div className="rounded-lg border border-line bg-panel2 p-3">
              <div className="flex items-baseline justify-between text-[13px] text-ink3">
                <span>理论进度</span>
                <span className="tabular text-ink2">
                  {done} / {THEORY.length}
                </span>
              </div>
              <div className="mt-2 h-[6px] overflow-hidden rounded-full bg-line/60">
                <div
                  className="h-full rounded-full bg-brand/70 transition-[width] duration-700 ease-out"
                  style={{ width: `${Math.min(100, (done / THEORY.length) * 100)}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[12.5px] text-ink3">
                <span>答对 {right}</span>
                <span>正确率 {done ? Math.round((right / done) * 100) : 0}%</span>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              <button
                onClick={toggle}
                className="focus-ring flex flex-1 items-center justify-between rounded-lg px-1 py-1.5 text-[12.5px] text-ink3 hover:text-ink"
              >
                <span>{theme === 'dark' ? '深色模式' : '浅色模式'}</span>
                <span className="rounded border border-line px-1.5 py-0.5 text-[11.5px]">{theme === 'dark' ? '☾' : '☀'}</span>
              </button>
              <a
                href="https://github.com/Weidows/ai-trainer"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub 项目地址"
                title="GitHub 项目地址"
                className="focus-ring rounded-lg border border-line p-1.5 text-ink3 transition hover:border-line2 hover:text-ink"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.55v-2.1c-3.2.7-3.88-1.35-3.88-1.35-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.43-2.69 5.41-5.26 5.7.41.36.78 1.06.78 2.14v3.17c0 .3.21.66.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
                </svg>
              </a>
            </div>
            <div className="mt-4 text-[12px] leading-relaxed text-ink3">
              题库 {THEORY.length} 题 · 实操 {TASKS.length} 题
            </div>
            <div className="mt-3 border-t border-line pt-3 text-[12px] leading-[1.7] text-ink3">
              <Credit />
            </div>
          </div>
        </aside>

        {/* 主内容 */}
        <main className="min-w-0 flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-12 lg:py-10 lg:pb-10">
          {route === 'overview' && <Overview onGo={go} />}
          {route === 'drill' && (
            <Drill
              tab={drillTab}
              onTabChange={t => {
                setDrillTab(t)
                setOpenTask(null)
              }}
              openTaskId={openTask}
              onOpenTask={setOpenTask}
            />
          )}
          {route === 'cheat' && <Cheat />}
          {route === 'mock' && <Mock />}
          {/* 移动端没有侧栏，出处声明留在页面底部 */}
          <footer className="mt-12 border-t border-line pt-4 text-[12.5px] leading-relaxed text-ink3 lg:hidden">
            <Credit />
          </footer>
        </main>
      </div>

      {/* 移动端底部导航 */}
      <nav
        aria-label="主导航"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto grid max-w-[520px] grid-cols-4">
          {NAV.map(n => {
            const active = route === n.key
            return (
              <button
                key={n.key}
                onClick={() => go(n.key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-0.5 py-2 transition active:scale-95',
                  active ? 'text-accent' : 'text-ink3',
                )}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? 2 : 1.7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {n.icon}
                </svg>
                <span className="text-[12px] font-medium">{n.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
