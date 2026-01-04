import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../services/api'

interface User {
    id: number
    name: string
    username: string
    email: string
    user_type: string
    clinic_id: number | null
    clinic_name: string | null
    is_active: boolean
    must_change_password: boolean
}

interface AuthState {
    user: User | null
    accessToken: string | null
    refreshToken: string | null
    isAuthenticated: boolean
    login: (username: string, password: string) => Promise<void>
    logout: () => void
    refreshAuth: () => Promise<void>
    refreshUser: () => Promise<void>
}

export const useAuth = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,

            login: async (username: string, password: string) => {
                // Login via form data (OAuth2)
                const formData = new FormData()
                formData.append('username', username)
                formData.append('password', password)

                const response = await api.post('/api/auth/login', formData, {
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
                })

                const { access_token, refresh_token } = response.data

                // Get user data
                api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`
                const userResponse = await api.get('/api/auth/me')

                set({
                    user: userResponse.data,
                    accessToken: access_token,
                    refreshToken: refresh_token,
                    isAuthenticated: true,
                })
            },

            logout: () => {
                delete api.defaults.headers.common['Authorization']
                set({
                    user: null,
                    accessToken: null,
                    refreshToken: null,
                    isAuthenticated: false,
                })
            },

            refreshAuth: async () => {
                const { refreshToken } = get()
                if (!refreshToken) {
                    get().logout()
                    return
                }

                try {
                    const response = await api.post('/api/auth/refresh', {
                        refresh_token: refreshToken
                    })

                    const { access_token, refresh_token } = response.data

                    api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`

                    set({
                        accessToken: access_token,
                        refreshToken: refresh_token,
                    })
                } catch {
                    get().logout()
                }
            },

            refreshUser: async () => {
                try {
                    const userResponse = await api.get('/api/auth/me')
                    set({ user: userResponse.data })
                } catch {
                    // Se falhar, não faz nada - mantém user atual
                }
            },
        }),
        {
            name: 'auth-storage',
            partialize: (state) => ({
                user: state.user,
                accessToken: state.accessToken,
                refreshToken: state.refreshToken,
                isAuthenticated: state.isAuthenticated,
            }),
        }
    )
)

// Initialize auth header on app load
const { accessToken } = useAuth.getState()
if (accessToken) {
    api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`
}
