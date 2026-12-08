import { describe, expect, it } from 'vitest'
import {
  TrackDevicesDecoder,
  TrackDevicesProtocolError,
  isValidSerial,
  parseDeviceList,
  toConnectionState
} from './trackDevices'

const frame = (payload: string) => {
  const bytes = Buffer.from(payload, 'utf8')
  return Buffer.concat([Buffer.from(bytes.length.toString(16).padStart(4, '0'), 'latin1'), bytes])
}

describe('TrackDevicesDecoder', () => {
  it('decodes an empty device list', () => {
    expect(new TrackDevicesDecoder().push(Buffer.from('0000'))).toEqual([''])
  })

  it('decodes several frames in one chunk', () => {
    const decoder = new TrackDevicesDecoder()
    const chunk = Buffer.concat([frame('abc123\tunauthorized\n'), frame('abc123\tdevice\n'), frame('')])
    expect(decoder.push(chunk)).toEqual(['abc123\tunauthorized\n', 'abc123\tdevice\n', ''])
  })

  it('reassembles frames split across chunks, including inside the header', () => {
    const decoder = new TrackDevicesDecoder()
    const bytes = frame('abc123\tdevice\n')
    expect(decoder.push(bytes.subarray(0, 2))).toEqual([])
    expect(decoder.push(bytes.subarray(2, 9))).toEqual([])
    expect(decoder.push(bytes.subarray(9))).toEqual(['abc123\tdevice\n'])
  })

  it('uses byte lengths, not character lengths', () => {
    const decoder = new TrackDevicesDecoder()
    expect(decoder.push(frame('ünï\tdevice\n'))).toEqual(['ünï\tdevice\n'])
  })

  it('rejects non-hex headers (e.g. a daemon banner on stdout)', () => {
    expect(() => new TrackDevicesDecoder().push(Buffer.from('* daemon not running'))).toThrow(TrackDevicesProtocolError)
  })

  it('waits for the rest of a large frame instead of emitting a partial one', () => {
    const decoder = new TrackDevicesDecoder()
    expect(decoder.push(Buffer.from('ffff' + 'x'.repeat(100)))).toEqual([])
  })
})

describe('parseDeviceList', () => {
  it('parses serial/state lines', () => {
    expect(parseDeviceList('a1b2c3\tdevice\nemulator-5554\toffline\n')).toEqual([
      { serial: 'a1b2c3', rawState: 'device' },
      { serial: 'emulator-5554', rawState: 'offline' }
    ])
  })

  it('keeps multi-word states and tolerates CRLF', () => {
    expect(parseDeviceList('abc\tno permissions (missing udev rules); see [http://x]\r\n')).toEqual([
      { serial: 'abc', rawState: 'no permissions (missing udev rules); see [http://x]' }
    ])
  })

  it('skips empty and malformed lines', () => {
    expect(parseDeviceList('\n\tdevice\nno-tab-here\nabc\t\n')).toEqual([])
  })
})

describe('toConnectionState', () => {
  it.each([
    ['device', 'device'],
    ['unauthorized', 'unauthorized'],
    ['offline', 'offline'],
    ['authorizing', 'authorizing'],
    ['recovery', 'recovery'],
    ['no permissions (user in plugdev group)', 'no-permissions'],
    ['host', 'unknown'],
    ['something-new', 'unknown']
  ])('%s → %s', (raw, expected) => {
    expect(toConnectionState(raw)).toBe(expected)
  })
})

describe('isValidSerial', () => {
  it.each(['a1b2c3d4', 'R58M12ABCDE', 'emulator-5554', '192.168.1.20:5555', 'adb-R58M12-AbCd._adb-tls-connect._tcp'])(
    'accepts %s',
    (serial) => expect(isValidSerial(serial)).toBe(true)
  )

  it.each(['', '-s', '--help', 'abc def', 'abc;rm', '$(x)', 'a'.repeat(129), 'ünï'])('rejects %j', (serial) =>
    expect(isValidSerial(serial)).toBe(false)
  )
})
