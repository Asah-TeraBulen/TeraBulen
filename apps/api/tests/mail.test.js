import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const transportSendMail = vi.fn()
const createTransport = vi.fn(() => ({ sendMail: transportSendMail }))
vi.mock('nodemailer', () => ({ default: { createTransport } }))

async function load(env = {}) {
  for (const k of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM']) vi.stubEnv(k, '')
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
  vi.resetModules()
  return (await import('../src/lib/mail.js')).sendMail
}

const smtp = { SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'toko@gmail.com', SMTP_PASS: 'x', MAIL_FROM: 'Tera Bulen <toko@gmail.com>' }
const msg = { to: 'a@b.co', subject: 's', text: 't' }

beforeEach(() => {
  transportSendMail.mockReset()
  createTransport.mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('dilewati bila SMTP_HOST kosong', async () => {
  const sendMail = await load()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  expect(await sendMail(msg)).toBe(false)
  expect(createTransport).not.toHaveBeenCalled()
})

test('dilewati bila to kosong', async () => {
  const sendMail = await load(smtp)
  vi.spyOn(console, 'log').mockImplementation(() => {})
  expect(await sendMail({ ...msg, to: null })).toBe(false)
  expect(transportSendMail).not.toHaveBeenCalled()
})

test('mengirim dengan from dari MAIL_FROM', async () => {
  const sendMail = await load(smtp)
  transportSendMail.mockResolvedValue({})
  expect(await sendMail(msg)).toBe(true)
  expect(transportSendMail).toHaveBeenCalledTimes(1)
  expect(transportSendMail).toHaveBeenCalledWith({ from: 'Tera Bulen <toko@gmail.com>', to: 'a@b.co', subject: 's', text: 't' })
})

test('sendMail tidak melempar saat transport gagal', async () => {
  const sendMail = await load(smtp)
  const err = vi.spyOn(console, 'error').mockImplementation(() => {})
  transportSendMail.mockRejectedValue(new Error('ECONNREFUSED'))
  expect(await sendMail(msg)).toBe(false)
  expect(err).toHaveBeenCalled()
})

test('sendMail menyerah setelah 10 detik bila SMTP menggantung', async () => {
  const sendMail = await load(smtp)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  transportSendMail.mockReturnValue(new Promise(() => {}))
  vi.useFakeTimers()
  const result = sendMail(msg)
  await vi.advanceTimersByTimeAsync(10000)
  expect(await result).toBe(false)
})
