// Pintu masuk Vercel: seluruh API Express jalan sebagai satu fungsi di proyek web ini (lihat vercel.json).
// Satu proyek = satu proxy di depan API, jadi req.ip = IP pembeli (dipakai batas percobaan login).
import { createApp } from '../../api/src/app.js'

export default createApp()
