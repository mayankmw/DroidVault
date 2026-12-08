import type { DevicesSnapshot } from '../../../../shared/ipc/contract'
import type { AdbService } from '../adb'
import { runCommand, startProcess } from '../adb/runCommand'
import { DeviceService } from './DeviceService'

export { DeviceService }

export function createDeviceService(adb: AdbService, onChange: (snapshot: DevicesSnapshot) => void): DeviceService {
  return new DeviceService({
    getAdb: () => adb.getExecutable(),
    run: runCommand,
    start: startProcess,
    onChange,
    log: (message, detail) => console.error(`[devices] ${message}`, detail)
  })
}
