import { useEffect, useState, type ReactNode } from 'react'
import { Mascot } from './Mascot'

interface Section {
  id: string
  title: string
  steps: ReactNode[]
  image?: string
  alt?: string
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded-md bg-surface px-1.5 py-0.5 text-[12px] font-medium text-ink-2 ring-1 ring-line">{children}</kbd>
)
const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>

const SECTIONS: Section[] = [
  {
    id: 'start',
    title: 'เริ่มบันทึก',
    steps: [
      <>
        ที่หน้าแรก วางลิงก์ ข้อความ หรือรูปลงในช่อง <B>เพิ่มการ์ด</B> หรือกดคลิปหนีบเพื่อแนบไฟล์
      </>,
      <>
        เลือกบอร์ดปลายทาง แล้วกด <B>บันทึก</B> ถ้าไม่เลือก ระบบเก็บไว้ใน <B>กล่องรับ</B>
      </>,
      'ลิงก์จะแสดงโดเมนทันที เมื่อเข้าสู่ระบบแล้วจะดึงชื่อ รูปปก และคำอธิบายของหน้านั้นมาให้',
    ],
    image: 'add-card',
    alt: 'ช่องเพิ่มการ์ดที่หน้าแรก',
  },
  {
    id: 'inbox',
    title: 'กล่องรับและการจัดเข้าบอร์ด',
    steps: [
      'ของที่ยังไม่รู้จะเก็บที่ไหนให้ลงกล่องรับก่อน',
      <>
        กด <B>เลือก</B> แล้วติ๊กหลายรายการ จากนั้นย้ายไปบอร์ดหรือลบพร้อมกันที่แถบด้านล่าง
      </>,
      'ลบผิดกดเลิกทำที่ข้อความด้านล่างได้ภายในไม่กี่วินาที',
    ],
    image: 'inbox-select',
    alt: 'เลือกหลายรายการในกล่องรับ',
  },
  {
    id: 'boards',
    title: 'บอร์ด',
    steps: [
      <>
        กด <B>บอร์ดใหม่</B> ตั้งชื่อและเลือกสี บอร์ดจะเรียงแบบอิฐ ลากที่จุดจับเพื่อสลับลำดับเมื่อเลือกเรียงแบบ <B>กำหนดเอง</B>
      </>,
      <>
        เมนู <B>⋯</B> เก็บบอร์ดเข้า <B>คลังเก็บ</B> หรือย้ายไป <B>ถังขยะ</B> ซึ่งกู้คืนได้จนกว่าจะล้าง
      </>,
    ],
    image: 'boards',
    alt: 'หน้ารวมบอร์ด',
  },
  {
    id: 'cards',
    title: 'ชนิดของการ์ด',
    steps: [
      <>
        <B>ลิงก์</B> <B>รูปภาพ</B> <B>วิดีโอ</B> <B>ไฟล์</B> <B>โน้ต</B> และ <B>งาน</B> กดการ์ดเพื่อเปิดดูเต็มจอ ใช้ลูกศรซ้ายขวาเลื่อนไปรายการถัดไป
      </>,
      <>
        งานมีช่องติ๊กและวันกำหนดส่ง ถ้าเลยกำหนดจะขึ้นสีแดง
      </>,
      'กรองตามชนิดได้จากเมนูตัวกรองด้านซ้าย',
    ],
    image: 'board-detail',
    alt: 'การ์ดหลายชนิดในบอร์ดเดียว',
  },
  {
    id: 'tags',
    title: 'แท็กและปักหมุด',
    steps: [
      <>
        พิมพ์ <B>#ชื่อแท็ก</B> ในโน้ตหรือชื่อการ์ด แท็กจะรวมอยู่ด้านซ้าย กดเพื่อดูทุกอย่างที่ติดแท็กนั้น
      </>,
      'ปุ่มหมุดบนการ์ดดันรายการขึ้นบนสุดของบอร์ด',
    ],
    image: 'tags',
    alt: 'รายการที่ติดแท็ก',
  },
  {
    id: 'search',
    title: 'ค้นหา',
    steps: [
      <>
        กด <Key>Ctrl</Key> <Key>K</Key> แล้วพิมพ์ ค้นได้ทั้งชื่อ ข้อความ ลิงก์ และแท็ก
      </>,
      'รูปที่มีตัวอักษร เช่น ใบเสร็จหรือภาพสไลด์ ระบบอ่านข้อความในรูปไว้ให้ ค้นคำในรูปแล้วเจอได้เลย',
      <>
        พิมพ์ <B>#</B> นำหน้าเพื่อค้นเฉพาะแท็ก
      </>,
    ],
    image: 'search',
    alt: 'ผลการค้นหา',
  },
  {
    id: 'remind',
    title: 'แจ้งเตือนงาน',
    steps: [
      <>
        เปิดสวิตช์ <B>เตือนกำหนดส่ง</B> ที่แถบด้านซ้าย แล้วอนุญาตการแจ้งเตือนของเบราว์เซอร์
      </>,
      'เมื่อเข้าสู่ระบบ ระบบจะส่งแจ้งเตือนตอนเช้า 08:00 แม้ปิดแอปอยู่',
      'บน iPhone ต้องเพิ่มแอปไปที่หน้าจอโฮมก่อน (iOS 16.4 ขึ้นไป)',
    ],
  },
  {
    id: 'sync',
    title: 'ซิงก์ข้ามเครื่อง',
    steps: [
      <>
        กด <B>ซิงก์ข้ามเครื่อง</B> ที่ด้านซ้ายล่าง ใส่อีเมล แล้วเปิดลิงก์ที่ส่งไปให้ในเบราว์เซอร์เดียวกัน
      </>,
      'ข้อมูลในเครื่องจะขึ้นไปอยู่ในบัญชี เครื่องอื่นที่เข้าสู่ระบบด้วยอีเมลเดียวกันจะเห็นข้อมูลชุดเดียวกัน',
      'ใช้ได้เมื่อออฟไลน์ แก้ไขได้ตามปกติและจะซิงก์เมื่อกลับมาออนไลน์',
    ],
    image: 'sync',
    alt: 'สถานะซิงก์ที่ด้านซ้ายล่าง',
  },
  {
    id: 'backup',
    title: 'สำรองข้อมูล ธีม และสีประจำวัน',
    steps: [
      <>
        <B>สำรองข้อมูล</B> ดาวน์โหลดไฟล์ทั้งหมดรวมรูป ส่วน <B>นำเข้า</B> ใช้ไฟล์นั้นกลับมา
      </>,
      'สลับสว่าง มืด หรือตามเครื่องได้ที่สามปุ่มด้านล่าง',
      'สีของแอปเปลี่ยนตามวัน อาทิตย์แดง จันทร์เหลือง อังคารชมพู พุธเขียว พฤหัสส้ม ศุกร์ฟ้า เสาร์ม่วง',
    ],
  },
  {
    id: 'install',
    title: 'ติดตั้งบนมือถือ',
    steps: [
      <>
        Android เมนูเบราว์เซอร์ → <B>ติดตั้งแอป</B> iPhone Safari → แชร์ → <B>เพิ่มไปยังหน้าจอโฮม</B>
      </>,
      'บน Android แชร์ลิงก์หรือรูปจากแอปอื่นมาที่ Keepwai ได้โดยตรง',
    ],
  },
]

