import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { useBack } from './hooks'

const VARIANTS = {
  primary: 'bg-yellow text-ink',
  secondary: 'bg-raised text-chalk',
  danger: 'bg-red text-on-red',
  quiet: 'text-chalk underline decoration-line decoration-2 underline-offset-4',
}

const buttonClass = (variant: keyof typeof VARIANTS, className: string) =>
  `press inline-flex min-h-13 items-center justify-center gap-2 rounded-xl px-5 text-[1.0625rem] font-bold disabled:opacity-45 ${VARIANTS[variant]} ${className}`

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
  return <main className="mx-auto max-w-[30rem] px-4 pt-safe pb-48">{children}</main>
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-5 flex min-h-12 items-center justify-between gap-3">
      <h1 className="title text-[1.75rem]">{children}</h1>
      {action}
    </header>
  )
}

export function BackHeader({ title, subtitle, fallback }: { title: string; subtitle?: string; fallback: string }) {
  const back = useBack(fallback)
  return (
    <header className="mb-5 flex items-center gap-1">
      <button type="button" onClick={back} aria-label="Zurück" className="press -ml-3 grid size-12 shrink-0 place-items-center rounded-xl">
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
  return <h2 className="mt-8 mb-3 text-lg font-bold">{children}</h2>
}

/** Zusammengehörige Zeilen auf einer Fläche. */
export function List({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line/70 overflow-hidden rounded-2xl bg-mat">{children}</ul>
}

/** Zeile mit Schalter, die ganze Zeile ist antippbar. */
export function SwitchRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="press group flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-snug font-bold">{label}</span>
        <span className="block text-muted">{hint}</span>
      </span>
      <span aria-hidden className="relative h-8 w-14 shrink-0 rounded-full bg-muted transition-colors duration-150 group-aria-checked:bg-yellow">
        <span className="absolute top-1 left-1 size-6 rounded-full bg-mat transition-transform duration-150 group-aria-checked:translate-x-6 group-aria-checked:bg-ink" />
      </span>
    </button>
  )
}

/** Zeile, die zu einer Unterseite führt. */
export function LinkRow({ to, label, hint }: { to: string; label: string; hint: string }) {
  return (
    <Link to={to} className="press flex min-h-16 items-center gap-3 px-4 py-2">
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-snug font-bold">{label}</span>
        <span className="block text-muted">{hint}</span>
      </span>
      <ChevronRight aria-hidden size={22} className="shrink-0 text-muted" />
    </Link>
  )
}

export function Segmented<T extends string>({
  label, options, value, onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="flex gap-1 rounded-xl bg-floor p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className="grid min-h-12 flex-1 place-items-center rounded-lg px-2 text-center font-semibold text-muted transition-colors duration-150 has-checked:bg-raised has-checked:text-chalk has-focus-visible:outline-3 has-focus-visible:outline-chalk"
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
        className="figures h-14 w-full min-w-0 rounded-xl border-2 border-line bg-floor text-center text-2xl font-bold outline-none min-[380px]:text-[1.75rem] focus:border-accent aria-invalid:border-red-text"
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
        className="h-13 w-full rounded-xl border-2 border-line bg-floor px-4 text-[1.0625rem] outline-none placeholder:text-muted focus:border-accent"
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
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {open && (
        <div className="px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id={titleId} className="title text-[1.375rem]">{title}</h2>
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

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-mat p-5">
      <h2 className="title text-[1.375rem]">{title}</h2>
      <div className="mt-2 text-muted">{children}</div>
    </div>
  )
}
