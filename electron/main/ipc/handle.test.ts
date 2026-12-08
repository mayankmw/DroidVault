import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createInvokeHandler, type InvokeEventLike } from './handle'

const trustedEvent: InvokeEventLike = { senderFrame: { url: 'http://localhost:5173/' } }
const untrustedEvent: InvokeEventLike = { senderFrame: { url: 'https://evil.example/' } }
const isTrustedSender = (url: string | undefined) => url === 'http://localhost:5173/'

function makeHandler<O>(handler: (input: { name: string }) => O | Promise<O>) {
  const logError = vi.fn()
  const invoke = createInvokeHandler({
    channel: 'test:channel',
    input: z.object({ name: z.string().min(1) }),
    isTrustedSender,
    handler,
    logError
  })
  return { invoke, logError }
}

describe('createInvokeHandler', () => {
  it('returns data for valid input from a trusted sender', async () => {
    const { invoke } = makeHandler(({ name }) => `hello ${name}`)
    await expect(invoke(trustedEvent, { name: 'pixel' })).resolves.toEqual({ ok: true, data: 'hello pixel' })
  })

  it('awaits async handlers', async () => {
    const { invoke } = makeHandler(async ({ name }) => name.length)
    await expect(invoke(trustedEvent, { name: 'mi10i' })).resolves.toEqual({ ok: true, data: 5 })
  })

  it('rejects untrusted senders without running the handler', async () => {
    const handler = vi.fn()
    const { invoke } = makeHandler(handler)
    const result = await invoke(untrustedEvent, { name: 'x' })
    expect(result).toEqual({ ok: false, error: { code: 'FORBIDDEN', message: 'Request rejected.' } })
    expect(handler).not.toHaveBeenCalled()
  })

  it('rejects a missing sender frame', async () => {
    const handler = vi.fn()
    const { invoke } = makeHandler(handler)
    const result = await invoke({ senderFrame: null }, { name: 'x' })
    expect(result.ok).toBe(false)
    expect(handler).not.toHaveBeenCalled()
  })

  it.each([undefined, null, 'string', 42, {}, { name: '' }, { name: 7 }])(
    'rejects invalid input %j without running the handler',
    async (input) => {
      const handler = vi.fn()
      const { invoke } = makeHandler(handler)
      const result = await invoke(trustedEvent, input)
      expect(result).toEqual({
        ok: false,
        error: { code: 'INVALID_INPUT', message: 'Invalid input for test:channel.' }
      })
      expect(handler).not.toHaveBeenCalled()
    }
  )

  it('maps thrown errors to INTERNAL without leaking details, and logs them', async () => {
    const { invoke, logError } = makeHandler(() => {
      throw new Error('secret path /Users/someone/file')
    })
    const result = await invoke(trustedEvent, { name: 'x' })
    expect(result).toEqual({ ok: false, error: { code: 'INTERNAL', message: 'Something went wrong.' } })
    expect(logError).toHaveBeenCalledOnce()
  })

  it('maps rejected promises to INTERNAL', async () => {
    const { invoke } = makeHandler(async () => Promise.reject(new Error('boom')))
    const result = await invoke(trustedEvent, { name: 'x' })
    expect(result).toEqual({ ok: false, error: { code: 'INTERNAL', message: 'Something went wrong.' } })
  })
})
