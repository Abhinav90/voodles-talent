import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bell,
  Briefcase,
  Database,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Tags,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [globalQuery, setGlobalQuery] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/candidates', label: 'Candidates', icon: Database },
    { to: '/candidates/new', label: 'Add Candidate', icon: UserPlus, hideIf: !user?.permissions?.can_modify_candidates },
    { to: '/resumes', label: 'Resume Management', icon: FileUp },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/requirements', label: 'Requirements', icon: Briefcase },
    { to: '/categories', label: 'Categories & Skills', icon: Tags },
    { to: '/users', label: 'Users', icon: Users, adminOnly: true },
    { to: '/activity-logs', label: 'Activity Logs', icon: Activity },
    { to: '/settings', label: 'Settings', icon: Settings },
  ].filter((item) => {
    if (item.adminOnly && user?.role !== 'admin') return false
    if (item.hideIf) return false
    return true
  })

  const handleGlobalSearch = (e) => {
    e.preventDefault()
    if (globalQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(globalQuery.trim())}`)
    }
  }

  return (
    <div className="min-h-screen flex bg-cream-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-forest-900/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-forest-900 text-cream-100 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-forest-800">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="voodles talent"
              className="w-11 h-11 object-contain rounded-lg bg-forest-800/80 p-1 shrink-0"
            />
            <div>
              <div className="text-sm font-semibold tracking-tight text-cream-50">voodles talent</div>
              <div className="text-[11px] text-forest-200">Resource Augmentation</div>
            </div>
          </div>
          <button className="lg:hidden text-forest-200 hover:text-white" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-cream-100 text-forest-900 shadow-sm'
                      : 'text-cream-100/80 hover:bg-forest-800 hover:text-cream-50'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="p-4 border-t border-forest-800 text-xs text-forest-200">
          <div className="font-medium text-cream-50">{user?.name}</div>
          <div className="capitalize">{user?.role?.replace('_', ' ')}</div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-cream-100/80 backdrop-blur border-b border-cream-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-forest-800 hover:bg-cream-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <form onSubmit={handleGlobalSearch} className="relative flex-1">
              <Search className="w-4 h-4 text-forest-600/70 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Global search: role, skills, experience, salary, or name..."
                className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-cream-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-forest-600"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/candidates?profile_filter=unverified_availability')}
              title="Profiles needing availability confirmation"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 relative"
            >
              <Bell className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-medium text-slate-800">{user?.name}</span>
              <span className="text-xs text-slate-500 capitalize">{user?.role?.replace('_', ' ')}</span>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
