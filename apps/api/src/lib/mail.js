import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

let transport

// Tidak pernah melempar: kegagalan email tidak boleh menggagalkan pesanan. Alamat penerima tidak dicetak ke log.
export async function sendMail({ to, subject, text }) {
  if (!env.SMTP_HOST || !to) {
    console.log('Email dilewati (SMTP belum diatur atau penerima kosong):', subject)
    return false
  }
  try {
    transport ??= nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    })
    // Batas total 10 dtk: timeout nodemailer per tahap bisa terus diperpanjang oleh server yang lambat tapi hidup.
    let timer
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), 10000)
    })
    try {
      await Promise.race([
        transport.sendMail({ from: env.MAIL_FROM ?? `Tera Bulen <${env.SMTP_USER}>`, to, subject, text }),
        limit,
      ])
    } finally {
      clearTimeout(timer)
    }
    return true
  } catch (err) {
    console.error('Email gagal dikirim:', subject, err.message)
    return false
  }
}
