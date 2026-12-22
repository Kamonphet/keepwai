import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Mascot } from './Mascot'
import { PageHeader } from './PageHeader'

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
        บนคอมใช้กล่อง <B>เพิ่มการ์ด</B> ที่หน้าแรกหรือในบอร์ด บนมือถือกดปุ่ม <B>+</B> ตรงกลางแถบด้านล่าง
      </>,
      <>
        การ์ดหนึ่งใบมีได้ทั้ง <B>ชื่อหัวข้อ</B> <B>ลิงก์</B> <B>ข้อความ</B> และ <B>รูปหรือไฟล์</B> ทุกอย่างที่ใส่จะรวมเป็นการ์ดใบเดียว
      </>,
      'ใส่ลิงก์ได้หลายลิงก์ บรรทัดละหนึ่งลิงก์ รูปหรือไฟล์ลากมาวางในกล่องแนบ หรือกดเพื่อเลือกได้ทีละหลายชิ้น',
      <>
        วางด้วย <Key>Ctrl</Key> <Key>V</Key> ที่ไหนก็ได้ในหน้า ลิงก์จะลงช่องลิงก์ ข้อความลงช่องข้อความ รูปลงกล่องแนบ
      </>,
      <>
        เลือกบอร์ด แล้วกด <B>บันทึก</B> หรือ <Key>Ctrl</Key> <Key>Enter</Key> ถ้าไม่เลือก จะเก็บไว้ในบอร์ด <B>ยังไม่จัด</B> สร้างบอร์ดใหม่ได้จากช่องเลือกบอร์ด
      </>,
      <>
        พิมพ์ <B>- [ ] ชื่องาน</B> ทีละบรรทัดในช่องข้อความ จะได้งานแยกเป็นข้อ ๆ
      </>,
    ],
    image: 'add-card',
    alt: 'กล่องเพิ่มการ์ด',
  },
  {
    id: 'edit',
    title: 'เปิดและแก้การ์ด',
    steps: [
      'กดการ์ดเพื่อเปิด ใช้ลูกศรซ้ายขวาหรือปัดนิ้วเพื่อไปการ์ดถัดไป',
      'แก้ชื่อหัวข้อและรายละเอียดได้ทันที ระบบบันทึกเองเมื่อออกจากช่อง',
      <>
        เพิ่มลิงก์ที่ช่อง <B>เพิ่มลิงก์</B> กด × เพื่อเอาลิงก์ออก
      </>,
      'กดรูปย่อเพื่อดูภาพใหญ่ กดไฟล์เพื่อดาวน์โหลด กด + หรือลากไฟล์มาวางเพื่อแนบเพิ่ม กด × เพื่อเอาออก',
      'ย้ายการ์ดไปบอร์ดอื่นได้จากช่องเลือกบอร์ดด้านล่าง',
      'ลิงก์จะดึงชื่อ รูปปก และคำอธิบายของหน้าเว็บมาให้เมื่อเข้าสู่ระบบแล้ว',
    ],
    image: 'card-viewer',
    alt: 'หน้าต่างเปิดการ์ด',
  },
  {
    id: 'boards',
    title: 'บอร์ด',
    steps: [
      <>
        กด <B>บอร์ดใหม่</B> ตั้งชื่อและเลือกสี ลากที่จุดจับเพื่อสลับลำดับเมื่อเลือกเรียงแบบ <B>กำหนดเอง</B>
      </>,
      <>
        เมนู <B>⋯</B> ใส่หรือเปลี่ยนรูปปก เก็บบอร์ดเข้า <B>คลังเก็บ</B> หรือย้ายไป <B>ถังขยะ</B> ซึ่งกู้คืนได้จนกว่าจะล้าง
      </>,
      <>
        การ์ดในบอร์ดแบ่งเป็นหน้า หน้าละ 12 ใบ บนมือถือ 8 ใบ ใช้ปุ่ม <B>ต่อไป</B> <B>ย้อนกลับ</B> หรือเลขหน้าด้านล่าง
      </>,
      'แถบด้านบนกรองการ์ดในบอร์ดตามชนิด',
    ],
    image: 'boards',
    alt: 'หน้ารวมบอร์ด',
  },
  {
    id: 'tasks',
    title: 'รายการงาน',
    steps: [
      <>
        แถบ <B>รายการงาน</B> อยู่เหนือการ์ดในบอร์ด แสดงความคืบหน้าแบบย่อ กดเพื่อขยาย
      </>,
      'ติ๊กงานที่เสร็จ ลากจุดจับเพื่อเรียงลำดับ กดไอคอนปฏิทินเพื่อตั้งวันกำหนดส่ง เลยกำหนดจะขึ้นสีแดง',
      'บอร์ดจำไว้ว่าเปิดหรือย่อแถบไว้',
    ],
    image: 'board-detail',
    alt: 'รายการงานเหนือการ์ดในบอร์ด',
  },
  {
    id: 'inbox',
    title: 'ของที่ยังไม่จัด',
    steps: [
      <>
        ของที่บันทึกโดยไม่เลือกบอร์ด หรือแชร์มาจากแอปอื่น จะอยู่ในบอร์ด <B>ยังไม่จัด</B> ซึ่งขึ้นเป็นบอร์ดแรกเฉพาะตอนมีของอยู่
      </>,
      <>
        กด <B>เลือก</B> แล้วติ๊กหลายรายการ จากนั้นย้ายไปบอร์ด ปักหมุด หรือลบพร้อมกันที่แถบด้านล่าง
      </>,
      'ลบผิดกดเลิกทำที่ข้อความด้านล่างได้ภายในไม่กี่วินาที',
    ],
    image: 'inbox-select',
    alt: 'เลือกหลายรายการในบอร์ดยังไม่จัด',
  },
  {
    id: 'tags',
    title: 'ตัวกรอง แท็ก และปักหมุด',
    steps: [
      <>
        ตัวกรอง <B>รูปภาพ</B> <B>วิดีโอ</B> <B>ไฟล์</B> <B>ลิงก์</B> <B>โน้ต</B> <B>งาน</B> แสดงทุกการ์ดที่มีของชนิดนั้น เช่น การ์ดที่แนบรูปจะอยู่ในตัวกรองรูปภาพด้วย
      </>,
      <>
        พิมพ์ <B>#ชื่อแท็ก</B> ในข้อความหรือชื่อการ์ด แท็กจะรวมอยู่ในเมนู กดเพื่อดูทุกอย่างที่ติดแท็กนั้น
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
        กด <Key>Ctrl</Key> <Key>K</Key> แล้วพิมพ์ บนมือถือกด <B>ค้นหา</B> ที่แถบด้านล่าง
      </>,
      'ค้นได้ทั้งชื่อ ข้อความ ลิงก์ ชื่อไฟล์ที่แนบ และแท็ก',
      'รูปที่มีตัวอักษร เช่น ใบเสร็จหรือภาพสไลด์ ระบบอ่านข้อความในรูปไว้ให้ ค้นคำในรูปแล้วเจอได้เลย',
      <>
        พิมพ์ <B>#</B> นำหน้าเพื่อค้นเฉพาะแท็ก
      </>,
    ],
    image: 'search',
    alt: 'ผลการค้นหา',
  },
  {
    id: 'mobile',
    title: 'ใช้บนมือถือ',
    steps: [
      <>
        แถบด้านล่างมี <B>หน้าแรก</B> <B>ค้นหา</B> <B>+</B> <B>บอร์ด</B> และ <B>เมนู</B>
      </>,
      <>
        <B>เมนู</B> เปิดแผ่นจากด้านล่าง มีคลังเก็บ ถังขยะ ตัวกรอง แท็ก ซิงก์ และการตั้งค่า ปัดลงเพื่อปิด
      </>,
      <>
        ติดตั้งเป็นแอป: Android เมนูเบราว์เซอร์ → <B>ติดตั้งแอป</B> iPhone Safari → แชร์ → <B>เพิ่มไปยังหน้าจอโฮม</B>
      </>,
      'บน Android แชร์ลิงก์หรือรูปจากแอปอื่นมาที่ Keepwai ได้โดยตรง',
    ],
  },
  {
    id: 'remind',
    title: 'แจ้งเตือนงาน',
    steps: [
      <>
        เปิดสวิตช์ <B>เตือนกำหนดส่ง</B> ในเมนู แล้วอนุญาตการแจ้งเตือนของเบราว์เซอร์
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
        กด <B>ซิงก์ข้ามเครื่อง</B> ในเมนู ใส่อีเมล แล้วกรอกรหัสจากอีเมลที่ได้รับ
      </>,
      'ข้อมูลในเครื่องจะขึ้นไปอยู่ในบัญชี เครื่องอื่นที่เข้าสู่ระบบด้วยอีเมลเดียวกันจะเห็นข้อมูลชุดเดียวกัน รวมรูปและไฟล์ที่แนบ',
      'ใช้ได้เมื่อออฟไลน์ แก้ไขได้ตามปกติและจะซิงก์เมื่อกลับมาออนไลน์',
    ],
    image: 'sync',
    alt: 'สถานะซิงก์',
  },
  {
    id: 'backup',
    title: 'สำรองข้อมูล ธีม และสีประจำวัน',
    steps: [
      <>
        <B>สำรองข้อมูล</B> ดาวน์โหลดไฟล์ทั้งหมดรวมรูปและไฟล์ที่แนบ ส่วน <B>นำเข้า</B> ใช้ไฟล์นั้นกลับมา
      </>,
      'สลับสว่าง มืด หรือตามเครื่องได้ที่สามปุ่มในเมนู',
      'สีของแอปเปลี่ยนตามวัน อาทิตย์แดง จันทร์เหลือง อังคารชมพู พุธเขียว พฤหัสส้ม ศุกร์ฟ้า เสาร์ม่วง',
    ],
  },
]

