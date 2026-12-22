export type ItemKind = 'image' | 'video' | 'file' | 'link' | 'note' | 'task'

export type BoardStatus = 'active' | 'archived' | 'trashed'

export interface Board {
  id: string
  title: string
  description?: string
  /** Hue (0–360) used when the board has no images yet. */
  hue: number
  /** Cover picture the user chose, a stored blob ref. */
  cover?: string
  status: BoardStatus
  createdAt: number
  updatedAt: number
  /** Position when the user sorts boards by hand; lower comes first. */
  order?: number
  /** Built-in boards the user cannot delete; 'inbox' collects unsorted saves. */
  system?: 'inbox'
}

export interface LinkPreview {
  description?: string
  site?: string
  /** https only. */
  image?: string
}

/** A picture, video or file kept alongside a card's main one. */
export interface Attachment {
  id: string
  kind: 'image' | 'video' | 'file'
  name: string
  size?: number
  mime?: string
  /** The picture itself, or a video's poster: a stored ref or a web URL. */
  src?: string
  /** `idb:<id>` pointing at a video's or file's bytes. */
  data?: string
}

export interface Item {
  id: string
  boardId: string
  kind: ItemKind
  title: string
  /** Original URL for links and online videos. */
  url?: string
  /**
   * Image source: a public path, a web URL, or `idb:<id>` for bytes kept in
   * the local blob store. Also used as a video poster.
   */
  src?: string
  /** Free text: a note's content, or any card's details. */
  body?: string
  /** Links after the first one (which is `url`). */
  links?: string[]
  /** Pictures, videos and files after the main one (which uses `src`/`fileData`). */
  attachments?: Attachment[]
  fileName?: string
  fileSize?: number
  mime?: string
  /** `idb:<id>` pointing at the original file or video bytes. */
  fileData?: string
  done?: boolean
  /** Due date for tasks, as YYYY-MM-DD in local time. */
  due?: string
  /** Position inside the board's checklist; lower comes first. */
  order?: number
  /** Pinned items sit at the top of their board. */
  pinned?: boolean
  /** Text read from an image by OCR, used by search. */
  ocrText?: string
  /** When OCR last ran on this item, so it is not read twice. */
  ocrAt?: number
  /** Title, description and cover image read from a link's page. */
  preview?: LinkPreview
  /** When the preview was last fetched, so a link is fetched once. */
  previewAt?: number
  createdAt: number
}

export interface Snapshot {
  version: 1
  boards: Board[]
  items: Item[]
}

export type View =
  | { name: 'home' }
  | { name: 'boards' }
  | { name: 'archive' }
  | { name: 'trash' }
  | { name: 'filter'; kind: ItemKind | 'all' }
  | { name: 'board'; boardId: string }
  | { name: 'inbox' }
  | { name: 'tag'; tag: string }
  /** Opened by the service worker after another app shared something. */
  | { name: 'share' }
  /** How-to guide. */
  | { name: 'docs' }
