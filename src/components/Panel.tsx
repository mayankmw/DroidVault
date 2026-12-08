import { useId, type ReactNode } from 'react'

export function Panel({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-center justify-between gap-4 border-b border-neutral-200 px-4 py-2 dark:border-neutral-700">
        <h2 id={headingId} className="font-medium">
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function Button({
  children,
  disabled,
  onClick
}: {
  children: ReactNode
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-md border border-neutral-300 bg-white px-2.5 py-0.5 shadow-xs hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:bg-neutral-100 disabled:opacity-50 dark:border-neutral-600 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:active:bg-neutral-600"
    >
      {children}
    </button>
  )
}

export function DetailList({ rows }: { rows: Array<[label: string, value: ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 px-4 py-3">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-neutral-500 dark:text-neutral-400">{label}</dt>
          <dd className="min-w-0 font-mono break-all select-text">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
