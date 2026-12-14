export class AppError extends Error {
  constructor(status, code, message, field, details) {
    super(message)
    this.status = status
    this.code = code
    this.field = field
    this.details = details
  }
}

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'Alamat API tidak ditemukan.'))
}

const PG_VALIDATION = {
  '22003': 'Angka terlalu besar.',
  '22021': 'Teks mengandung karakter yang tidak diizinkan.',
  '22P05': 'Teks mengandung karakter yang tidak diizinkan.',
  '22P02': 'Format data tidak valid.',
}

// Envelope {error: {code, message, field?, details?}}. Error tak terduga tidak membocorkan stack.
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    const error = { code: err.code, message: err.message }
    if (err.field !== undefined) error.field = err.field
    if (err.details !== undefined) error.details = err.details
    return res.status(err.status).json({ error })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(422).json({ error: { code: 'VALIDATION_ERROR', message: 'Format data tidak valid.' } })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'VALIDATION_ERROR', message: 'Data yang dikirim terlalu besar.' } })
  }
  if (PG_VALIDATION[err.code]) {
    return res.status(422).json({ error: { code: 'VALIDATION_ERROR', message: PG_VALIDATION[err.code] } })
  }
  console.error(err)
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Terjadi gangguan di server. Coba lagi.' } })
}
