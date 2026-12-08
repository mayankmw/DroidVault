import { describe, expect, it } from 'vitest'
import { runCommand, startProcess } from './runCommand'

// Use the Node binary running the tests as a portable, scriptable child process.
const node = process.execPath
const script = (code: string) => ['-e', code]

describe('runCommand', () => {
  it('captures stdout and stderr separately with the exit code', async () => {
    const result = await runCommand(
      node,
      script('process.stdout.write("out"); process.stderr.write("err"); process.exit(3)'),
      { timeoutMs: 10_000 }
    )
    expect(result).toMatchObject({ exitCode: 3, stdout: 'out', stderr: 'err', timedOut: false, aborted: false })
  })

  it('passes arguments verbatim without shell interpretation', async () => {
    const tricky = ['a b', '$(echo pwned)', '`id`', "it's", '; rm -rf /', '*', 'ünïcødé 📱']
    const result = await runCommand(node, [...script('process.stdout.write(JSON.stringify(process.argv.slice(1)))'), ...tricky], {
      timeoutMs: 10_000
    })
    expect(JSON.parse(result.stdout)).toEqual(tricky)
  })

  it('kills the process on timeout', async () => {
    const started = Date.now()
    const result = await runCommand(node, script('setInterval(() => {}, 1000)'), { timeoutMs: 200 })
    expect(result.timedOut).toBe(true)
    expect(result.exitCode).toBeNull()
    expect(result.signal).toBe('SIGTERM')
    expect(Date.now() - started).toBeLessThan(5_000)
  })

  it('escalates to SIGKILL when SIGTERM is ignored', async () => {
    const result = await runCommand(
      node,
      script('process.on("SIGTERM", () => {}); process.stdout.write("ready"); setInterval(() => {}, 1000)'),
      { timeoutMs: 300 }
    )
    expect(result.timedOut).toBe(true)
    expect(result.signal).toBe('SIGKILL')
  }, 10_000)

  it('kills the process when aborted', async () => {
    const controller = new AbortController()
    const pending = runCommand(node, script('setInterval(() => {}, 1000)'), {
      timeoutMs: 10_000,
      signal: controller.signal
    })
    setTimeout(() => controller.abort(), 100)
    const result = await pending
    expect(result.aborted).toBe(true)
    expect(result.timedOut).toBe(false)
    expect(result.exitCode).toBeNull()
  })

  it('does not start the process when already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const result = await runCommand(node, script('process.stdout.write("ran")'), {
      timeoutMs: 10_000,
      signal: controller.signal
    })
    expect(result).toMatchObject({ aborted: true, stdout: '' })
  })

  it('caps output and reports truncation', async () => {
    const result = await runCommand(node, script('process.stdout.write("x".repeat(100000))'), {
      timeoutMs: 10_000,
      maxOutputBytes: 1000
    })
    expect(result.stdout).toHaveLength(1000)
    expect(result.truncated).toBe(true)
    expect(result.exitCode).toBe(0)
  })

  it('decodes multi-byte UTF-8 split across chunks', async () => {
    const result = await runCommand(
      node,
      script('const b = Buffer.from("é📱"); process.stdout.write(b.subarray(0, 3)); setTimeout(() => process.stdout.write(b.subarray(3)), 50)'),
      { timeoutMs: 10_000 }
    )
    expect(result.stdout).toBe('é📱')
  })

  it('rejects when the executable does not exist', async () => {
    await expect(runCommand('/nonexistent/adb', ['version'], { timeoutMs: 1000 })).rejects.toMatchObject({
      code: 'ENOENT'
    })
  })
})

describe('startProcess', () => {
  it('streams stdout chunks and reports the exit', async () => {
    const chunks: string[] = []
    const handle = startProcess(node, script('process.stdout.write("a"); setTimeout(() => { process.stdout.write("b"); process.stderr.write("warn"); process.exit(2) }, 50)'), {
      onStdout: (chunk) => chunks.push(chunk.toString())
    })
    const exit = await handle.exited
    expect(chunks.join('')).toBe('ab')
    expect(exit).toMatchObject({ exitCode: 2, signal: null, stderr: 'warn' })
    expect(exit.error).toBeUndefined()
  })

  it('kill() terminates a long-running process', async () => {
    const handle = startProcess(node, script('setInterval(() => {}, 1000)'), { onStdout: () => {} })
    setTimeout(() => handle.kill(), 100)
    const exit = await handle.exited
    expect(exit.signal).toBe('SIGTERM')
  })

  it('resolves (does not reject) when the executable is missing', async () => {
    const handle = startProcess('/nonexistent/adb', ['track-devices'], { onStdout: () => {} })
    const exit = await handle.exited
    expect(exit.error?.code).toBe('ENOENT')
    handle.kill() // no-op after exit
  })
})
