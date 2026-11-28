import { createApp } from './app.js'
import { env } from './config/env.js'

createApp().listen(env.PORT, () => console.log(`API jalan di http://localhost:${env.PORT}/api/v1`))
