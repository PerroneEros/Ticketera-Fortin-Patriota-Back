import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { ensureDir } from './fsUtils'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'ticketera-fs-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe('ensureDir', () => {
  it('creates every missing folder of the path', () => {
    const target = path.join(dir, 'Documentos', 'TicketeraFortin', 'Copias')

    ensureDir(target)

    expect(existsSync(target)).toBe(true)
  })

  it('does nothing when the folder already exists', () => {
    expect(() => ensureDir(dir)).not.toThrow()
  })

  it('fails at once when a part of the path is a file', () => {
    writeFileSync(path.join(dir, 'archivo'), 'x')

    expect(() => ensureDir(path.join(dir, 'archivo', 'Copias'))).toThrow()
  })

  // Windows' controlled folder access answers ENOENT for a folder whose parent exists; Node's
  // recursive mkdir then retries forever at 100 % CPU and froze the app on closing (spec 004).
  it('fails at once instead of looping when the system refuses with ENOENT', () => {
    const refuse = vi.fn(() => {
      throw Object.assign(new Error('ENOENT: no such file or directory, mkdir'), {
        code: 'ENOENT'
      })
    })

    expect(() => ensureDir(path.join(dir, 'Bloqueada', 'Copias'), refuse)).toThrow(/ENOENT/)
    expect(refuse).toHaveBeenCalledTimes(1)
  })

  it('uses plain (non recursive) mkdir calls, one per missing folder', () => {
    const calls: unknown[][] = []
    const spy = (target: string, options?: unknown): void => {
      calls.push([target, options])
      mkdirSync(target)
    }

    ensureDir(path.join(dir, 'a', 'b'), spy)

    expect(calls).toEqual([
      [path.join(dir, 'a'), undefined],
      [path.join(dir, 'a', 'b'), undefined]
    ])
  })
})
