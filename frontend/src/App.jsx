import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider, useAuth } from './context/AuthContext'
import ActivityLogsPage from './pages/ActivityLogsPage'
import CandidateDetailPage from './pages/CandidateDetailPage'
import CandidateFormPage from './pages/CandidateFormPage'
import CandidatesPage from './pages/CandidatesPage'
import CategoriesSkillsPage from './pages/CategoriesSkillsPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import RequirementsPage from './pages/RequirementsPage'
import ResumeManagementPage from './pages/ResumeManagementPage'
import SearchWorkspacePage from './pages/SearchWorkspacePage'
import SettingsPage from './pages/SettingsPage'
import UsersPage from './pages/UsersPage'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="candidates" element={<CandidatesPage />} />
            <Route path="candidates/new" element={<CandidateFormPage />} />
            <Route path="candidates/:id" element={<CandidateDetailPage />} />
            <Route path="candidates/:id/edit" element={<CandidateFormPage />} />
            <Route path="resumes" element={<ResumeManagementPage />} />
            <Route path="search" element={<SearchWorkspacePage />} />
            <Route path="requirements" element={<RequirementsPage />} />
            <Route path="categories" element={<CategoriesSkillsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="activity-logs" element={<ActivityLogsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
