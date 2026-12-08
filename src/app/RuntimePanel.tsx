import { useEffect, useState } from 'react'
import type { AppInfo, IpcError } from '../../shared/ipc/contract'
import { DetailList, Panel } from '../components/Panel'

type LoadState = { status: 'loading' } | { status: 'ready'; info: AppInfo } | { status: 'error'; error: IpcError }

export function RuntimePanel() {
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
        if (!cancelled) setState({ status: 'error', error: { code: 'INTERNAL', message: 'Could not reach the main process.' } })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Panel title="Runtime">
      {state.status === 'loading' && <p className="px-4 py-3 text-neutral-500">Loading…</p>}
      {state.status === 'error' && (
        <p role="alert" className="px-4 py-3 text-red-600 dark:text-red-400">
          {state.error.message} ({state.error.code})
        </p>
      )}
      {state.status === 'ready' && (
        <DetailList
          rows={[
            ['DroidVault', state.info.appVersion],
            ['Electron', state.info.electronVersion],
            ['Chromium', state.info.chromeVersion],
            ['Node.js', state.info.nodeVersion],
            ['Platform', `${state.info.platform} (${state.info.arch})`]
          ]}
        />
      )}
    </Panel>
  )
}
