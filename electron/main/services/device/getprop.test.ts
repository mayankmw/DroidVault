import { describe, expect, it } from 'vitest'
import { parseGetprop, toDeviceInfo } from './getprop'

const XIAOMI_SAMPLE = [
  '[ro.build.version.release]: [12]',
  '[ro.build.version.sdk]: [31]',
  '[ro.product.brand]: [Xiaomi]',
  '[ro.product.manufacturer]: [Xiaomi]',
  '[ro.product.model]: [M2007J17I]',
  '[ro.product.marketname]: [Mi 10i]',
  '[ro.empty]: []',
  '[ro.with.brackets]: [a [b] c]',
  'garbage line',
  ''
].join('\r\n')

describe('parseGetprop', () => {
  it('parses [key]: [value] lines, tolerating CRLF and brackets inside values', () => {
    const props = parseGetprop(XIAOMI_SAMPLE)
    expect(props.get('ro.product.model')).toBe('M2007J17I')
    expect(props.get('ro.empty')).toBe('')
    expect(props.get('ro.with.brackets')).toBe('a [b] c')
    expect(props.size).toBe(8)
  })
})

describe('toDeviceInfo', () => {
  it('extracts the fields we display', () => {
    expect(toDeviceInfo(parseGetprop(XIAOMI_SAMPLE))).toEqual({
      manufacturer: 'Xiaomi',
      brand: 'Xiaomi',
      model: 'M2007J17I',
      marketName: 'Mi 10i',
      androidRelease: '12',
      sdkLevel: 31
    })
  })

  it('falls back through market-name properties', () => {
    const props = new Map([['ro.config.marketing_name', 'HUAWEI P30']])
    expect(toDeviceInfo(props).marketName).toBe('HUAWEI P30')
  })

  it('reports missing, empty and non-numeric values as null instead of guessing', () => {
    const props = new Map([
      ['ro.product.model', '  '],
      ['ro.build.version.sdk', 'S']
    ])
    expect(toDeviceInfo(props)).toEqual({
      manufacturer: null,
      brand: null,
      model: null,
      marketName: null,
      androidRelease: null,
      sdkLevel: null
    })
  })
})
