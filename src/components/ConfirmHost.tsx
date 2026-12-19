import { useEffect, useRef } from 'react'
import { Mascot } from './Mascot'
import { answerConfirm, usePendingConfirm } from '../lib/confirm'

export function ConfirmHost() {
  const ask = usePendingConfirm()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (ask && !d.open) d.showModal()
    if (!ask && d.open) d.close()
  }, [ask])

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        answerConfirm(false)
      }}
      onClick={(e) => e.target === ref.current && answerConfirm(false)}
      aria-labelledby="confirm-title"
      className="sheet m-auto w-[min(420px,calc(100vw-32px))] rounded-[20px] bg-transparent p-0 backdrop:bg-night/40 backdrop:backdrop-blur-[3px]"
    >
      {ask && (
        <div className="glass rounded-[20px] p-6 shadow-float">
          <div className={`-mx-2 -mt-2 flex justify-center rounded-[14px] py-2 ${ask.danger ? 'bg-rose-500/10' : 'bg-accent/10'}`}>
            <Mascot pose={ask.danger ? 'offline' : 'hello'} size={112} className="animate-bob" />
          </div>
          <h2 id="confirm-title" className="mt-4 text-[17px] font-semibold text-ink">
            {ask.title}
          </h2>
          {ask.body && <p className="mt-1.5 whitespace-pre-line text-[14px] leading-relaxed text-ink-2">{ask.body}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <button
              onClick={() => answerConfirm(false)}
              className="rounded-[10px] px-4 py-2 text-[13.5px] font-semibold text-ink-2 ring-1 ring-line transition hover:bg-surface active:scale-[0.97]"
            >
              {ask.cancelLabel ?? 'ยกเลิก'}
            </button>
            <button
              autoFocus
              onClick={() => answerConfirm(true)}
              className={`rounded-[10px] px-4 py-2 text-[13.5px] font-semibold transition active:scale-[0.97] ${
                ask.danger ? 'bg-rose-600 text-white hover:bg-rose-700' : 'bg-accent text-on-accent hover:bg-accent-hover'
              }`}
            >
              {ask.confirmLabel ?? 'ตกลง'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}
