import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { execFileSync } from 'child_process'
import { generateKeyPairSync, randomBytes, scryptSync, sign } from 'crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { createPasswordChecker, PasswordFile, signedPayload } from './adminPassword'

const keys = generateKeyPairSync('ed25519')
const publicKeyPem = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString()

// Same format the tool writes, with a cheap cost to keep tests fast.
function makeFile(password: string, privateKey = keys.privateKey): PasswordFile {
  const salt = randomBytes(16)
  const cost = { N: 2 ** 10, r: 8, p: 1 }
  const unsigned = {
    version: 1 as const,
    salt: salt.toString('base64'),
    hash: scryptSync(password, salt, 32, cost).toString('base64'),
    ...cost
  }
  const signature = sign(null, Buffer.from(signedPayload(unsigned)), privateKey).toString(
    'base64url'
  )
  return { ...unsigned, signature }
}

const checkerFor = (content: string | null): ((password: string) => string) =>
  createPasswordChecker(publicKeyPem, () => content)

beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('createPasswordChecker', () => {
  const file = JSON.stringify(makeFile('caja-fortin'))

  it('accepts the right password and rejects a wrong one', () => {
    const check = checkerFor(file)
    expect(check('caja-fortin')).toBe('ok')
    expect(check('caja-fortín')).toBe('wrong')
    expect(check('')).toBe('wrong')
  })

  it('treats a missing file as not configured', () => {
    expect(checkerFor(null)('caja-fortin')).toBe('not-configured')
  })

  it.each([
    ['damaged JSON', '{ not json'],
    ['wrong version', JSON.stringify({ ...makeFile('x'), version: 2 })],
    ['absurd cost', JSON.stringify({ ...makeFile('x'), N: 2 ** 30 })]
  ])('treats a %s as not configured', (_label, content) => {
    expect(checkerFor(content)('x')).toBe('not-configured')
  })

  it('rejects a file signed with another key, even with the right password', () => {
    const forged = makeFile('caja-fortin', generateKeyPairSync('ed25519').privateKey)
    expect(checkerFor(JSON.stringify(forged))('caja-fortin')).toBe('not-configured')
  })

  it('rejects a file whose hash was swapped after signing', () => {
    const original = makeFile('caja-fortin')
    const other = makeFile('otra-clave')
    const tampered = { ...original, salt: other.salt, hash: other.hash }
    expect(checkerFor(JSON.stringify(tampered))('otra-clave')).toBe('not-configured')
  })

  it('reads the file on every check', () => {
    let content: string | null = null
    const check = createPasswordChecker(publicKeyPem, () => content)
    expect(check('caja-fortin')).toBe('not-configured')
    content = file
    expect(check('caja-fortin')).toBe('ok')
  })

  it('never puts the password in the file', () => {
    expect(file).not.toContain('caja-fortin')
  })
})

describe('tools/admin/set-password.mjs', () => {
  let dir: string
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'ticketera-admin-tool-'))
    writeFileSync(
      path.join(dir, 'private.pem'),
      keys.privateKey.export({ type: 'pkcs8', format: 'pem' })
    )
  })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  const tool = path.resolve('tools/admin/set-password.mjs')
  const run = (input: string, out: string): string =>
    execFileSync(process.execPath, [tool, path.join(dir, 'private.pem'), out], {
      input,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    })

  it('writes a file the app accepts', () => {
    const out = path.join(dir, 'ok')
    const printed = run('caja-fortin\ncaja-fortin\n', out)

    expect(printed).not.toContain('caja-fortin')

    const content = readFileSync(path.join(out, 'admin-password.json'), 'utf8')
    expect(content).not.toContain('caja-fortin')
    expect(checkerFor(content)('caja-fortin')).toBe('ok')
    expect(checkerFor(content)('otra')).toBe('wrong')
  })

  it.each([
    ['passwords that do not match', 'caja-fortin\ncaja-fortim\n'],
    ['a password that is too short', 'abc\nabc\n']
  ])('refuses %s and writes nothing', (_label, input) => {
    const out = path.join(dir, `bad-${input.length}`)
    expect(() => run(input, out)).toThrow()
    expect(existsSync(path.join(out, 'admin-password.json'))).toBe(false)
  })
})

describe('pendrive password (spec 004, RF-11, RF-12, RF-15)', () => {
  let dir: string
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'ticketera-pendrive-tool-'))
    writeFileSync(
      path.join(dir, 'private.pem'),
      keys.privateKey.export({ type: 'pkcs8', format: 'pem' })
    )
  })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  const tool = path.resolve('tools/admin/set-password.mjs')
  const generate = (password: string, pendrive: boolean): string => {
    const out = path.join(dir, pendrive ? 'pendrive' : 'admin')
    const args = [tool, path.join(dir, 'private.pem'), out, ...(pendrive ? ['--pendrive'] : [])]
    execFileSync(process.execPath, args, { input: `${password}\n${password}\n`, stdio: 'pipe' })
    return readFileSync(
      path.join(out, pendrive ? 'export-password.json' : 'admin-password.json'),
      'utf8'
    )
  }

  it('is generated with --pendrive and accepted only as the pendrive password', () => {
    const exportFile = generate('pendrive-1', true)

    expect(createPasswordChecker(publicKeyPem, () => exportFile, 'export')('pendrive-1')).toBe('ok')
    // Copying it as admin-password.json does not turn it into the admin password.
    expect(createPasswordChecker(publicKeyPem, () => exportFile, 'admin')('pendrive-1')).toBe(
      'not-configured'
    )
  })

  it('does not accept the admin password file as the pendrive one', () => {
    const adminFile = generate('caja-1234', false)

    expect(createPasswordChecker(publicKeyPem, () => adminFile, 'export')('caja-1234')).toBe(
      'not-configured'
    )
    expect(createPasswordChecker(publicKeyPem, () => adminFile)('caja-1234')).toBe('ok')
  })
})
