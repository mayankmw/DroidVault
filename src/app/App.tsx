import { useEffect, useState } from 'react'
import type { AppInfo, IpcError } from '../../shared/ipc/contract'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; info: AppInfo }
  | { status: 'error'; error: IpcError }

export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    window.droidvault.app
      .getInfo()
      .then((result) => {
        if (cancelled) return
        setState(result.ok ? { status: 'ready', info: result.data } : { status: 'error', error: result.error })
      })
      .catch(() => {
        if (cancelled) return
        setState({ status: 'error', error: { code: 'INTERNAL', message: 'Could not reach the main process.' } })
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col justify-center gap-6 px-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">DroidVault</h1>
        <p className="text-neutral-500 dark:text-neutral-400">Milestone 0 — technical proof of concept</p>
      </header>

      <section
        aria-labelledby="runtime-heading"
        className="rounded-lg border border-neutral-200 dark:border-neutral-700"
      >
        <h2
          id="runtime-heading"
          className="border-b border-neutral-200 px-4 py-2 font-medium dark:border-neutral-700"
        >
          Runtime
        </h2>
        <RuntimeDetails state={state} />
      </section>
    </main>
  )
}

function RuntimeDetails({ state }: { state: LoadState }) {
  if (state.status === 'loading') {
    return <p className="px-4 py-3 text-neutral-500">Loading…</p>
  }

  if (state.status === 'error') {
    return (
      <p role="alert" className="px-4 py-3 text-red-600 dark:text-red-400">
        {state.error.message} ({state.error.code})
      </p>
    )
  }

  const { info } = state
  const rows: Array<[string, string]> = [
    ['DroidVault', info.appVersion],
    ['Electron', info.electronVersion],
    ['Chromium', info.chromeVersion],
    ['Node.js', info.nodeVersion],
    ['Platform', `${info.platform} (${info.arch})`]
  ]

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 px-4 py-3">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-neutral-500 dark:text-neutral-400">{label}</dt>
          <dd className="font-mono select-text">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
