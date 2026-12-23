/* eslint-disable @typescript-eslint/explicit-function-return-type -- plain JS tool, no types */
// Writes the admin password file for one till, or with --pendrive the pendrive password file
// (spec 004). Run it on the team's PC (needs the private license key) and copy the result to
// %APPDATA%\ticketera-fortin\ on the till:
//   node tools/admin/set-password.mjs C:\ruta\segura\private.pem <carpeta-destino> [--pendrive]
// The password is typed twice and never shown or saved: the file only holds a signed scrypt hash.
import { createPrivateKey, randomBytes, scryptSync, sign } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const args = process.argv.slice(2)
const forPendrive = args.includes('--pendrive')
const [privateKeyPath, targetDir] = args.filter((arg) => arg !== '--pendrive')
if (!privateKeyPath || !targetDir) {
  console.error(
    'Uso: node tools/admin/set-password.mjs <private.pem> <carpeta-destino> [--pendrive]'
  )
  process.exit(1)
}
// The purpose is signed too (src/main/admin/adminPassword.ts), so files are not interchangeable.
const purpose = forPendrive ? 'export' : 'admin'
const fileName = forPendrive ? 'export-password.json' : 'admin-password.json'
console.log(forPendrive ? 'Contraseña de PENDRIVE' : 'Contraseña de ADMINISTRADOR')

const MIN_LENGTH = 6
// Must match createPasswordChecker in src/main/admin/adminPassword.ts.
const COST = { N: 2 ** 15, r: 8, p: 1 }

// Reads lines from stdin; on a terminal the typed characters are not echoed.
function askHidden(questions) {
  // Without a terminal (piped input) readline must not echo, or the password would be printed.
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: Boolean(process.stdin.isTTY)
  })
  if (process.stdin.isTTY) {
    rl._writeToOutput = (text) => {
      if (questions.some((q) => text.includes(q))) process.stdout.write(text)
    }
  }
  const answers = []
  return new Promise((resolve) => {
    const next = () => {
      if (answers.length === questions.length) {
        rl.close()
        process.stdout.write('\n')
        resolve(answers)
        return
      }
      rl.question(questions[answers.length], (answer) => {
        answers.push(answer)
        if (process.stdin.isTTY) process.stdout.write('\n')
        next()
      })
    }
    next()
  })
}

const [password, repeated] = await askHidden(['Contraseña: ', 'Repetila: '])
if (password !== repeated) {
  console.error('Las contraseñas no coinciden. No se generó nada.')
  process.exit(1)
}
if (!password || password.length < MIN_LENGTH) {
  console.error(`La contraseña tiene que tener al menos ${MIN_LENGTH} caracteres.`)
  process.exit(1)
}

const privateKey = createPrivateKey(readFileSync(privateKeyPath))
const salt = randomBytes(16)
const hash = scryptSync(password, salt, 32, { ...COST, maxmem: 256 * 1024 * 1024 })
const unsigned = {
  version: 1,
  salt: salt.toString('base64'),
  hash: hash.toString('base64'),
  ...COST
}
const payload = `ticketera-${purpose}-password:v${unsigned.version}:${unsigned.salt}:${unsigned.hash}:${unsigned.N}:${unsigned.r}:${unsigned.p}`
const signature = sign(null, Buffer.from(payload), privateKey).toString('base64url')

mkdirSync(targetDir, { recursive: true })
const target = join(targetDir, fileName)
writeFileSync(target, JSON.stringify({ ...unsigned, signature }, null, 2))
console.log(`Listo: ${target}`)
console.log('Copialo a %APPDATA%\\ticketera-fortin\\ en la PC de la caja.')
