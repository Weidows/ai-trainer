import { useEffect, useMemo, useState } from 'react'
import type { Question } from '../types'
import { Badge, Card, CopyButton } from './ui'
import { cn, isRight, questionToText } from '../lib/utils'

type Props = {
  q: Question
  picked?: string
  revealed?: boolean
  onAnswer: (picked: string) => void
  onNext?: () => void
  onPrev?: () => void
  nextLabel?: string
  compact?: boolean
  label?: string
  /** 让卡片撑满父容器高度（刷题页用，避免大片空白） */
  className?: string
}

export default function QuestionCard({
  q,
  picked,
  revealed,
  onAnswer,
  onNext,
  onPrev,
  nextLabel = '下一题',
  compact,
  label,
  className,
}: Props) {
  const [sel, setSel] = useState<string[]>(picked ? picked.split('') : [])
  const answered = revealed ?? (picked !== undefined && picked !== '')

  useEffect(() => {
    setSel(picked ? picked.split('') : [])
  }, [q.id, picked])

  const isMulti = q.kind === 'multi'
  const correct = answered && picked ? isRight(q, picked) : false
  // 判断题没有选项数组，用 1 / 2 映射到 √ / ×
  const keys = useMemo(
    () => (q.kind === 'judge' ? ['√', '×'] : q.options.map(o => o.k)),
    [q.kind, q.options],
  )

  const choose = (k: string) => {
    if (answered) return
    if (isMulti) {
      const next = sel.includes(k) ? sel.filter(x => x !== k) : [...sel, k].sort()
      setSel(next)
    } else {
      setSel([k])
      onAnswer(k)
    }
  }

  const submitMulti = () => {
    if (!sel.length) return
    onAnswer(sel.sort().join(''))
  }

  // 键盘：← / → 翻题，1-5 选选项，回车提交多选或进下一题
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === 'ArrowRight') {
        if (onNext) {
          e.preventDefault()
          onNext()
        }
        return
      }
      if (e.key === 'ArrowLeft') {
        if (onPrev) {
          e.preventDefault()
          onPrev()
        }
        return
      }

      const n = Number(e.key)
      if (Number.isInteger(n) && n >= 1 && n <= keys.length) {
        e.preventDefault()
        choose(keys[n - 1])
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (answered) onNext?.()
        else if (isMulti) submitMulti()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <Card className={cn('flex flex-col overflow-hidden', compact && 'rounded-lg', className)} data-qid={q.id}>
      <div className="border-b border-line bg-panel2">
        <div className="mx-auto flex w-full max-w-[1080px] flex-wrap items-center gap-2 px-5 py-3">
          <Badge tone={q.kind === 'judge' ? 'accent' : q.kind === 'single' ? 'brand' : 'ok'}>{q.kindName}</Badge>
          <span className="tabular text-[12.5px] text-ink3">{label ?? `第 ${q.no} 题`}</span>
          <span className="text-[12.5px] text-ink3">·</span>
          <span className="text-[12.5px] text-ink2">{q.chapterName}</span>
          <div className="ml-auto flex items-center gap-1.5">
            <CopyButton text={() => questionToText(q)} label="复制题目" small />
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col justify-center px-5 py-6 sm:px-8 sm:py-8 lg:px-12">
        {/* key 换成题号，翻题时整块重新淡入 */}
        <div key={q.id} className="q-swap">
          <p className="text-[22px] leading-[1.7] font-medium text-ink sm:text-[26px] sm:leading-[1.65] lg:text-[30px] lg:leading-[1.6]">
            {q.stem}
          </p>

          {q.options.length > 0 && (
            <div className="mt-6 space-y-3 lg:mt-8">
              {q.options.map((o, i) => {
                const chosen = sel.includes(o.k)
                const isAns = q.answer.includes(o.k)
                const showRight = answered && isAns
                const showWrong = answered && chosen && !isAns
                return (
                  <button
                    key={o.k}
                    onClick={() => choose(o.k)}
                    disabled={answered}
                    style={{ animationDelay: `${i * 40}ms` }}
                    className={cn(
                      'focus-ring press anim-slide flex w-full items-start gap-3.5 rounded-xl border px-4 py-3.5 text-left sm:px-5 sm:py-[18px]',
                      !answered && 'border-line bg-panel hover:border-line2 hover:bg-panel2',
                      !answered && chosen && 'border-ink/40 bg-panel2',
                      showRight && 'border-ok/45 bg-oksoft',
                      showWrong && 'border-bad/45 bg-badsoft',
                      answered && !showRight && !showWrong && 'border-line/70 bg-panel opacity-70',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-[2px] grid h-[26px] w-[26px] shrink-0 place-items-center rounded-md border text-[13px] font-semibold transition-colors',
                        showRight && 'border-ok/50 bg-ok text-white',
                        showWrong && 'border-bad/50 bg-bad text-white',
                        !showRight && !showWrong && chosen && 'border-ink/40 bg-ink text-paper',
                        !showRight && !showWrong && !chosen && 'border-line2 text-ink3',
                      )}
                    >
                      {o.k}
                    </span>
                    <span className="text-[16px] leading-[1.7] text-ink sm:text-[17px] lg:text-[18px]">{o.t}</span>
                  </button>
                )
              })}
            </div>
          )}

          {q.kind === 'judge' && (
            <div className="mt-5 flex gap-3 lg:mt-7">
              {['√', '×'].map((k, i) => {
                const chosen = picked === k
                const isAns = q.answer === k
                return (
                  <button
                    key={k}
                    onClick={() => choose(k)}
                    disabled={answered}
                    style={{ animationDelay: `${i * 50}ms` }}
                    className={cn(
                      'focus-ring press anim-slide h-16 w-[128px] rounded-xl border text-[24px] font-semibold transition hover:scale-[1.02] lg:h-[84px] lg:w-[168px] lg:text-[30px]',
                      !answered && 'border-line bg-panel hover:border-line2 hover:bg-panel2',
                      answered && isAns && 'border-ok/45 bg-oksoft text-ok',
                      answered && chosen && !isAns && 'border-bad/45 bg-badsoft text-bad',
                      answered && !isAns && !chosen && 'border-line/70 opacity-60',
                    )}
                  >
                    {k}
                  </button>
                )
              })}
            </div>
          )}

          {isMulti && !answered && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                onClick={submitMulti}
                disabled={!sel.length}
                className="focus-ring press rounded-lg bg-ink px-5 py-2 text-[13.5px] font-medium text-paper disabled:opacity-40"
              >
                提交（已选 {sel.length} 项）
              </button>
              <span className="text-[12px] text-ink3">多选题错选、漏选都不得分</span>
            </div>
          )}
        </div>

        {answered && (
          <div
            key={`ans-${q.id}-${picked}`}
            className={cn('mt-5 border-t border-line pt-4', correct ? 'anim-pop' : 'anim-shake')}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-md px-2.5 py-1 text-[12.5px] font-semibold',
                  correct ? 'bg-oksoft text-ok' : 'bg-badsoft text-bad',
                )}
              >
                {correct ? '答对了' : '答错了'}
              </span>
              <span className="text-[13.5px] text-ink2">
                正确答案 <span className="font-mono font-semibold text-ink">{q.answer}</span>
                {picked && !correct && (
                  <>
                    <span className="mx-1.5 text-ink3">·</span>
                    你选了 <span className="font-mono text-bad">{picked}</span>
                  </>
                )}
              </span>
              <div className="ml-auto flex gap-1.5">
                <CopyButton text={() => questionToText(q, true)} label="复制含答案" small />
                {onNext && (
                  <button
                    onClick={onNext}
                    className="focus-ring press rounded-lg border border-line bg-panel px-3 py-1.5 text-[12.5px] font-medium text-ink2 hover:border-line2 hover:text-ink"
                  >
                    {nextLabel} ↵
                  </button>
                )}
              </div>
            </div>
            {q.explain && (
              <div className="mt-3 rounded-xl border border-line bg-panel2 px-4 py-3">
                <div className="mb-1.5 text-[11.5px] font-semibold tracking-wider text-ink3">解析</div>
                <p className="text-[14.5px] leading-[1.85] text-ink2">{q.explain}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
