import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../stores/auth'
import api from '../services/api'

export default function Login() {
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    // Estados para "Esqueceu a senha?"
    const [showForgotPassword, setShowForgotPassword] = useState(false)
    const [forgotEmail, setForgotEmail] = useState('')
    const [forgotLoading, setForgotLoading] = useState(false)
    const [forgotSuccess, setForgotSuccess] = useState(false)
    const [forgotError, setForgotError] = useState('')

    const { login } = useAuth()
    const navigate = useNavigate()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            await login(username, password)
            navigate('/dashboard')
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Erro ao fazer login')
        } finally {
            setLoading(false)
        }
    }

    const handleForgotPassword = async (e: React.FormEvent) => {
        e.preventDefault()
        setForgotError('')
        setForgotLoading(true)

        try {
            await api.post(`/api/auth/forgot-password?email=${encodeURIComponent(forgotEmail)}`)
            setForgotSuccess(true)
        } catch (err: any) {
            setForgotError(err.response?.data?.detail || 'Erro ao solicitar recuperação de senha')
        } finally {
            setForgotLoading(false)
        }
    }

    const handleBackToLogin = () => {
        setShowForgotPassword(false)
        setForgotEmail('')
        setForgotSuccess(false)
        setForgotError('')
    }

    return (
        <div className="min-h-screen flex">
            {/* Left side - Form */}
            <div className="flex-1 flex items-center justify-center px-8">
                <div className="w-full max-w-md">
                    {/* Logo */}
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center gap-3">
                            <div className="w-12 h-12 bg-primary-600 rounded-xl flex items-center justify-center">
                                <span className="text-white font-bold text-2xl">L</span>
                            </div>
                            <div className="text-left">
                                <h1 className="text-2xl font-bold text-gray-900">Laudsis</h1>
                                <p className="text-sm text-gray-500">Sistema de Laudos Veterinários</p>
                            </div>
                        </div>
                    </div>

                    <div className="card">
                        {showForgotPassword ? (
                            // Formulário de Recuperação de Senha
                            <>
                                <h2 className="text-xl font-semibold text-gray-900 mb-2">Recuperar Senha</h2>
                                <p className="text-sm text-gray-600 mb-6">
                                    Digite seu email cadastrado para receber uma senha temporária.
                                </p>

                                {forgotSuccess ? (
                                    <div className="text-center py-4">
                                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <h3 className="text-lg font-medium text-green-600 mb-2">Email Enviado!</h3>
                                        <p className="text-gray-600 text-sm mb-6">
                                            Se o email estiver cadastrado, você receberá uma senha temporária em instantes.
                                        </p>
                                        <button
                                            onClick={handleBackToLogin}
                                            className="btn btn-primary w-full"
                                        >
                                            Voltar ao Login
                                        </button>
                                    </div>
                                ) : (
                                    <form onSubmit={handleForgotPassword}>
                                        {forgotError && (
                                            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                                                {forgotError}
                                            </div>
                                        )}

                                        <div className="form-group">
                                            <label htmlFor="forgotEmail" className="form-label">Email</label>
                                            <input
                                                id="forgotEmail"
                                                type="email"
                                                className="form-input"
                                                value={forgotEmail}
                                                onChange={(e) => setForgotEmail(e.target.value)}
                                                placeholder="Digite seu email cadastrado"
                                                required
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            className="btn btn-primary w-full mb-4"
                                            disabled={forgotLoading}
                                        >
                                            {forgotLoading ? (
                                                <>
                                                    <div className="loading-spinner w-5 h-5"></div>
                                                    Enviando...
                                                </>
                                            ) : (
                                                'Enviar Senha Temporária'
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleBackToLogin}
                                            className="btn btn-secondary w-full"
                                        >
                                            Voltar ao Login
                                        </button>
                                    </form>
                                )}
                            </>
                        ) : (
                            // Formulário de Login
                            <>
                                <h2 className="text-xl font-semibold text-gray-900 mb-6">Entrar na sua conta</h2>

                                {error && (
                                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                                        {error}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit}>
                                    <div className="form-group">
                                        <label htmlFor="username" className="form-label">Usuário ou Email</label>
                                        <input
                                            id="username"
                                            type="text"
                                            className="form-input"
                                            value={username}
                                            onChange={(e) => setUsername(e.target.value)}
                                            placeholder="Digite seu usuário ou email"
                                            required
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="password" className="form-label">Senha</label>
                                        <input
                                            id="password"
                                            type="password"
                                            className="form-input"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Digite sua senha"
                                            required
                                        />
                                    </div>

                                    <div className="flex items-center justify-between mb-6">
                                        <label className="flex items-center gap-2 text-sm">
                                            <input type="checkbox" className="rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
                                            <span className="text-gray-600">Lembrar-me</span>
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setShowForgotPassword(true)}
                                            className="text-sm text-primary-600 hover:text-primary-700"
                                        >
                                            Esqueceu a senha?
                                        </button>
                                    </div>

                                    <button
                                        type="submit"
                                        className="btn btn-primary w-full"
                                        disabled={loading}
                                    >
                                        {loading ? (
                                            <>
                                                <div className="loading-spinner w-5 h-5"></div>
                                                Entrando...
                                            </>
                                        ) : (
                                            'Entrar'
                                        )}
                                    </button>
                                </form>
                            </>
                        )}
                    </div>

                    <p className="text-center text-sm text-gray-500 mt-6">
                        © 2025 Laudsis. Todos os direitos reservados.
                    </p>
                </div>
            </div>

            {/* Right side - Hero */}
            <div className="hidden lg:flex flex-1 bg-gradient-to-br from-primary-600 to-primary-800 items-center justify-center p-12">
                <div className="text-center text-white max-w-lg">
                    <h2 className="text-4xl font-bold mb-4">
                        Laudos Veterinários Digitais
                    </h2>
                    <p className="text-primary-100 text-lg mb-8">
                        Sistema completo para gestão de laudos radiológicos e de diagnóstico por imagem veterinário.
                    </p>
                    <div className="grid grid-cols-2 gap-4 text-left">
                        <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
                            <div className="text-3xl font-bold mb-1">100%</div>
                            <div className="text-primary-100 text-sm">Digital</div>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
                            <div className="text-3xl font-bold mb-1">24/7</div>
                            <div className="text-primary-100 text-sm">Disponível</div>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
                            <div className="text-3xl font-bold mb-1">DICOM</div>
                            <div className="text-primary-100 text-sm">Suporte</div>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
                            <div className="text-3xl font-bold mb-1">Multi</div>
                            <div className="text-primary-100 text-sm">Clínicas</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