/** Pixel sizes of the screenshots, so the page reserves their space before they load. */
const SIZE: Record<string, [number, number]> = {
  'add-card': [720, 572],
  'card-viewer': [866, 744],
  boards: [720, 648],
  'board-detail': [720, 600],
  'inbox-select': [720, 672],
  tags: [720, 330],
  search: [720, 412],
  sync: [256, 312],
}

function Figure({ name, alt }: { name: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <figure className="h-fit overflow-hidden rounded-[16px] bg-surface shadow-card ring-1 ring-line" style={{ maxWidth: SIZE[name]?.[0] }}>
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
  /** Section chosen from the chips; kept while the page scrolls there. */
  const target = useRef<string | null>(null)

  useEffect(() => {
    // The current section is the last one whose heading has passed under the chip row.
    const update = () => {
      let id = SECTIONS[0].id
      for (const sec of SECTIONS) {
        const el = document.getElementById(`docs-${sec.id}`)
        if (el && el.getBoundingClientRect().top <= 160) id = sec.id
      }
      // At the bottom of the page the last sections cannot reach the top, so the jump target wins.
      if (target.current && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = target.current
      setCurrent(id)
    }
    const stop = () => (target.current = null)
    update()
    addEventListener('wheel', stop, { passive: true })
    addEventListener('touchstart', stop, { passive: true })
    addEventListener('scroll', update, { passive: true })
    return () => {
      removeEventListener('scroll', update)
      removeEventListener('wheel', stop)
      removeEventListener('touchstart', stop)
    }
  }, [])

  // Not an anchor link: the address bar holds the page route (#/docs).
  const jump = (id: string) => {
    target.current = id
    setCurrent(id)
    document.getElementById(`docs-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="animate-rise">
      <PageHeader
        title="คู่มือใช้งาน"
        figure={
          <Mascot
            pose="hello"
            size={200}
            className="animate-bob mx-auto -mb-6 size-[120px] translate-x-[8%] drop-shadow-[0_12px_18px_color-mix(in_srgb,var(--day-deep)_28%,transparent)] sm:size-[170px]"
          />
        }
      />

      {/* Section chips: one row under the top bar, so the page has no second sidebar. */}
      <nav aria-label="หัวข้อคู่มือ" className="glass sticky top-[66px] z-10 -mx-1 mb-8 rounded-[14px] px-1.5 py-1.5 shadow-card">
        <ol className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {SECTIONS.map((s, i) => (
            <li key={s.id} className="shrink-0">
              <button
                ref={(el) => {
                  if (el && current === s.id) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                }}
                onClick={() => jump(s.id)}
                aria-current={current === s.id ? 'true' : undefined}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-[10px] px-3 py-1.5 text-[13px] transition ${
                  current === s.id ? 'bg-accent font-semibold text-on-accent' : 'text-ink-2 hover:bg-surface/80'
                }`}
              >
                <span className="tabular text-[11.5px] opacity-70">{i + 1}</span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div>
        <div className="space-y-14">
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={`docs-${s.id}`} className="scroll-mt-[136px]">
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
