import { createPublicKey, scryptSync, timingSafeEqual, verify } from 'crypto'

// The admin password is never stored: `tools/admin/set-password.mjs` writes a scrypt hash of it,
// signed with the team's private (license) key, to `admin-password.json` in the app's data
// folder. Without that private key nobody at the till can replace the file with their own
// password; deleting it only disables the protected actions.

export interface PasswordFile {
  version: 1
  salt: string // base64
  hash: string // base64
  N: number
  r: number
  p: number
  signature: string // base64url Ed25519 over signedPayload()
}

export type PasswordCheck = 'ok' | 'wrong' | 'not-configured'

// Admin password (spec 002) or pendrive password (spec 004). The purpose is part of what is
// signed, so one file can never be used as the other even if renamed.
export type PasswordPurpose = 'admin' | 'export'

// Must match tools/admin/set-password.mjs.
export const signedPayload = (
  file: Omit<PasswordFile, 'signature'>,
  purpose: PasswordPurpose = 'admin'
): string =>
  `ticketera-${purpose}-password:v${file.version}:${file.salt}:${file.hash}:${file.N}:${file.r}:${file.p}`

// Bounds for the scrypt cost read from the file, so a damaged file cannot hang the app.
const validCost = (file: PasswordFile): boolean =>
  Number.isInteger(file.N) &&
  file.N >= 2 ** 10 &&
  file.N <= 2 ** 17 &&
  Number.isInteger(file.r) &&
  file.r >= 1 &&
  file.r <= 16 &&
  Number.isInteger(file.p) &&
  file.p >= 1 &&
  file.p <= 4

function parse(raw: string): PasswordFile | null {
  try {
    const file = JSON.parse(raw) as PasswordFile
    const strings = [file.salt, file.hash, file.signature].every((v) => typeof v === 'string')
    return file.version === 1 && strings && validCost(file) ? file : null
  } catch {
    return null
  }
}

// `readFile` returns the file content, or null when it does not exist. It is read on every
// check, so replacing the file takes effect without restarting the app.
export function createPasswordChecker(
  publicKeyPem: string,
  readFile: () => string | null,
  purpose: PasswordPurpose = 'admin'
): (password: string) => PasswordCheck {
  return (password) => {
    let raw: string | null
    try {
      raw = readFile()
    } catch (error) {
      console.error('No se pudo leer el archivo de contraseña de administrador:', error)
      return 'not-configured'
    }
    if (raw === null) return 'not-configured'

    const file = parse(raw)
    if (!file) {
      console.error('Archivo de contraseña de administrador dañado.')
      return 'not-configured'
    }
    try {
      const { signature, ...unsigned } = file
      const signed = verify(
        null,
        Buffer.from(signedPayload(unsigned, purpose)),
        createPublicKey(publicKeyPem),
        Buffer.from(signature, 'base64url')
      )
      if (!signed) {
        console.error('Archivo de contraseña de administrador con firma inválida.')
        return 'not-configured'
      }
      const expected = Buffer.from(file.hash, 'base64')
      const actual = scryptSync(password, Buffer.from(file.salt, 'base64'), expected.length, {
        N: file.N,
        r: file.r,
        p: file.p,
        maxmem: 256 * 1024 * 1024
      })
      return expected.length > 0 && timingSafeEqual(actual, expected) ? 'ok' : 'wrong'
    } catch (error) {
      console.error('No se pudo verificar la contraseña de administrador:', error)
      return 'not-configured'
    }
  }
}
