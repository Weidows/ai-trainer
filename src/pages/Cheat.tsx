import { useMemo, useState } from 'react'
import cheat from '../data/cheatsheet.json'
import type { Cheat } from '../types'
import { Badge, Bar, Card, CopyButton, Empty, SectionTitle } from '../components/ui'
import { cn, pct } from '../lib/utils'

const C = cheat as Cheat

export default function CheatPage() {
  const [q, setQ] = useState('')
  const [level, setLevel] = useState<'all' | '致命' | '高' | '中'>('all')
  const [trapKind, setTrapKind] = useState<'全部' | '单选' | '多选' | '判断'>('全部')

  const rows = useMemo(() => {
    const kw = q.trim().toLowerCase()
    if (!kw) return C.memo
    return C.memo
      .map(g => ({
        ...g,
        rows: g.rows.filter(
          r =>
            r.point.toLowerCase().includes(kw) ||
            r.code.toLowerCase().includes(kw) ||
            r.meaning.toLowerCase().includes(kw) ||
            r.mnemonic.toLowerCase().includes(kw),
        ),
      }))
      .filter(g => g.rows.length)
  }, [q])

  const pitfalls = C.pitfalls.filter(p => level === 'all' || p.level === level)
  const st = C.stats
  const T = C.tips
  const traps = trapKind === '全部' ? T.traps : T.traps.filter(t => t.kind === trapKind)
  const sevTone = (s: string) => (s === '高' ? 'bad' : s === '中' ? 'accent' : 'neutral') as 'bad' | 'accent' | 'neutral'
  const judgeTotal = st.judgeAnswer['√'] + st.judgeAnswer['×']
  const multiTotal = Object.values(st.multiAnswerLen).reduce((a, b) => a + b, 0)
  const singleTotal = Object.values(st.singleAnswer).reduce((a, b) => a + b, 0)

  return (
    <div className="enter space-y-12">
      <h1 className="sr-only">速查</h1>

      {/* 出题套路与答题技巧 */}
      <section>
        <SectionTitle
          eyebrow="900 题全量核对"
          title="出题套路与答题技巧"
          desc="把理论题库逐题过了一遍：什么样的措辞大概率判对、哪些是出题人刻意挖的坑、哪几道我认为答案站不住。统计数字都来自这套 900 道题的真实答案。"
          right={
            <span className="rounded-lg border border-line bg-panel px-3 py-1.5 text-[13px] text-ink3">
              逐题存疑 <span className="tabular font-semibold text-accent">{T.traps.length}</span> 道
            </span>
          }
        />
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-accent/30 bg-accentsoft px-4 py-3 text-[14px] leading-relaxed text-ink2">
          <span className="mt-[3px] shrink-0 rounded bg-accent px-1.5 py-[1px] text-[11.5px] font-semibold text-white">
            注意
          </span>
          <span>{T.note}</span>
        </div>

        {/* 判断题 */}
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line bg-panel2 px-4 py-3">
              <h3 className="text-[15px] font-semibold">判断题：看到这些词怎么答</h3>
              <span className="ml-auto text-[12.5px] text-ink3">共 {T.judge.total} 道</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-[14px]">
                <thead>
                  <tr className="border-b border-line/70 text-left text-[12px] text-ink3">
                    <th className="px-3 py-2 font-medium">信号词 / 句式</th>
                    <th className="w-[52px] px-2 py-2 text-right font-medium">样本</th>
                    <th className="w-[92px] px-2 py-2 text-right font-medium">命中</th>
                    <th className="w-[84px] px-2 py-2 text-center font-medium">怎么答</th>
                  </tr>
                </thead>
                <tbody>
                  {T.judge.signals.map(s => (
                    <tr key={s.label} className="border-b border-line/50 transition-colors last:border-0 hover:bg-panel2/70">
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-ink">{s.label}</span>
                          <span className="sm:hidden">
                            <Badge tone={s.basis === 'x' ? 'bad' : 'ok'}>{s.call}</Badge>
                          </span>
                        </div>
                        <div className="mt-0.5 text-[12px] leading-snug text-ink3">{s.note}</div>
                      </td>
                      <td className="tabular px-2 py-2 text-right text-ink3">{s.n}</td>
                      <td className="tabular px-2 py-2 text-right text-ink2">
                        {s.rate}% {s.basis === 'x' ? '判 ×' : '判 √'}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <Badge tone={s.basis === 'x' ? 'bad' : 'ok'}>{s.call}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="space-y-3">
            <Card className="p-5">
              <h3 className="text-[15px] font-semibold">句子越长，越可能判 √</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink3">长句往往加了条件、列举或补充说明，把绝对断言软化了。</p>
              <div className="mt-3.5 space-y-3">
                {T.judge.bands.map(b => (
                  <div key={b.label}>
                    <div className="mb-1 flex items-baseline justify-between text-[13px]">
                      <span className="text-ink2">{b.label}</span>
                      <span className="tabular text-ink3">
                        {b.yesRate}% 判 √ · {b.n} 道
                      </span>
                    </div>
                    <Bar value={b.yesRate} max={100} tone={b.yesRate >= 60 ? 'ok' : 'bad'} />
                  </div>
                ))}
              </div>
            </Card>
            <Card className="p-5">
              <h3 className="text-[15px] font-semibold">整体答案分布</h3>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="tabular text-[28.5px] leading-none font-semibold text-ok">{T.judge.yes}</span>
                <span className="text-[13px] text-ink3">判 √</span>
                <span className="ml-3 tabular text-[28.5px] leading-none font-semibold text-bad">{T.judge.no}</span>
                <span className="text-[13px] text-ink3">判 ×</span>
              </div>
              <p className="mt-2.5 text-[13px] leading-relaxed text-ink3">
                没把握时优先判 √：{T.judge.yes} / {T.judge.total}，约 {Math.round((T.judge.yes / T.judge.total) * 100)}%。
              </p>
            </Card>
          </div>
        </div>

        {/* 单选 / 多选 */}
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="text-[15px] font-semibold">单选题：题干特征与选项长度</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-panel2 py-2.5">
                <div className="tabular text-[21px] font-semibold text-ink">{T.single.negCount}</div>
                <div className="mt-0.5 text-[12px] text-ink3">道否定题（{T.single.negRate}%）</div>
              </div>
              <div className="rounded-lg bg-panel2 py-2.5">
                <div className="tabular text-[21px] font-semibold text-ink">{T.single.avgCorrectLen}</div>
                <div className="mt-0.5 text-[12px] text-ink3">正确答案平均字数</div>
              </div>
              <div className="rounded-lg bg-panel2 py-2.5">
                <div className="tabular text-[21px] font-semibold text-ink">{T.single.avgDistractorLen}</div>
                <div className="mt-0.5 text-[12px] text-ink3">干扰项平均字数</div>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-accent/30 bg-accentsoft px-3.5 py-3 text-[14px] leading-relaxed text-ink2">
              <span className="font-semibold text-accent">否定题要留意：</span>
              「不属于 / 不正确 / 错误的是 / 不包括 / 除外」这类题共 {T.single.negCount} 道，
              读题先把否定词圈出来，别答成「对的那个」。
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink3">
              「选最长」在这套题里不灵：唯一最长的选项只有 {T.single.longestRate}% 是正确答案；正确项和干扰项字数几乎一样。
              全库也没有一道「以上都是」式送分选项。
            </p>
          </Card>

          <Card className="p-5">
            <h3 className="text-[15px] font-semibold">多选题：正确项数</h3>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-panel2 py-2.5">
                <div className="tabular text-[21px] font-semibold text-ink">{T.multi.avgLen}</div>
                <div className="mt-0.5 text-[12px] text-ink3">平均正解项数</div>
              </div>
              <div className="rounded-lg bg-panel2 py-2.5">
                <div className="tabular text-[21px] font-semibold text-ink">{T.multi.all5Rate}%</div>
                <div className="mt-0.5 text-[12px] text-ink3">全选 ABCDE</div>
              </div>
              <div className="rounded-lg bg-panel2 py-2.5">
                <div className="tabular text-[21px] font-semibold text-ink">
                  {Math.round((T.multi.twoCount / T.multi.total) * 100)}%
                </div>
                <div className="mt-0.5 text-[12px] text-ink3">只对 2 项</div>
              </div>
            </div>
            <div className="mt-4 space-y-2.5">
              {T.multi.lenDist.map(d => (
                <div key={d.len}>
                  <div className="mb-1 flex items-baseline justify-between text-[13px]">
                    <span className="text-ink2">正解 {d.len} 项</span>
                    <span className="tabular text-ink3">
                      {d.n} 道 · {Math.round((d.n / T.multi.total) * 100)}%
                    </span>
                  </div>
                  <Bar value={d.n} max={T.multi.total} tone={d.len >= 4 ? 'ok' : d.len === 3 ? 'brand' : 'accent'} />
                </div>
              ))}
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink3">
              题干是「包括哪些 / 应遵循哪些」这种正面清单时，全选率升到 {T.multi.inclAll5Rate}%。
            </p>
          </Card>
        </div>

        {/* 题型套路 */}
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {(
            [
              ['judge', '判断题套路', 'accent'],
              ['single', '单选题套路', 'brand'],
              ['multi', '多选题套路', 'ok'],
            ] as const
          ).map(([k, title]) => (
            <Card key={k} className="p-5">
              <h3 className="text-[15px] font-semibold">{title}</h3>
              <ul className="mt-3 space-y-3">
                {T.rules[k].map(r => (
                  <li key={r.title} className="text-[14px] leading-relaxed">
                    <div className="font-medium text-ink">{r.title}</div>
                    <p className="mt-0.5 text-[13px] text-ink3">{r.body}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        {/* 逐题存疑清单 */}
        <Card className="mt-3 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-panel2 px-4 py-3">
            <h3 className="text-[15px] font-semibold">逐题存疑清单</h3>
            <span className="text-[12.5px] text-ink3">按我自己的理解核对，供参考，不是官方勘误</span>
            <div className="ml-auto flex gap-1">
              {(['全部', '单选', '多选', '判断'] as const).map(k => (
                <button
                  key={k}
                  onClick={() => setTrapKind(k)}
                  className={cn(
                    'press rounded-md border px-2.5 py-1 text-[12.5px] transition',
                    trapKind === k
                      ? 'border-ink/30 bg-panel font-medium text-ink'
                      : 'border-line text-ink3 hover:text-ink2',
                  )}
                >
                  {k}
                  <span className="tabular ml-1 text-ink3">
                    {k === '全部' ? T.traps.length : T.traps.filter(t => t.kind === k).length}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-line/60">
            {traps.map(t => (
              <div key={t.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[12.5px] font-semibold text-accent">{t.id}</span>
                  <Badge tone="neutral">{t.kind}</Badge>
                  <Badge tone={sevTone(t.severity)}>{t.severity}</Badge>
                  <Badge tone="neutral">{t.type}</Badge>
                </div>
                <div className="mt-1.5 text-[14.5px] font-medium text-ink">{t.title}</div>
                <p className="mt-1 text-[13px] leading-relaxed text-ink3">{t.body}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* 考场技巧 */}
        <Card className="mt-3 p-5">
          <h3 className="text-[15px] font-semibold">考场技巧</h3>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2">
            {T.tactics.map((t, i) => (
              <li key={t.title} className="flex gap-2.5 text-[14px] leading-relaxed">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-panel2 text-[12px] font-semibold text-ink3">
                  {i + 1}
                </span>
                <span>
                  <span className="font-medium text-ink">{t.title}</span>
                  <span className="mt-0.5 block text-[13px] text-ink3">{t.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      {/* 高频易错 */}
      <section>
        <SectionTitle
          eyebrow="最容易丢分的地方"
          title="高频易错点"
          desc="实操的扣分点极其细碎，一道题拆成 8–18 个评分项，最小 1 分。下面这些是最常出错的。"
          right={
            <div className="flex gap-1">
              {(['all', '致命', '高', '中'] as const).map(l => (
                <button
                  key={l}
                  onClick={() => setLevel(l)}
                  className={cn(
                    'min-h-[34px] rounded-md border px-2.5 py-1.5 text-[12.5px] transition sm:min-h-0 sm:py-1',
                    level === l ? 'border-ink/30 bg-panel2 font-medium text-ink' : 'border-line text-ink3 hover:text-ink2',
                  )}
                >
                  {l === 'all' ? '全部' : l}
                </button>
              ))}
            </div>
          }
        />
        <div className="stagger grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {pitfalls.map(p => (
            <Card key={p.title} className="lift min-w-0 p-4">
              <div className="flex items-start gap-2">
                <span
                  className={cn(
                    'mt-[3px] shrink-0 rounded px-1.5 py-[1px] text-[11.5px] font-semibold',
                    p.level === '致命'
                      ? 'bg-badsoft text-bad'
                      : p.level === '高'
                        ? 'bg-accentsoft text-accent'
                        : 'bg-panel2 text-ink2',
                  )}
                >
                  {p.level}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15.5px] leading-snug font-semibold text-ink">{p.title}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-[1.8] text-ink2">{p.body}</p>
                  {p.code && (
                    <div className="group relative mt-1.5">
                      <pre className="overflow-x-auto rounded-md border border-line bg-codebg px-3 py-2 text-[13px] leading-[1.65]">
                        <code>{p.code}</code>
                      </pre>
                      <div className="absolute top-1 right-1 opacity-0 transition group-hover:opacity-100">
                        <CopyButton text={p.code} label="" small />
                      </div>
                    </div>
                  )}
                  <div className="mt-1.5">
                    <Badge tone="neutral">{p.tag}</Badge>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 应试统计 */}
      <section>
        <SectionTitle
          eyebrow="数据"
          title="本地 900 道题库的答案分布"
          desc="这不是考场统计，是这套复习题的分布。真实考试会把选项顺序打乱，所以只统计答案本身（√/×、正确项数），不统计选项落在哪个位置。"
        />
        <div className="stagger grid gap-3 lg:grid-cols-3">
          <Card className="lift p-5">
            <h3 className="text-[15px] font-semibold">判断题 {judgeTotal} 道</h3>
            <div className="mt-3.5 space-y-2.5">
              {(['√', '×'] as const).map(k => {
                const v = st.judgeAnswer[k] ?? 0
                return (
                  <div key={k}>
                    <div className="mb-1.5 flex justify-between text-[14px]">
                      <span className="font-mono text-ink2">{k}</span>
                      <span className="tabular text-ink3">
                        {v} · {pct(v, judgeTotal)}%
                      </span>
                    </div>
                    <Bar value={v} max={judgeTotal} tone={k === '√' ? 'ok' : 'bad'} />
                  </div>
                )
              })}
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-ink3">
              含「只有/一定/所有/唯一」等绝对化措辞的判断共 {st.judgeAbsolute.total} 道，
              其中答案为 × 的 {st.judgeAbsolute.wrong} 道（{st.judgeAbsolute.rate}%）——所以别把「绝对化就是错」当铁律。
            </p>
          </Card>

          <Card className="lift p-5">
            <h3 className="text-[15px] font-semibold">多选题 {multiTotal} 道</h3>
            <div className="mt-3.5 space-y-2.5">
              {['2', '3', '4', '5'].map(k => {
                const v = st.multiAnswerLen[k] ?? 0
                return (
                  <div key={k}>
                    <div className="mb-1.5 flex justify-between text-[14px]">
                      <span className="text-ink2">正解 {k} 项</span>
                      <span className="tabular text-ink3">
                        {v} · {pct(v, multiTotal)}%
                      </span>
                    </div>
                    <Bar value={v} max={multiTotal} tone="accent" />
                  </div>
                )
              })}
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-ink3">
              近 6 成题目正解是 3–4 项；只选 2 项的不到 1/10。拿不准时凑到 3 项以上更划算（错选仍不得分）。
            </p>
          </Card>

          <Card className="lift p-5">
            <h3 className="text-[15px] font-semibold">单选题 {singleTotal} 道</h3>
            <div className="mt-3.5 space-y-2.5">
              <div className="flex items-baseline justify-between text-[14px]">
                <span className="text-ink2">题干带否定词</span>
                <span className="tabular text-ink3">
                  {T.single.negCount} 道 · {T.single.negRate}%
                </span>
              </div>
              <Bar value={T.single.negCount} max={T.single.total} tone="accent" />
              <div className="flex items-baseline justify-between border-t border-line/60 pt-2.5 text-[14px]">
                <span className="text-ink2">正确答案平均字数</span>
                <span className="tabular text-ink3">{T.single.avgCorrectLen} 字</span>
              </div>
              <div className="flex items-baseline justify-between text-[14px]">
                <span className="text-ink2">干扰项平均字数</span>
                <span className="tabular text-ink3">{T.single.avgDistractorLen} 字</span>
              </div>
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-ink3">
              选项长度几乎不透露答案；选项顺序在真实考试会被打乱，A/B/C/D 分布没有参考价值。
            </p>
          </Card>
        </div>
      </section>

      {/* 代码速记 */}
      <section>
        <SectionTitle
          eyebrow="代码"
          title="实操代码速记表"
          desc="按四个代码类单元分组：技术点 → 关键代码 → 记忆口诀。点代码块右上角可以直接复制。"
          right={
            <input
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="搜索：groupby / 缺失值 / dropna…"
              className="focus-ring w-[260px] rounded-lg border border-line bg-panel px-3 py-2 text-[14.5px] text-ink transition placeholder:text-ink3"
            />
          }
        />
        <div className="space-y-4">
          {rows.length === 0 && <Empty>没找到匹配的条目。</Empty>}
          {rows.map(g => (
            <Card key={g.name} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line bg-panel2 px-4 py-3">
                <h3 className="text-[15px] font-semibold">{g.name}</h3>
                <span className="tabular text-[12.5px] text-ink3">{g.rows.length} 条</span>
              </div>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[720px] text-[14px]">
                  <thead>
                    <tr className="border-b border-line/70 text-left text-[12px] tracking-wide text-ink3">
                      <th className="w-[110px] px-3 py-2 font-medium">技术点</th>
                      <th className="px-2 py-2 font-medium">关键代码</th>
                      <th className="w-[250px] px-2 py-2 font-medium">含义</th>
                      <th className="w-[170px] px-2 py-2 font-medium">记忆口诀</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((r, i) => (
                      <tr key={i} className="border-b border-line/50 transition-colors last:border-0 hover:bg-panel2/70">
                        <td className="px-3 py-2.5 align-top font-medium text-ink">{r.point}</td>
                        <td className="px-2 py-2.5 align-top">
                          <div className="group flex items-start gap-1">
                            <code className="rounded bg-codebg px-1.5 py-0.5 font-mono text-[13px] break-all text-ink">
                              {r.code}
                            </code>
                            <span className="opacity-0 transition group-hover:opacity-100">
                              <CopyButton text={r.code} label="" small />
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 align-top leading-relaxed text-ink2">{r.meaning}</td>
                        <td className="px-2 py-2.5 align-top text-[13px] text-ink3">{r.mnemonic}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 移动端：一行一条的卡片式速记 */}
              <div className="divide-y divide-line/60 sm:hidden">
                {g.rows.map((r, i) => (
                  <div key={i} className="px-3 py-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[14.5px] font-medium text-ink">{r.point}</span>
                      <span className="ml-auto shrink-0 text-right text-[12px] text-ink3">{r.mnemonic}</span>
                    </div>
                    <div className="mt-1.5 flex items-start gap-1.5">
                      <code className="min-w-0 flex-1 rounded bg-codebg px-1.5 py-1 font-mono text-[12.5px] leading-[1.6] break-all text-ink">
                        {r.code}
                      </code>
                      <CopyButton text={r.code} label="" small />
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink3">{r.meaning}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 交付清单 */}
      <section>
        <SectionTitle eyebrow="考场" title="实操交付清单" desc="做完题别急着交，按这个顺序对一遍。" />
        <Card className="p-5">
          <ol className="stagger grid gap-3 sm:grid-cols-2">
            {[
              '在桌面建考生文件夹：准考证号 + 身份证后六位',
              '每个 notebook 只在横线上填空，不改动其他代码',
              '跑通每个 cell，确认没有红色报错',
              '截图只截输出结果部分，用 Windows 附件 → 截图工具',
              '截图存成 jpg，文件名严格按题干（如 1.1.1-1.jpg）',
              'notebook 导出 HTML：File → Download as → HTML(.html)',
              '按「答案上传」表逐个上传，确认每一项都有文件',
              '文字题（3.1.x / 4.x）按评分细则的分点写，宁可多写一条',
            ].map((t, i) => (
              <li key={i} className="flex gap-2.5 text-[14.5px] leading-relaxed text-ink2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-panel2 text-[12px] font-semibold text-ink3">
                  {i + 1}
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </Card>
      </section>
    </div>
  )
}
