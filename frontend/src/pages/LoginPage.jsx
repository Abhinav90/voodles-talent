import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('admin@voodles.com')
  const [password, setPassword] = useState('Admin@123')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Please check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (e, p) => {
    setEmail(e)
    setPassword(p)
  }

  return (
    <div className="min-h-screen bg-forest-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-cream-50 border border-cream-200 rounded-2xl shadow-xl p-8">
        <div className="flex items-center gap-3.5 mb-6">
          <img
            src="/logo.png"
            alt="voodles talent"
            className="w-14 h-14 object-contain rounded-xl bg-forest-900 p-1.5 shadow-sm shrink-0"
          />
          <div>
            <h1 className="text-xl font-bold text-forest-900">voodles talent</h1>
            <p className="text-xs text-forest-600">Talent Repository & Resource Augmentation</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-forest-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-forest-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-forest-700 hover:bg-forest-800 text-cream-50 font-medium rounded-lg text-sm transition-colors disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-cream-200">
          <p className="text-xs text-slate-500 mb-2 font-medium">Quick Demo Accounts:</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('admin@voodles.com', 'Admin@123')}
              className="px-2 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => fillDemo('recruiter@voodles.com', 'Recruiter@123')}
              className="px-2 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium"
            >
              Recruiter
            </button>
            <button
              type="button"
              onClick={() => fillDemo('bd@voodles.com', 'Manager@123')}
              className="px-2 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-medium"
            >
              BD / RM
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
