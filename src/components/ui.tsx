import { ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type PointerEvent, type ReactNode, type Ref } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { project, rubberband, spring, SPRING_MS, trackSpeed } from '../logic/motion'
import { useBack } from './hooks'

const VARIANTS = {
  primary: 'min-h-14.5 justify-center px-5 text-[1.1875rem] bg-key text-on-key',
  secondary: 'min-h-13 justify-center px-5 text-[1.0625rem] bg-raised text-chalk',
  danger: 'min-h-14.5 justify-center px-5 text-[1.1875rem] bg-red text-on-red',
  /** Nur Text auf der Textkante */
  quiet: 'min-h-13 text-left text-[1.0625rem]',
}

const buttonClass = (variant: keyof typeof VARIANTS, className: string) =>
  `press inline-flex items-center gap-2 rounded-full font-semibold disabled:opacity-45 ${VARIANTS[variant]} ${className}`

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button"
      className={buttonClass(variant, className)}
      {...props}
    />
  )
}

/** Sieht aus wie ein Knopf, öffnet aber eine Adresse oder eine andere App. */
export function ButtonLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={buttonClass('secondary', 'w-full')} {...props} />
}

/** Sieht aus wie ein Knopf, führt zu einer Seite der App. */
export function ButtonRouterLink({ className = '', ...props }: LinkProps & { className?: string }) {
  return <Link className={buttonClass('secondary', className)} {...props} />
}

/** Löschen in zwei Schritten: der erste Tipp fragt nach, der zweite löscht. */
export function ConfirmButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])
  return (
    <button
      type="button"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={`press min-h-13 w-full rounded-full px-5 text-[1.0625rem] font-semibold ${armed ? 'bg-red text-on-red' : 'text-red-text'}`}
    >
      {armed ? confirmLabel : label}
    </button>
  )
}

export function Page({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-[30rem] px-6 pt-safe pb-48">{children}</main>
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-4 flex min-h-12 items-center justify-between gap-3">
      <h1 className="title min-w-0 text-[1.875rem] break-words">{children}</h1>
      {action}
    </header>
  )
}

