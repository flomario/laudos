import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './stores/auth'
import Layout from './components/Layout'
import ForceChangePasswordModal from './components/ForceChangePasswordModal'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Laudos from './pages/Laudos'
import Animals from './pages/Animals'
import Tutors from './pages/Tutors'
import Users from './pages/Users'
import Clinics from './pages/Clinics'
import Settings from './pages/Settings'

// Protected Route wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated } = useAuth()

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />
    }

    return <>{children}</>
}

function App() {
    return (
        <>
            {/* Modal de troca de senha obrigatória */}
            <ForceChangePasswordModal />

            <Routes>
                {/* Public routes */}
                <Route path="/login" element={<Login />} />

                {/* Protected routes */}
                <Route path="/" element={
                    <ProtectedRoute>
                        <Layout />
                    </ProtectedRoute>
                }>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="laudos" element={<Laudos />} />
                    <Route path="animals" element={<Animals />} />
                    <Route path="tutors" element={<Tutors />} />
                    <Route path="users" element={<Users />} />
                    <Route path="clinics" element={<Clinics />} />
                    <Route path="settings" element={<Settings />} />
                </Route>

                {/* Catch all */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </>
    )
}

export default App

