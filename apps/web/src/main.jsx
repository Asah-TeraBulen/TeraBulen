import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import './styles.css'
import Layout from './components/Layout.jsx'
import EmptyState from './components/EmptyState.jsx'
import { ToastProvider } from './components/ui.jsx'
import Home from './pages/Home.jsx'
import Catalog from './pages/Catalog.jsx'

function NotFound() {
  return (
    <div className="page py-10">
      <EmptyState title="Halaman ini belum tersedia." hint="Kembali ke Beranda untuk mulai belanja.">
        <Link to="/" className="btn-secondary">
          Ke Beranda
        </Link>
      </EmptyState>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="katalog" element={<Catalog />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  </StrictMode>,
)
