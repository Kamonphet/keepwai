import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './client'
import { SupabaseRepository, type SyncState } from '../storage/supabase'
import { KeepwaiProvider } from '../store/KeepwaiProvider'
import { disablePush } from '../lib/push'
import { confirmDialog } from '../lib/confirm'
import { Mascot } from '../components/Mascot'

const OWNER = 'owner'

export interface Account {
  /** False when the app was built without Supabase settings. */
  enabled: boolean
  user: User | null
  status: SyncState
  pending: number
  /** Sends a sign-in email. Returns an error message, or null. */
  sendLink: (email: string) => Promise<string | null>
  /** Signs in with the 6-digit code from that email. Returns an error message, or null. */
  verifyCode: (email: string, code: string) => Promise<string | null>
  signOut: () => Promise<void>
  /** Set when the app was opened from a sign-in link that no longer works. */
  linkError: string | null
  /** Web Push needs the signed-in user's id to store a subscription. */
  repository: SupabaseRepository | null
}

const Ctx = createContext<Account | null>(null)

export function useAccount() {
  const a = useContext(Ctx)
  if (!a) throw new Error('useAccount outside AccountRoot')
  return a
}

/**
 * Decides what this device shows on its first sign-in to an account:
 * an empty account takes this device's data; an account with data replaces
 * this device's copy, after the user agrees. Returns false to stay local.
 */
const preparing = new Map<string, Promise<boolean>>()

/** One run per user at a time, so the question is never asked twice. */
function prepare(repo: SupabaseRepository, user: User): Promise<boolean> {
  let run = preparing.get(user.id)
  if (!run) {
    run = prepareOnce(repo, user).finally(() => preparing.delete(user.id))
    preparing.set(user.id, run)
  }
  return run
}

async function prepareOnce(repo: SupabaseRepository, user: User): Promise<boolean> {
  const owner = await repo.local.getMeta<string | null>(OWNER)
  if (owner === user.id) return true
  const local = await repo.local.readSnapshot()
  const empty = await repo.remoteIsEmpty()
  if (empty) {
    await repo.clearOutbox()
    if (local.boards.length) await repo.adoptLocal()
  } else {
    if (local.items.length) {
      const ok = await confirmDialog({
        title: 'บัญชีนี้มีข้อมูลอยู่แล้ว',
        body: `${local.items.length} รายการในเครื่องนี้จะถูกแทนที่ด้วยข้อมูลในบัญชี\nกดยกเลิกเพื่อออกจากระบบและเก็บข้อมูลในเครื่องไว้`,
        confirmLabel: 'ใช้ข้อมูลในบัญชี',
        danger: true,
      })
      if (!ok) return false
    }
    await repo.clearOutbox()
  }
  await repo.local.setMeta(OWNER, user.id)
  return true
}

/**
 * A sign-in link that was used already or has expired comes back with
 * ?error=…&error_description=… (and the same in the hash). Read it once, then
 * drop it from the address so the app's own #/ routes keep working.
 */
