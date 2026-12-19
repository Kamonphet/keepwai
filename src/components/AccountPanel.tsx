import { useState } from 'react'
import { NavMascot } from './Mascot'
import { CloudOff, LoaderCircle, LogOut, RefreshCw } from 'lucide-react'
import { useAccount } from '../sync/account'

const field =
  'h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink outline-none placeholder:text-mute focus:border-accent/40 focus:shadow-[0_0_0_3px_var(--day-ring)]'
const primary =
  'flex h-9 shrink-0 items-center justify-center rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-60'

function SignIn() {
  const { sendLink, verifyCode, linkError } = useAccount()
  const [open, setOpen] = useState(!!linkError)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(linkError)

  const run = async (fn: () => Promise<string | null>, after?: () => void) => {
    setBusy(true)
    setError(null)
    const err = await fn()
    setBusy(false)
    if (err) setError(err)
    else after?.()
  }

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="group flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] font-medium text-ink-2 transition hover:bg-surface/60"
      >
        <NavMascot name="sync" />
        <span className="flex-1 text-left">ซิงก์ข้ามเครื่อง</span>
      </button>
    )

  return (
    <div className="space-y-2 rounded-[12px] bg-surface/60 p-2.5 ring-1 ring-line">
      {sentTo ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(() => verifyCode(sentTo, code.trim()))
          }}
          className="space-y-2"
        >
          <p className="truncate px-0.5 text-[12.5px] text-mute">{sentTo}</p>
          <div className="flex gap-1.5">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="รหัสจากอีเมล"
              aria-label="รหัสจากอีเมล"
              className={`${field} tabular tracking-[0.2em]`}
              autoFocus
            />
            <button disabled={busy || code.length < 6} className={primary}>
              {busy ? <LoaderCircle className="size-4 animate-spin" /> : 'ยืนยัน'}
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const to = email.trim()
            run(() => sendLink(to), () => setSentTo(to))
          }}
          className="flex gap-1.5"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="อีเมล"
            aria-label="อีเมล"
            className={field}
            autoFocus
          />
          <button disabled={busy} className={primary}>
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : 'ส่ง'}
          </button>
        </form>
      )}
      {error && (
        <p className="px-0.5 text-[12px] text-rose-600" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

const STATUS = {
  synced: { label: 'ซิงก์แล้ว', dot: 'bg-emerald-500' },
  pending: { label: 'กำลังซิงก์', dot: 'bg-amber-400' },
  offline: { label: 'ออฟไลน์', dot: 'bg-mute' },
  error: { label: 'ซิงก์ไม่สำเร็จ', dot: 'bg-rose-500' },
} as const

export function AccountPanel() {
  const account = useAccount()
  if (!account.enabled) return null
  if (!account.user) return <SignIn />

  const s = STATUS[account.status]
  return (
    <div className="flex items-center gap-3 rounded-[10px] px-3 py-2">
      {account.status === 'offline' ? (
        <span className="flex size-7 shrink-0 items-center justify-center">
          <CloudOff className="size-[18px] text-mute" strokeWidth={1.8} />
        </span>
      ) : (
        <NavMascot name="sync" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ink-2" title={account.user.email}>
          {account.user.email}
        </p>
        <p className="flex items-center gap-1.5 text-[11.5px] text-mute">
          <span className={`size-1.5 rounded-full ${s.dot}`} />
          {s.label}
          {account.pending > 0 && <span className="tabular">{account.pending}</span>}
        </p>
      </div>
      {account.status === 'error' && account.repository && (
        <button
          onClick={() => account.repository?.flush().catch(() => {})}
          className="rounded-lg p-1.5 text-mute hover:bg-surface hover:text-ink"
          aria-label="ลองซิงก์อีกครั้ง"
        >
          <RefreshCw className="size-4" />
        </button>
      )}
      <button onClick={account.signOut} className="rounded-lg p-1.5 text-mute hover:bg-surface hover:text-ink" aria-label="ออกจากระบบ">
        <LogOut className="size-4" />
      </button>
    </div>
  )
}
