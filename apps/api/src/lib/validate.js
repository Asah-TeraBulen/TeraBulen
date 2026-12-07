import { z } from 'zod'
import { AppError } from './errors.js'

// Batas aman integer JS & PostgreSQL bigint agar ID di luar jangkauan ditolak sebagai 422, bukan 500.
export const positiveId = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER)
export const idParams = validate(z.object({ id: positiveId }), 'params')

// Hasil parse menggantikan req[where], jadi route menerima nilai yang sudah di-coerce/default.
// Express 5: req.query hanya getter, jadi ditimpa lewat defineProperty.
export function validate(schema, where = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[where] ?? {})
    if (!result.success) {
      const issue = result.error.issues[0]
      const field = issue.path.length ? issue.path.join('.') : undefined
      return next(new AppError(422, 'VALIDATION_ERROR', 'Data belum benar. Periksa isian yang ditandai.', field))
    }
    Object.defineProperty(req, where, { value: result.data, writable: true, enumerable: true, configurable: true })
    next()
  }
}
