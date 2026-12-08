export interface ParsedAdbVersion {
  /** ADB protocol/client version, e.g. "1.0.41". */
  adbVersion: string
  /** Platform-tools release, e.g. "36.0.0-13206524". Missing in very old adb builds. */
  platformToolsVersion: string | null
}

const HEADER = /^Android Debug Bridge version (\d+\.\d+\.\d+)$/
const TOOLS_VERSION = /^Version (\S+)$/

/**
 * Parses `adb version` output. Returns null unless the output starts with
 * the adb banner, so an unrelated executable named "adb" is rejected.
 *
 * Example output:
 *   Android Debug Bridge version 1.0.41
 *   Version 36.0.0-13206524
 *   Installed as /opt/homebrew/bin/adb
 *   Running on Darwin 25.6.0 (arm64)
 */
export function parseAdbVersion(stdout: string): ParsedAdbVersion | null {
  const lines = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  const header = lines[0]?.match(HEADER)
  if (!header?.[1]) return null

  const toolsLine = lines.slice(1).find((line) => TOOLS_VERSION.test(line))
  const toolsVersion = toolsLine?.match(TOOLS_VERSION)?.[1] ?? null

  return { adbVersion: header[1], platformToolsVersion: toolsVersion }
}
