import { ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { useBack } from './hooks'

const VARIANTS = {
  primary: 'min-h-14.5 justify-center px-5 text-[1.1875rem] bg-key text-on-key',
  secondary: 'min-h-13 justify-center px-5 text-[1.0625rem] bg-raised text-chalk',
  danger: 'min-h-14.5 justify-center px-5 text-[1.1875rem] bg-red text-on-red',
  /** Nur Text auf der Textkante */
  quiet: 'min-h-13 text-left text-[1.0625rem]',
}

const buttonClass = (variant: keyof typeof VARIANTS, className: string) =>
  `press inline-flex items-center gap-2 rounded-[0.8125rem] font-bold disabled:opacity-45 ${VARIANTS[variant]} ${className}`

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
      className={`press min-h-13 w-full rounded-xl px-5 text-[1.0625rem] font-bold ${armed ? 'bg-red text-on-red' : 'text-red-text'}`}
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
      <button type="button" onClick={back} aria-label="Zurück" className="press -ml-4 grid size-12 shrink-0 place-items-center rounded-xl">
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
  return <section className={`stage -mx-4 rounded-[1.125rem] ${className}`} {...props} />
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
    <button type="button" className="press flex min-h-14 w-full items-center gap-2.5 text-left text-lg font-semibold" {...props}>
      <Plus aria-hidden size={22} className="shrink-0" /> {children}
    </button>
  )
}

/** Zeile mit Schalter, die ganze Zeile ist antippbar. */
export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="press group flex min-h-15 w-full items-center justify-between gap-3 text-left text-[1.1875rem] font-semibold"
    >
      {label}
      <span aria-hidden className="relative h-8 w-13.5 shrink-0 rounded-full border-2 border-line transition-colors duration-150 group-aria-checked:border-chalk group-aria-checked:bg-chalk">
        <span className="absolute top-0.75 left-0.75 size-5.5 rounded-full bg-line transition-transform duration-150 group-aria-checked:translate-x-5.5 group-aria-checked:bg-floor" />
      </span>
    </button>
  )
}

/** Zeile, die zu einer Unterseite führt. */
export function LinkRow({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="press flex min-h-15 items-center justify-between gap-3 text-[1.1875rem] font-semibold">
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
        <button type="button" aria-expanded={open} onClick={onToggle} className="press flex min-h-13.5 w-full items-center gap-2 text-left text-lg">
          <span className="shrink-0 font-semibold">{title}</span>
          <span className="figures min-w-0 flex-1 truncate pl-2 text-right text-muted">{!open && fact}</span>
          <ChevronDown aria-hidden size={20} className={`-mr-1 shrink-0 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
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
          className="group relative grid min-h-12 place-items-center pr-5.5 text-[1.0625rem] font-medium text-muted transition-colors duration-150 has-checked:font-bold has-checked:text-chalk"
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
    <fieldset className="flex gap-1 rounded-xl bg-floor p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className="relative grid min-h-12 flex-1 place-items-center rounded-lg px-2 text-center font-semibold text-muted transition-colors duration-150 has-checked:bg-raised has-checked:text-chalk has-focus-visible:outline-3 has-focus-visible:outline-chalk"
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
    <button type="button" aria-label={label} onClick={() => onStep(direction)} className="press grid size-14 shrink-0 place-items-center rounded-xl bg-raised">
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

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  // iOS schiebt die Tastatur über die Seite, statt sie zu verkleinern. Das Fenster passt sich dem sichtbaren Rest an.
  useEffect(() => {
    const dialog = ref.current!
    const viewport = window.visualViewport
    if (!open || !viewport) return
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
      dialog.style.removeProperty('--sheet-bottom')
      dialog.style.removeProperty('--sheet-space')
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
      {open && (
        <div className="px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id={titleId} className="title min-w-0 text-[1.375rem] break-words">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Schließen" className="press -mr-2 grid size-12 shrink-0 place-items-center rounded-xl">
              <X aria-hidden size={24} />
            </button>
          </div>
          {children}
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
