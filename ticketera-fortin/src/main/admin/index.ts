import { app } from 'electron'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { performance } from 'perf_hooks'
import sequelize from '../database/db'
import { LICENSE_PUBLIC_KEY } from '../licensePublicKey'
import { createAdminGuard } from './adminGuard'
import { createPasswordChecker, PasswordCheck, PasswordPurpose } from './adminPassword'
import { createLockout } from './lockout'
import { createDbLockoutStore } from './lockoutStore'

// Written by tools/admin/set-password.mjs and copied here by the team.
export const adminPasswordPath = (): string => join(app.getPath('userData'), 'admin-password.json')
// Written by the same tool with --pendrive (spec 004).
export const exportPasswordPath = (): string =>
  join(app.getPath('userData'), 'export-password.json')

const readIfExists = (path: () => string) => (): string | null =>
  existsSync(path()) ? readFileSync(path(), 'utf8') : null

const checker = (
  path: () => string,
  purpose: PasswordPurpose
): ((password: string) => PasswordCheck) =>
  createPasswordChecker(LICENSE_PUBLIC_KEY, readIfExists(path), purpose)

// Movements, payment changes and product deletion (spec 002).
export const adminGuard = createAdminGuard(
  checker(adminPasswordPath, 'admin'),
  createLockout(createDbLockoutStore(sequelize, 'admin_lockout'), () => performance.now())
)

// Exporting a copy to a pendrive (spec 004), with its own lockout.
export const exportGuard = createAdminGuard(
  checker(exportPasswordPath, 'export'),
  createLockout(createDbLockoutStore(sequelize, 'export_lockout'), () => performance.now()),
  'de pendrive'
)
