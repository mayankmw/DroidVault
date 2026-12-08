import type { DeviceConnectionState } from '../../../../shared/ipc/contract'

export class TrackDevicesProtocolError extends Error {}

/**
 * Decodes the stdout of `adb track-devices`.
 *
 * Each update is a complete device list framed as 4 hex digits (payload
 * length in bytes) followed by the payload, e.g. "0000" for no devices or
 * "0018R58M12ABCDE\tdevice\n". Chunks may split or join frames arbitrarily.
 */
export class TrackDevicesDecoder {
  private buffer: Buffer = Buffer.alloc(0)

  /** Returns every complete payload in the data received so far. Throws on malformed framing. */
  push(chunk: Buffer): string[] {
    this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk])
    const payloads: string[] = []

    while (this.buffer.length >= 4) {
      const header = this.buffer.subarray(0, 4).toString('latin1')
      if (!/^[0-9a-fA-F]{4}$/.test(header)) {
        throw new TrackDevicesProtocolError(`Unexpected output from adb track-devices: ${JSON.stringify(header)}`)
      }
      // A 4-hex-digit length caps each frame at 65535 bytes, which bounds the buffer.
      const length = Number.parseInt(header, 16)
      if (this.buffer.length < 4 + length) break

      payloads.push(this.buffer.subarray(4, 4 + length).toString('utf8'))
      this.buffer = this.buffer.subarray(4 + length)
    }

    return payloads
  }
}

export interface RawDevice {
  serial: string
  rawState: string
}

/** Parses one device-list payload: lines of "<serial>\t<state>". Malformed lines are skipped. */
export function parseDeviceList(payload: string): RawDevice[] {
  const devices: RawDevice[] = []
  for (const line of payload.split('\n')) {
    const trimmed = line.replace(/\r$/, '')
    const tab = trimmed.indexOf('\t')
    if (tab <= 0) continue
    const serial = trimmed.slice(0, tab)
    const rawState = trimmed.slice(tab + 1).trim()
    if (rawState) devices.push({ serial, rawState })
  }
  return devices
}

const KNOWN_STATES: ReadonlySet<string> = new Set<DeviceConnectionState>([
  'device',
  'unauthorized',
  'authorizing',
  'connecting',
  'offline',
  'bootloader',
  'recovery',
  'sideload',
  'rescue'
])

export function toConnectionState(rawState: string): DeviceConnectionState {
  if (KNOWN_STATES.has(rawState)) return rawState as DeviceConnectionState
  if (rawState.startsWith('no permissions')) return 'no-permissions'
  return 'unknown'
}

/**
 * Serials are passed to adb as `-s <serial>`. Accept the characters seen in
 * USB, emulator, TCP and mDNS serials; reject anything else — in particular
 * a leading "-" that adb could parse as an option.
 */
const SERIAL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/

export function isValidSerial(serial: string): boolean {
  return SERIAL_PATTERN.test(serial)
}
