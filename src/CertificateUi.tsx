import type { ReactNode } from 'react'

const paths = {
  file: 'M6 2h8l4 4v16H6z M14 2v5h5M9 12h6M9 16h6',
  sheet: 'M6 2h9l4 4v16H6z M14 2v5h5M9 11h7M9 15h7M12 11v7M9 18h7',
  moon: 'M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42',
  chevron: 'm9 18 6-6-6-6',
  warning: 'M10.3 3.8 2.5 18a2 2 0 0 0 1.8 3h15.4a2 2 0 0 0 1.8-3L13.7 3.8a2 2 0 0 0-3.4 0Z M12 9v4M12 17h.01',
  check: 'm5 12 4 4L19 6',
  drive: 'm9 4-6 10 3 5h5l6-10-3-5H9Z M9 4h5l7 12-3 4H6M11 19h7',
  refresh: 'M20 7v5h-5M4 17v-5h5 M6.1 8A7 7 0 0 1 18.4 6L20 8M4 16l1.6 2A7 7 0 0 0 17.9 16',
  sparkles: 'm12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3Z m-7 11 .7 2.3L8 17l-2.3.7L5 20l-.7-2.3L2 17l2.3-.7L5 14ZM19 13l.5 1.5L21 15l-1.5.5L19 17l-.5-1.5L17 15l1.5-.5L19 13Z',
  close: 'm6 6 12 12M18 6 6 18',
}

export function Icon({ name, className = 'size-4' }: { name: keyof typeof paths; className?: string }) {
  return <svg aria-hidden="true" className={className + ' shrink-0'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

export function SectionHeader({ step, id, title, subtitle, action }: {
  step: number
  id: string
  title: string
  subtitle: ReactNode
  action?: ReactNode
}) {
  return <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-5">
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-on-secondary">{step}</span>
      <div>
        <h3 id={id} className="font-bold">{title}</h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">{subtitle}</p>
      </div>
    </div>
    {action}
  </header>
}
