import { AdbStatusPanel } from '../features/adb/AdbStatusPanel'
import { DevicesPanel } from '../features/devices/DevicesPanel'
import { RuntimePanel } from './RuntimePanel'

export function App() {
  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-5 px-8 py-10">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">DroidVault</h1>
        <p className="text-neutral-500 dark:text-neutral-400">Milestone 0 — technical proof of concept</p>
      </header>
      <DevicesPanel />
      <AdbStatusPanel />
      <RuntimePanel />
    </main>
  )
}
