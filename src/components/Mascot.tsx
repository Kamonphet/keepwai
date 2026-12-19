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
