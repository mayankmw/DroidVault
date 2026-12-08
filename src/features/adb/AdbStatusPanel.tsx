import { useCallback, useEffect, useState } from 'react'
import type {
  AdbCandidateOutcome,
  AdbCandidateResult,
  AdbSource,
  AdbStatus,
  IpcError,
  IpcResult
} from '../../../shared/ipc/contract'
import { Button, DetailList, Panel } from '../../components/Panel'

type LoadState = { status: 'loading' } | { status: 'ready'; adb: AdbStatus } | { status: 'error'; error: IpcError }

const SOURCE_LABEL: Record<AdbSource, string> = {
  settings: 'Settings',
  bundled: 'Bundled with DroidVault',
  'android-sdk': 'Android SDK',
  homebrew: 'Homebrew',
  path: 'PATH'
}

const OUTCOME_LABEL: Record<AdbCandidateOutcome, string> = {
  'not-found': 'Not found',
  'not-executable': 'Not executable',
  'not-adb': 'Not adb',
  failed: 'Failed',
  selected: 'Selected'
}

const UNREACHABLE: IpcError = { code: 'INTERNAL', message: 'Could not reach the main process.' }

export function AdbStatusPanel() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [checking, setChecking] = useState(false)

  const apply = useCallback((result: IpcResult<AdbStatus>) => {
    setState(result.ok ? { status: 'ready', adb: result.data } : { status: 'error', error: result.error })
  }, [])

  useEffect(() => {
    let cancelled = false
    window.droidvault.adb
      .getStatus()
      .then((result) => !cancelled && apply(result))
      .catch(() => !cancelled && setState({ status: 'error', error: UNREACHABLE }))
    return () => {
      cancelled = true
    }
  }, [apply])

  const checkAgain = useCallback(() => {
    setChecking(true)
    window.droidvault.adb
      .rediscover()
      .then(apply)
      .catch(() => setState({ status: 'error', error: UNREACHABLE }))
      .finally(() => setChecking(false))
  }, [apply])

  const busy = checking || state.status === 'loading'

  return (
    <Panel
      title="Android Debug Bridge"
      actions={
        <Button onClick={checkAgain} disabled={busy}>
          {checking ? 'Checking…' : 'Check again'}
        </Button>
      }
    >
      <div aria-live="polite">
        {state.status === 'loading' && <p className="px-4 py-3 text-neutral-500">Looking for adb…</p>}
        {state.status === 'error' && (
          <p role="alert" className="px-4 py-3 text-red-600 dark:text-red-400">
            {state.error.message} ({state.error.code})
          </p>
        )}
        {state.status === 'ready' && <AdbStatusDetails adb={state.adb} />}
      </div>
    </Panel>
  )
}

function AdbStatusDetails({ adb }: { adb: AdbStatus }) {
  if (adb.state === 'found') {
    return (
      <>
        <StatusLine tone="ok">adb is ready</StatusLine>
        <DetailList
          rows={[
            ['Path', adb.adb.path],
            ['Source', SOURCE_LABEL[adb.adb.source]],
            ['ADB version', adb.adb.adbVersion],
            ['Platform-tools', adb.adb.platformToolsVersion ?? 'Unknown']
          ]}
        />
        <CheckedLocations checked={adb.checked} />
      </>
    )
  }

  return (
    <>
      <StatusLine tone="warn">adb was not found</StatusLine>
      <div className="space-y-2 px-4 pb-3 text-neutral-700 dark:text-neutral-300">
        <p>DroidVault needs Android SDK Platform-Tools (adb) to talk to your phone. Install it one of these ways, then click Check again:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            With Homebrew:{' '}
            <code className="rounded bg-neutral-100 px-1 py-0.5 font-mono select-text dark:bg-neutral-800">
              brew install --cask android-platform-tools
            </code>
          </li>
          <li>With Android Studio: install “Android SDK Platform-Tools” from the SDK Manager.</li>
        </ul>
      </div>
      <CheckedLocations checked={adb.checked} defaultOpen />
    </>
  )
}

function StatusLine({ tone, children }: { tone: 'ok' | 'warn'; children: string }) {
  const dot = tone === 'ok' ? 'bg-green-500' : 'bg-amber-500'
  return (
    <p className="flex items-center gap-2 px-4 pt-3 font-medium">
      <span aria-hidden className={`size-2 rounded-full ${dot}`} />
      {children}
    </p>
  )
}

function CheckedLocations({ checked, defaultOpen = false }: { checked: AdbCandidateResult[]; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="border-t border-neutral-200 px-4 py-2 dark:border-neutral-700">
      <summary className="cursor-default text-neutral-500 dark:text-neutral-400">
        Searched locations ({checked.length})
      </summary>
      <ol className="mt-2 space-y-1">
        {checked.map((candidate) => (
          <li key={candidate.path} className="grid grid-cols-[7rem_1fr] gap-x-3">
            <span className={candidate.outcome === 'selected' ? 'font-medium text-green-700 dark:text-green-400' : 'text-neutral-500'}>
              {OUTCOME_LABEL[candidate.outcome]}
            </span>
            <span className="min-w-0">
              <span className="font-mono break-all select-text">{candidate.path}</span>
              <span className="text-neutral-500"> — {SOURCE_LABEL[candidate.source]}</span>
              {candidate.detail && <span className="block text-neutral-500">{candidate.detail}</span>}
            </span>
          </li>
        ))}
      </ol>
    </details>
  )
}
