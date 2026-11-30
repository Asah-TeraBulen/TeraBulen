import express from 'express'
import { requireAuth, requireOwner } from '../middlewares/auth.js'

// Semua rute /admin/* melewati pengecekan ini; tambahkan endpoint pemilik di bawahnya.
export const adminRoutes = express.Router()
adminRoutes.use(requireAuth, requireOwner)
