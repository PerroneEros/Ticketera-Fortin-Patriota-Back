import { app } from 'electron'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { performance } from 'perf_hooks'
import sequelize from '../database/db'
import { LICENSE_PUBLIC_KEY } from '../licensePublicKey'
import { createAdminGuard } from './adminGuard'
import { createPasswordChecker } from './adminPassword'
import { createLockout } from './lockout'
import { createDbLockoutStore } from './lockoutStore'

// Written by tools/admin/set-password.mjs and copied here by the team.
export const adminPasswordPath = (): string => join(app.getPath('userData'), 'admin-password.json')

export const adminGuard = createAdminGuard(
  createPasswordChecker(LICENSE_PUBLIC_KEY, () =>
    existsSync(adminPasswordPath()) ? readFileSync(adminPasswordPath(), 'utf8') : null
  ),
  createLockout(createDbLockoutStore(sequelize), () => performance.now())
)
