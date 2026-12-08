import type { DeviceInfo } from '../../../../shared/ipc/contract'

/**
 * Parses `getprop` output ("[key]: [value]" per line) into a map.
 * Lines that don't match (including continuation lines of rare multi-line
 * values) are ignored.
 */
export function parseGetprop(output: string): Map<string, string> {
  const props = new Map<string, string>()
  for (const line of output.split('\n')) {
    const match = /^\[([^\]]+)\]: \[(.*)\]$/.exec(line.replace(/\r$/, ''))
    if (match?.[1] !== undefined && match[2] !== undefined) props.set(match[1], match[2])
  }
  return props
}

/** Retail-name properties, in order of preference. Their presence varies by OEM. */
const MARKET_NAME_KEYS = ['ro.product.marketname', 'ro.product.vendor.marketname', 'ro.config.marketing_name']

export function toDeviceInfo(props: ReadonlyMap<string, string>): DeviceInfo {
  const get = (key: string): string | null => {
    const value = props.get(key)?.trim()
    return value ? value : null
  }

  const sdk = get('ro.build.version.sdk')
  const sdkLevel = sdk && /^\d+$/.test(sdk) ? Number.parseInt(sdk, 10) : null

  return {
    manufacturer: get('ro.product.manufacturer'),
    brand: get('ro.product.brand'),
    model: get('ro.product.model'),
    marketName: MARKET_NAME_KEYS.map(get).find((value) => value !== null) ?? null,
    androidRelease: get('ro.build.version.release'),
    sdkLevel
  }
}
