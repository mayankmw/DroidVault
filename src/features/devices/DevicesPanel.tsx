import type { DeviceConnectionState, DeviceInfo, DeviceSummary, DevicesSnapshot } from '../../../shared/ipc/contract'
import { Panel } from '../../components/Panel'
import { useDevices } from './useDevices'

const STATE_LABEL: Record<DeviceConnectionState, string> = {
  device: 'Connected',
  unauthorized: 'Waiting for approval',
  authorizing: 'Authorizing…',
  connecting: 'Connecting…',
  offline: 'Offline',
  bootloader: 'Bootloader mode',
  recovery: 'Recovery mode',
  sideload: 'Sideload mode',
  rescue: 'Rescue mode',
  'no-permissions': 'No permission',
  unknown: 'Unknown state'
}

const STATE_TONE: Record<DeviceConnectionState, 'ok' | 'wait' | 'warn'> = {
  device: 'ok',
  unauthorized: 'warn',
  authorizing: 'wait',
  connecting: 'wait',
  offline: 'warn',
  bootloader: 'warn',
  recovery: 'warn',
  sideload: 'warn',
  rescue: 'warn',
  'no-permissions': 'warn',
  unknown: 'warn'
}

const TONE_CLASS = {
  ok: 'bg-green-500',
  wait: 'bg-blue-500',
  warn: 'bg-amber-500'
} as const

export function DevicesPanel() {
  const state = useDevices()

  return (
    <Panel title="Devices">
      <div aria-live="polite">
        {state.status === 'loading' && <Message>Starting…</Message>}
        {state.status === 'error' && (
          <p role="alert" className="px-4 py-3 text-red-600 dark:text-red-400">
            {state.error.message} ({state.error.code})
          </p>
        )}
        {state.status === 'ready' && <SnapshotView snapshot={state.snapshot} />}
      </div>
    </Panel>
  )
}

function SnapshotView({ snapshot }: { snapshot: DevicesSnapshot }) {
  switch (snapshot.tracker) {
    case 'starting':
      return <Message>Starting adb…</Message>
    case 'no-adb':
      return <Message>adb is not available. Install it using the steps in the Android Debug Bridge panel.</Message>
    case 'restarting':
      return (
        <p role="status" className="px-4 py-3 text-amber-700 dark:text-amber-400">
          {snapshot.trackerMessage ?? 'Reconnecting to adb…'}
        </p>
      )
    case 'running':
      return snapshot.devices.length === 0 ? (
        <ConnectGuide />
      ) : (
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-700">
          {snapshot.devices.map((device) => (
            <DeviceRow key={device.serial} device={device} />
          ))}
        </ul>
      )
  }
}

function DeviceRow({ device }: { device: DeviceSummary }) {
  const info = device.info.status === 'ready' ? device.info.data : null
  const tone = STATE_TONE[device.state]

  return (
    <li className="space-y-1.5 px-4 py-3">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-medium">{displayName(info)}</span>
        <span className="flex shrink-0 items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
          <span aria-hidden className={`size-2 rounded-full ${TONE_CLASS[tone]}`} />
          {STATE_LABEL[device.state]}
        </span>
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-0.5 text-neutral-600 dark:text-neutral-300">
        <span className="text-neutral-500 dark:text-neutral-400">Serial</span>
        <span className="font-mono break-all select-text">{device.serial}</span>
        {device.state === 'device' && <InfoRows device={device} />}
        {device.state === 'unknown' && (
          <>
            <span className="text-neutral-500 dark:text-neutral-400">adb state</span>
            <span className="font-mono select-text">{device.rawState}</span>
          </>
        )}
      </div>

      <StateHelp state={device.state} />
    </li>
  )
}

function InfoRows({ device }: { device: DeviceSummary }) {
  const label = 'text-neutral-500 dark:text-neutral-400'
  switch (device.info.status) {
    case 'loading':
      return (
        <>
          <span className={label}>Details</span>
          <span>Reading device details…</span>
        </>
      )
    case 'error':
      return (
        <>
          <span className={label}>Details</span>
          <span className="text-red-600 dark:text-red-400">{device.info.message}</span>
        </>
      )
    case 'unavailable':
      return null
    case 'ready': {
      const { data } = device.info
      return (
        <>
          <span className={label}>Model</span>
          <span className="select-text">{joinKnown([data.manufacturer, data.model]) ?? 'Unknown'}</span>
          <span className={label}>Android</span>
          <span className="select-text">{androidVersion(data)}</span>
        </>
      )
    }
  }
}

function StateHelp({ state }: { state: DeviceConnectionState }) {
  const help = stateHelp(state)
  if (!help) return null
  return <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{help}</p>
}

function stateHelp(state: DeviceConnectionState): string | null {
  switch (state) {
    case 'unauthorized':
      return 'Unlock your phone and tap “Allow” on the “Allow USB debugging?” prompt. If no prompt appears, unplug and reconnect the cable. If it still doesn’t appear, tap “Revoke USB debugging authorizations” in Developer options, then reconnect.'
    case 'offline':
      return 'The device is not responding to adb. Unplug and reconnect the cable. If it stays offline, turn USB debugging off and on again in Developer options.'
    case 'bootloader':
    case 'recovery':
    case 'sideload':
    case 'rescue':
      return 'The device is not running Android normally. Restart it into Android to use DroidVault.'
    case 'no-permissions':
      return 'Your computer does not allow access to this USB device.'
    case 'unknown':
      return 'adb reported a state DroidVault does not recognize. Try reconnecting the device.'
    default:
      return null
  }
}

function ConnectGuide() {
  return (
    <div className="space-y-2 px-4 py-3 text-neutral-700 dark:text-neutral-300">
      <p className="font-medium text-neutral-900 dark:text-neutral-100">No devices connected</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>
          Turn on <b>Developer options</b>: Settings → About phone → tap <b>Build number</b> 7 times (on Xiaomi, tap{' '}
          <b>MIUI version</b> or <b>OS version</b>).
        </li>
        <li>
          In Developer options, turn on <b>USB debugging</b>.
        </li>
        <li>Connect the phone with a USB cable that supports data, not just charging.</li>
        <li>
          Unlock the phone and tap <b>Allow</b> on the “Allow USB debugging?” prompt.
        </li>
      </ol>
      <p className="text-neutral-500 dark:text-neutral-400">This list updates automatically.</p>
    </div>
  )
}

function Message({ children }: { children: string }) {
  return <p className="px-4 py-3 text-neutral-500 dark:text-neutral-400">{children}</p>
}

function displayName(info: DeviceInfo | null): string {
  if (!info) return 'Android device'
  return info.marketName ?? joinKnown([info.brand, info.model]) ?? 'Android device'
}

function androidVersion(info: DeviceInfo): string {
  if (info.androidRelease && info.sdkLevel !== null) return `Android ${info.androidRelease} (API ${info.sdkLevel})`
  if (info.androidRelease) return `Android ${info.androidRelease}`
  if (info.sdkLevel !== null) return `API ${info.sdkLevel}`
  return 'Unknown'
}

/** Joins non-null parts, dropping a repeated leading word (e.g. "Xiaomi Xiaomi 12"). */
function joinKnown(parts: Array<string | null>): string | null {
  const known = parts.filter((p): p is string => p !== null)
  if (known.length === 0) return null
  const [first, second] = known
  if (first && second && second.toLowerCase().startsWith(first.toLowerCase())) return second
  return known.join(' ')
}
