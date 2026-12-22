import { existsSync, mkdirSync } from 'fs'
import path from 'path'

// Creates a folder and its missing parents with one plain mkdir per level, so any refusal fails
// right away. `mkdirSync(..., { recursive: true })` must not be used: with Windows' controlled
// folder access (ransomware protection) it gets ENOENT on a folder whose parent exists and
// retries forever, freezing the main process (found closing a register, spec 004).
export function ensureDir(
  target: string,
  mkdir: (dir: string) => void = (dir) => mkdirSync(dir)
): void {
  const missing: string[] = []
  for (let dir = path.resolve(target); !existsSync(dir); dir = path.dirname(dir)) {
    if (path.dirname(dir) === dir) break // drive root that does not exist
    missing.unshift(dir)
  }
  for (const dir of missing) mkdir(dir)
}
