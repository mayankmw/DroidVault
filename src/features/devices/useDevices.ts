import { useEffect, useState } from 'react'
import type { DevicesSnapshot, IpcError } from '../../../shared/ipc/contract'

export type DevicesState =
  | { status: 'loading' }
  | { status: 'ready'; snapshot: DevicesSnapshot }
  | { status: 'error'; error: IpcError }

/**
 * Live device list. Subscribes before fetching the initial snapshot and
 * keeps whichever is newer (by `seq`), so no update is lost or reordered.
 */
export function useDevices(): DevicesState {
  const [state, setState] = useState<DevicesState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    const accept = (snapshot: DevicesSnapshot) => {
      if (!active) return
      setState((current) =>
        current.status === 'ready' && current.snapshot.seq >= snapshot.seq ? current : { status: 'ready', snapshot }
      )
    }

    const unsubscribe = window.droidvault.devices.onChanged(accept)
    window.droidvault.devices
      .getSnapshot()
      .then((result) => {
        if (result.ok) accept(result.data)
        else if (active) setState({ status: 'error', error: result.error })
      })
      .catch(() => {
        if (active) setState({ status: 'error', error: { code: 'INTERNAL', message: 'Could not reach the main process.' } })
      })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return state
}
