export type Pose = 'hello' | 'empty' | 'done' | 'offline' | 'loading' | 'face'

/** Nong Note, the Keepwai mascot. Images are transparent, so the day colour shows around them. */
export function Mascot({ pose, size = 120, className = '' }: { pose: Pose; size?: number; className?: string }) {
  return (
    <img
      src={`/mascot/${pose}.webp`}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`pointer-events-none select-none ${className}`}
    />
  )
}

/** Small mascot drawn for a sidebar menu entry. */
export function NavMascot({ name, active }: { name: 'home' | 'inbox' | 'boards' | 'archive' | 'trash' | 'docs' | 'sync'; active?: boolean }) {
  return (
    <img
      src={`/mascot/nav/${name}.webp`}
      alt=""
      width={28}
      height={28}
      className={`-my-1 size-7 shrink-0 transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110 ${active ? 'scale-110' : ''}`}
    />
  )
}
