import { useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

export default function App() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch(`${API_URL}/health`, {
      headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then(setHealth)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <span className="inline-block rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
          Arquitectura Desacoplada · React + Laravel + PostgreSQL
        </span>
        <h1 className="mt-4 text-2xl font-bold text-white">
          SaaS de Procesamiento de Pedidos
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Plataforma multitenant para tiendas de tecnología y electrónica.
        </p>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm">
          <div className="font-semibold text-slate-300">Estado de la API</div>
          {error && (
            <p className="mt-2 text-rose-400">Sin conexión con el backend: {error}</p>
          )}
          {!error && !health && (
            <p className="mt-2 text-slate-400">Verificando conexión...</p>
          )}
          {health && (
            <dl className="mt-3 space-y-1 text-slate-300">
              <div className="flex justify-between">
                <dt className="text-slate-500">Servicio:</dt>
                <dd className="font-medium text-emerald-400">{health.status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Base de datos:</dt>
                <dd className="font-medium text-emerald-400">{health.database}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Entorno:</dt>
                <dd className="font-mono text-xs text-slate-300">{health.app}</dd>
              </div>
            </dl>
          )}
        </div>
      </section>
    </main>
  )
}
