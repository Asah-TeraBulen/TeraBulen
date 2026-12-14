import { createApp } from './app.js'
import { env } from './config/env.js'

import { expireOverdue } from './services/orders.js'

createApp().listen(env.PORT, () => console.log(`API jalan di http://localhost:${env.PORT}/api/v1`))

// Stok pesanan yang tidak dibayar dikembalikan walau tidak ada yang membuka halaman pesanan.
const expire = () => expireOverdue({ force: true }).catch((err) => console.error('Ekspirasi pesanan gagal:', err.message))
expire()
setInterval(expire, 60_000)
