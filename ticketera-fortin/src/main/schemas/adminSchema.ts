import { z } from 'zod'

// The password is checked by the admin guard; here it only has to be a string, so a missing one
// still reaches the guard and counts as a wrong attempt (spec 002, RF-2).
export const adminPasswordField = { adminPassword: z.string().max(200).optional() }