const linkError = (() => {
  const q = new URLSearchParams(location.search)
  const h = new URLSearchParams(location.hash.replace(/^#/, ''))
  const code = q.get('error_code') ?? h.get('error_code')
  if (!code && !q.get('error') && !h.get('error')) return null
  history.replaceState(null, '', location.pathname)
  return code === 'otp_expired' ? 'ลิงก์หมดอายุหรือถูกใช้ไปแล้ว ส่งใหม่แล้วใช้ลิงก์ในอีเมลล่าสุด' : 'ลิงก์เข้าสู่ระบบใช้ไม่ได้ ลองส่งใหม่'
})()

const userMessage = (msg: string) =>
  /rate|seconds/i.test(msg) ? 'ส่งถี่เกินไป รอสักครู่แล้วลองใหม่' : /invalid|expired/i.test(msg) ? 'รหัสไม่ถูกต้องหรือหมดอายุ' : 'ทำรายการไม่สำเร็จ'

export function AccountRoot({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checked, setChecked] = useState(!supabase)
  const [repo, setRepo] = useState<SupabaseRepository | null>(null)
  const [status, setStatus] = useState<SyncState>('synced')
  const [pending, setPending] = useState(0)
  /** Signed in, but the account could not be reached: the app runs on this device's data meanwhile. */
  const [unreachable, setUnreachable] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setChecked(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser((cur) => (cur?.id === session?.user.id ? cur : (session?.user ?? null)))
      // The sign-in link returns with ?code=…; once used it only clutters the address.
      if (session && location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Switch storage when the signed-in user changes.
  useEffect(() => {
    if (!supabase || !checked) return
    if (!user) {
      setRepo(null)
      setUnreachable(false)
      return
    }
    const next = new SupabaseRepository(supabase, user.id)
    let alive = true
    prepare(next, user)
      .then(async (ok) => {
        if (!alive) return
        if (!ok) {
          await supabase!.auth.signOut()
          return
        }
        next.onStatus((s, n) => {
          setStatus(s)
          setPending(n)
        })
        setUnreachable(false)
        setRepo(next)
      })
      .catch(() => {
        // Could not reach the account: keep working on this device's data, and try again once online.
        if (!alive) return
        setRepo(null)
        setUnreachable(true)
        setStatus('offline')
      })
    return () => {
      alive = false
      next.dispose()
    }
  }, [user, checked, attempt])

  useEffect(() => {
    if (!unreachable) return
    const retry = () => setAttempt((n) => n + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [unreachable])

  const sendLink = useCallback(async (email: string) => {
    if (!supabase) return 'ทำรายการไม่สำเร็จ'
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/`, shouldCreateUser: true },
    })
    return error ? userMessage(error.message) : null
  }, [])

  const verifyCode = useCallback(async (email: string, code: string) => {
    if (!supabase) return 'ทำรายการไม่สำเร็จ'
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
    return error ? userMessage(error.message) : null
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    if (repo) {
      await repo.flush().catch(() => {})
      const left = await repo.pendingCount()
      if (
        left &&
        !(await confirmDialog({
          title: `ยังมี ${left} รายการที่ยังไม่ได้ซิงก์`,
          body: 'รายการเหล่านี้จะอยู่แค่ในเครื่องนี้',
          confirmLabel: 'ออกจากระบบ',
          danger: true,
        }))
      )
        return
      // This device should stop getting this account's morning reminders.
      await disablePush(supabase, repo.userId).catch(() => {})
      // This device's copy stays usable offline but is no longer tied to the account.
      await repo.local.setMeta(OWNER, null)
      await repo.clearOutbox()
    }
    await supabase.auth.signOut()
  }, [repo])

  const account = useMemo<Account>(
    () => ({ enabled: !!supabase, user: repo || unreachable ? user : null, status, pending, sendLink, verifyCode, signOut, linkError, repository: repo }),
    [user, repo, unreachable, status, pending, sendLink, verifyCode, signOut],
  )

  // Wait for the saved session so the app does not open on local data and then switch.
  if (!checked || (user && !repo && !unreachable && supabase)) return <AccountPending user={user} checked={checked} />

  return (
    <Ctx.Provider value={account}>
      <KeepwaiProvider key={repo ? repo.userId : 'local'} repository={repo ?? undefined} refreshOnFocus={!!repo}>
        {children}
      </KeepwaiProvider>
    </Ctx.Provider>
  )
}

/** Blank while the session is read; after a few seconds without the server, carries on locally. */
function AccountPending({ user, checked }: { user: User | null; checked: boolean }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(id)
  }, [])
  if (checked && user && slow)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-2 text-[14px] text-mute" role="status">
        <Mascot pose="loading" size={140} className="animate-bob" />
        กำลังเชื่อมต่อบัญชี…
      </div>
    )
  return null
}
