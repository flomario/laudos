import axios from 'axios'
import { useAuth } from '../stores/auth'

const api = axios.create({
    baseURL: '',
    timeout: 30000,
    headers: {
        'Content-Type': 'application/json',
    },
})

// Interceptor para refresh token
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config

        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true

            try {
                await useAuth.getState().refreshAuth()
                const { accessToken } = useAuth.getState()

                if (accessToken) {
                    originalRequest.headers['Authorization'] = `Bearer ${accessToken}`
                    return api(originalRequest)
                }
            } catch {
                useAuth.getState().logout()
            }
        }

        return Promise.reject(error)
    }
)

export default api
