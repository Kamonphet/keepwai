import { useRef } from 'react'
import { ImageOff, ImagePlus } from 'lucide-react'
import type { Board } from '../types'
import { useKeepwai } from '../store/KeepwaiProvider'
import type { MenuAction } from './Menu'

/** A hidden file input plus the menu entries that change a board's cover. */
export function useCoverPicker(board: Board) {
  const { setBoardCover, notify } = useKeepwai()
  const ref = useRef<HTMLInputElement>(null)

  const input = (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      hidden
      onChange={async (e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        try {
          await setBoardCover(board.id, file)
        } catch {
          notify({ message: 'ใช้รูปนี้ไม่ได้' })
        }
      }}
    />
  )

  const pick = () => ref.current?.click()

  const actions: MenuAction[] = [
    { label: board.cover ? 'เปลี่ยนรูปปก' : 'ใส่รูปปก', icon: ImagePlus, onSelect: pick },
    ...(board.cover ? [{ label: 'เอารูปปกออก', icon: ImageOff, onSelect: () => void setBoardCover(board.id, null) }] : []),
  ]

  return { input, pick, actions }
}