/** Pixel sizes of the screenshots, so the page reserves their space before they load. */
const SIZE: Record<string, [number, number]> = {
  'add-card': [873, 574],
  'inbox-select': [901, 808],
  boards: [893, 680],
  'board-detail': [893, 600],
  tags: [901, 280],
  search: [901, 360],
  sync: [720, 372],
}

function Figure({ name, alt }: { name: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <figure className="overflow-hidden rounded-[16px] bg-surface shadow-card ring-1 ring-line">
      <img
        src={`/docs/${name}.webp`}
        alt={alt}
        width={SIZE[name]?.[0]}
        height={SIZE[name]?.[1]}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-auto w-full"
      />
    </figure>
  )
}

export function Docs() {
  const [current, setCurrent] = useState(SECTIONS[0].id)

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (top) setCurrent(top.target.id.replace('docs-', ''))
      },
      { rootMargin: '-10% 0px -70% 0px' },
    )
    SECTIONS.forEach((s) => {
      const el = document.getElementById(`docs-${s.id}`)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [])

  // Not an anchor link: the address bar holds the page route (#/docs).
  const jump = (id: string) => document.getElementById(`docs-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="animate-rise">
      <header className="mb-8 flex items-center gap-4">
        <Mascot pose="hello" size={88} className="animate-bob" />
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">คู่มือใช้งาน</h1>
      </header>

      <div className="grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="หัวข้อคู่มือ" className="hidden lg:block">
          <ol className="sticky top-6 space-y-0.5">
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <button
                  onClick={() => jump(s.id)}
                  aria-current={current === s.id ? 'true' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13.5px] transition ${
                    current === s.id ? 'bg-accent/10 font-semibold text-accent-fg' : 'text-ink-2 hover:bg-surface/70'
                  }`}
                >
                  <span className="tabular w-4 text-[12px] opacity-60">{i + 1}</span>
                  {s.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-14">
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={`docs-${s.id}`} className="scroll-mt-6">
              <h2 className="flex items-center gap-3 text-[20px] font-semibold tracking-[-0.02em] text-ink">
                <span className="tabular grid size-8 place-items-center rounded-full bg-accent text-[14px] text-on-accent">{i + 1}</span>
                {s.title}
              </h2>
              <div className={`mt-4 grid gap-6 ${s.image ? 'xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : ''}`}>
                <ul className="space-y-2.5 text-[14.5px] leading-[1.7] text-ink-2">
                  {s.steps.map((step, n) => (
                    <li key={n} className="flex gap-2.5">
                      <span className="mt-[11px] size-1.5 shrink-0 rounded-full bg-accent/60" aria-hidden />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
                {s.image && <Figure name={s.image} alt={s.alt ?? s.title} />}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