export function BackHeader({ title, subtitle, fallback }: { title: string; subtitle?: string; fallback: string }) {
  const back = useBack(fallback)
  return (
    <header className="mb-5 flex items-center">
      <button type="button" onClick={back} aria-label="Zurück" className="press -ml-4 grid size-12 shrink-0 place-items-center rounded-full">
        <ChevronLeft aria-hidden size={28} />
      </button>
      <div className="min-w-0">
        <h1 className="title text-2xl break-words">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
    </header>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mt-8 mb-2 text-lg font-bold">{children}</h2>
}

/** Die eine hervorgehobene Fläche einer Seite: das, was jetzt dran ist. */
export function Stage({ className = 'p-4', ...props }: React.HTMLAttributes<HTMLElement>) {
  return <section className={`stage theme-fade -mx-4 rounded-[1.125rem] ${className}`} {...props} />
}

/** Umschalter für die Pfeile zum Verschieben, damit sie nur beim Sortieren stören. */
export function SortButton({ sorting, onToggle }: { sorting: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={sorting} onClick={onToggle} className="press min-h-12 shrink-0 text-[1.0625rem] font-semibold">
      {sorting ? 'Fertig' : 'Sortieren'}
    </button>
  )
}

/** Zeile, die etwas Neues anlegt. */
export function AddRow({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="press-row flex min-h-14 w-full items-center gap-2.5 text-left text-lg font-semibold" {...props}>
      <Plus aria-hidden size={22} className="shrink-0" /> {children}
    </button>
  )
}

/** Zeile mit dem Schalter für Hell und Dunkel, die ganze Zeile ist antippbar. Er sieht genauso aus wie in Tims Dashboards, auch die Farben. */
export function ThemeRow({ dark, onChange }: { dark: boolean; onChange: (dark: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => onChange(!dark)}
      className="press-row group flex min-h-15 w-full items-center justify-between gap-3 text-left text-[1.1875rem] font-semibold"
    >
      Dunkles Design
      {/* Der Knopf wird beim Drücken breiter, zur Mitte hin. */}
      <span aria-hidden className="relative h-[26px] w-[46px] shrink-0 rounded-full bg-[rgb(118_118_128/0.24)] transition-colors duration-250 group-aria-checked:bg-[#8ea3ff]">
        <span className="absolute top-[2px] left-[2px] grid h-[22px] w-[22px] place-items-center rounded-[11px] bg-[#ffffff] text-[#1a1a18] shadow-[0_1px_4px_rgb(0_0_0/0.25)] transition-[translate,width] duration-480 ease-spring group-active:w-[27px] group-aria-checked:translate-x-[20px] group-active:group-aria-checked:translate-x-[15px]">
          {dark ? (
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-[12px]"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="size-[12px]">
              <circle cx="12" cy="12" r="4.5" fill="currentColor" />
              <path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
            </svg>
          )}
        </span>
      </span>
    </button>
  )
}

/** Zeile, die zu einer Unterseite führt. */
export function LinkRow({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="press-row flex min-h-15 items-center justify-between gap-3 text-[1.1875rem] font-semibold">
      {label}
      <ChevronRight aria-hidden size={22} className="-mr-1.5 shrink-0 text-muted" />
    </Link>
  )
}

/** Zeile, deren Inhalt erst beim Antippen aufklappt. Rechts steht schon das Wichtigste daraus. */
export function Fold({ title, fact, open, onToggle, children }: { title: string; fact: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section>
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle} className="press-row flex min-h-13.5 w-full items-center gap-2 text-left text-lg">
          <span className="shrink-0 font-semibold">{title}</span>
          <span className="figures min-w-0 flex-1 truncate pl-2 text-right text-muted">{!open && fact}</span>
          <ChevronDown aria-hidden size={20} className={`-mr-1 shrink-0 text-muted transition-transform duration-480 ease-spring ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      {open && <div className="pb-5">{children}</div>}
    </section>
  )
}

interface ChoiceProps<T extends string> {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** Auswahl als Text, die gewählte ist unterstrichen. */
export function Tabs<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const name = useId()
  return (
    <fieldset className="flex">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className="group relative grid min-h-12 place-items-center pr-5.5 text-[1.0625rem] font-medium text-muted transition-colors duration-150 active:text-chalk has-checked:font-bold has-checked:text-chalk"
        >
          <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="border-b-2 border-transparent py-0.5 group-has-checked:border-chalk group-has-focus-visible:outline-3 group-has-focus-visible:outline-offset-4 group-has-focus-visible:outline-chalk">{o.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

export function Segmented<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const name = useId()
  return (
    <fieldset className="relative flex rounded-full bg-floor p-1">
      <legend className="sr-only">{label}</legend>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-raised transition-transform duration-480 ease-spring"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${options.findIndex((o) => o.value === value) * 100}%)` }}
      />
      {options.map((o) => (
        <label
          key={o.value}
          className="relative grid min-h-12 flex-1 place-items-center rounded-full px-2 text-center font-semibold text-muted transition-colors duration-150 active:text-chalk has-checked:text-chalk has-focus-visible:outline-3 has-focus-visible:outline-chalk"
        >
          <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}

/** Zahl mit großen Plus- und Minusflächen. Antippen markiert den Wert, Tippen überschreibt ihn. */
export function NumberField({
  label, unit, value, onChange, onStep, decimal = false, invalid = false, wideLabel = false, inputRef,
}: {
  label: string
  unit?: string
  value: string
  onChange: (value: string) => void
  onStep: (direction: -1 | 1) => void
  decimal?: boolean
  invalid?: boolean
  wideLabel?: boolean
  inputRef?: Ref<HTMLInputElement>
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className={`${wideLabel ? 'w-27' : 'w-16 min-[380px]:w-20'} shrink-0 leading-tight font-semibold`}>
        {label}
        {unit && <span className="block text-sm font-normal text-muted">{unit}</span>}
      </label>
      <StepButton direction={-1} label={`${label} verringern`} onStep={onStep} />
      <input
        id={id}
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
        inputMode={decimal ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        autoComplete="off"
        aria-invalid={invalid}
        className="figures h-14 w-full min-w-0 rounded-xl border-2 border-line bg-floor text-center text-2xl font-bold outline-none min-[380px]:text-[1.75rem] focus:border-chalk aria-invalid:border-red-text"
      />
      <StepButton direction={1} label={`${label} erhöhen`} onStep={onStep} />
    </div>
  )
}

export function StepButton({ direction, label, onStep }: { direction: -1 | 1; label: string; onStep: (direction: -1 | 1) => void }) {
  const Icon = direction === 1 ? Plus : Minus
  return (
    <button type="button" aria-label={label} onClick={() => onStep(direction)} className="press grid size-14 shrink-0 place-items-center rounded-full bg-raised">
      <Icon aria-hidden size={24} />
    </button>
  )
}

export function TextField({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      <input
        type="text"
        autoComplete="off"
        className="h-13 w-full rounded-xl border-2 border-line bg-floor px-4 text-[1.0625rem] outline-none placeholder:text-muted focus:border-chalk"
        {...props}
      />
    </label>
  )
}

/** Fenster am Kopf ziehen: Es folgt dem Finger und schließt, wenn der Schwung es über die Hälfte trägt. */
function useSheetDrag(ref: React.RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const drag = useRef<{ startY: number; from: number; moving: boolean; speed: ReturnType<typeof trackSpeed> } | null>(null)
  const position = () => new DOMMatrix(getComputedStyle(ref.current!).transform).m42
  const put = (y: number) => {
    const { style, offsetHeight } = ref.current!
    style.setProperty('--move', '0s')
    style.setProperty('--pulled', String(Math.max(0, Math.min(1, y / offsetHeight))))
    style.transform = `translateY(${y}px)`
  }
  const release = (velocity: number, mayClose: boolean) => {
    const { style, offsetHeight } = ref.current!
    const y = position()
    const close = mayClose && y + project(velocity) > offsetHeight / 2
    const left = (close ? offsetHeight : 0) - y
    style.setProperty('--move', spring(Math.abs(left) > 1 ? velocity / left : 0))
    // Beim Schließen räumt Sheet auf, damit es ohne Zwischenhalt von hier aus weitergeht.
    if (close) return onClose()
    style.removeProperty('--pulled')
    style.transform = ''
  }
  return {
    onPointerDown: (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return
      const from = position()
      // Mitten in der Bewegung angefasst: Es bleibt unter dem Finger stehen.
      const moving = Math.abs(from) > 1
      if (moving) put(from)
      drag.current = { startY: e.clientY, from, moving, speed: trackSpeed() }
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current
      if (!d || !e.isPrimary || e.buttons === 0) return
      if (!d.moving) {
        if (Math.abs(e.clientY - d.startY) < 8) return
        d.moving = true
        d.startY = e.clientY
      }
      e.currentTarget.setPointerCapture(e.pointerId)
      d.speed.add(e.timeStamp, e.clientY)
      const y = d.from + e.clientY - d.startY
      put(y < 0 ? rubberband(y, ref.current!.offsetHeight) : y)
    },
    onPointerUp: (e: PointerEvent) => {
      const d = drag.current
      drag.current = null
      if (d?.moving) release(d.speed.at(e.timeStamp), true)
    },
    onPointerCancel: () => {
      if (drag.current?.moving) release(0, false)
      drag.current = null
    },
  }
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const dragHandlers = useSheetDrag(ref, onClose)
  // Beim Schließen gleitet das Fenster mit seinem letzten Inhalt hinaus. Jedes Öffnen beginnt mit neuem Inhalt (round),
  // sonst stünden beim nächsten Satz noch die Eingaben vom vorigen darin.
  const [state, setState] = useState({ open: false, shown: false, round: 0 })
  if (state.open !== open) setState({ open, shown: true, round: state.round + (open ? 1 : 0) })
  const last = useRef({ title, children })
  if (open) last.current = { title, children }
  useEffect(() => {
    const dialog = ref.current!
    if (open) {
      if (!dialog.open) dialog.showModal()
      return
    }
    if (dialog.open) dialog.close()
    dialog.style.transform = ''
    const timer = setTimeout(() => {
      dialog.style.removeProperty('--move')
      dialog.style.removeProperty('--pulled')
      setState((s) => (s.shown ? { ...s, shown: false } : s))
    }, SPRING_MS)
    return () => clearTimeout(timer)
  }, [open])
  // iOS schiebt die Tastatur über die Seite, statt sie zu verkleinern. Das Fenster passt sich dem sichtbaren Rest an.
  useEffect(() => {
    const dialog = ref.current!
    const viewport = window.visualViewport
    if (!open || !viewport) return
    dialog.style.removeProperty('--sheet-bottom')
    dialog.style.removeProperty('--sheet-space')
    const fit = () => {
      if (viewport.scale > 1.01) return // von Hand vergrößert
      const covered = document.documentElement.clientHeight - viewport.offsetTop - viewport.height
      dialog.style.setProperty('--sheet-bottom', `${Math.max(0, covered)}px`)
      dialog.style.setProperty('--sheet-space', `${viewport.height}px`)
    }
    const onResize = () => {
      fit()
      const field = document.activeElement
      if (field && field !== dialog && dialog.contains(field)) field.scrollIntoView({ block: 'nearest' })
    }
    fit()
    viewport.addEventListener('resize', onResize)
    viewport.addEventListener('scroll', fit)
    return () => {
      viewport.removeEventListener('resize', onResize)
      viewport.removeEventListener('scroll', fit)
    }
  }, [open])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={(e) => e.target === ref.current && onClose()}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {state.shown && (
        <div key={state.round} inert={!open} className="px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <div className="-mx-4 mb-3 touch-none px-4 pt-2 select-none" {...dragHandlers}>
            <span aria-hidden className="mx-auto block h-1.25 w-9 rounded-full bg-line" />
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} className="title min-w-0 text-[1.375rem] break-words">{last.current.title}</h2>
              <button type="button" onClick={onClose} aria-label="Schließen" className="press -mr-2 grid size-12 shrink-0 place-items-center rounded-full">
                <span className="grid size-8 place-items-center rounded-full bg-raised"><X aria-hidden size={18} strokeWidth={2.75} /></span>
              </button>
            </div>
          </div>
          {last.current.children}
        </div>
      )}
    </dialog>
  )
}

export function Empty({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <Stage className={className}>
      <h2 className="title text-2xl">{title}</h2>
      <div className="mt-2 text-muted">{children}</div>
    </Stage>
  )
}
