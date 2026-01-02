import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import {
    KeyIcon,
    EyeIcon,
    EyeSlashIcon,
    CheckCircleIcon,
    ExclamationCircleIcon
} from '@heroicons/react/24/outline'

export default function ForceChangePasswordModal() {
    const { user, logout, refreshUser } = useAuth()
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showCurrentPassword, setShowCurrentPassword] = useState(true)
    const [showNewPassword, setShowNewPassword] = useState(true)
    const [showConfirmPassword, setShowConfirmPassword] = useState(true)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState(false)

    const mutation = useMutation({
        mutationFn: async () => {
            return api.post('/api/auth/change-password', {
                current_password: currentPassword,
                new_password: newPassword,
                confirm_password: confirmPassword
            })
        },
        onSuccess: async () => {
            setSuccess(true)
            // Atualizar user no store para remover flag
            await refreshUser()
            // Pequeno delay para mostrar mensagem de sucesso, depois recarrega
            setTimeout(() => {
                window.location.reload()
            }, 1500)
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao alterar senha')
        }
    })

    // Se não precisa trocar senha, não mostrar modal
    if (!user?.must_change_password) return null

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        setError('')

        if (newPassword.length < 6) {
            setError('A nova senha deve ter no mínimo 6 caracteres')
            return
        }
        if (newPassword.length > 20) {
            setError('A nova senha deve ter no máximo 20 caracteres')
            return
        }
        if (newPassword !== confirmPassword) {
            setError('As senhas não conferem')
            return
        }
        if (!/[a-zA-Z]/.test(newPassword)) {
            setError('A nova senha deve conter letras')
            return
        }
        if (!/\d/.test(newPassword)) {
            setError('A nova senha deve conter números')
            return
        }

        mutation.mutate()
    }

    const passwordsMatch = newPassword === confirmPassword && newPassword.length > 0

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4">
                    <div className="flex items-center gap-3 text-white">
                        <KeyIcon className="w-8 h-8" />
                        <div>
                            <h2 className="text-xl font-bold">Troca de Senha Obrigatória</h2>
                            <p className="text-amber-100 text-sm">Por segurança, altere sua senha</p>
                        </div>
                    </div>
                </div>

                {success ? (
                    <div className="p-8 text-center">
                        <CheckCircleIcon className="w-16 h-16 text-green-500 mx-auto mb-4" />
                        <h3 className="text-xl font-semibold text-green-600 mb-2">
                            Senha alterada com sucesso!
                        </h3>
                        <p className="text-gray-600">Aguarde, recarregando...</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        <div className="p-3 bg-blue-50 text-blue-700 text-sm rounded-lg">
                            Olá, <strong>{user?.name}</strong>! Esta é sua primeira entrada com a nova senha.
                            Por segurança, defina uma senha pessoal.
                        </div>

                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center gap-2">
                                <ExclamationCircleIcon className="w-5 h-5 flex-shrink-0" />
                                {error}
                            </div>
                        )}

                        {/* Senha Atual */}
                        <div className="form-group">
                            <label className="form-label">Senha Atual (recebida por email) *</label>
                            <div className="relative">
                                <input
                                    type={showCurrentPassword ? 'text' : 'password'}
                                    className="form-input pr-10 font-mono"
                                    value={currentPassword}
                                    onChange={e => setCurrentPassword(e.target.value)}
                                    placeholder="Digite a senha atual"
                                    required
                                    autoFocus
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showCurrentPassword ? (
                                        <EyeSlashIcon className="w-5 h-5" />
                                    ) : (
                                        <EyeIcon className="w-5 h-5" />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Nova Senha */}
                        <div className="form-group">
                            <label className="form-label">Nova Senha *</label>
                            <div className="relative">
                                <input
                                    type={showNewPassword ? 'text' : 'password'}
                                    className="form-input pr-10 font-mono"
                                    value={newPassword}
                                    onChange={e => setNewPassword(e.target.value)}
                                    placeholder="6 a 20 caracteres"
                                    required
                                    minLength={6}
                                    maxLength={20}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showNewPassword ? (
                                        <EyeSlashIcon className="w-5 h-5" />
                                    ) : (
                                        <EyeIcon className="w-5 h-5" />
                                    )}
                                </button>
                            </div>
                            {newPassword && (
                                <p className="text-xs text-gray-500 mt-1">{newPassword.length}/20 caracteres</p>
                            )}
                        </div>

                        {/* Confirmar Nova Senha */}
                        <div className="form-group">
                            <label className="form-label">Confirmar Nova Senha *</label>
                            <div className="relative">
                                <input
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    className={`form-input pr-10 font-mono ${confirmPassword && (passwordsMatch ? 'border-green-500' : 'border-red-500')
                                        }`}
                                    value={confirmPassword}
                                    onChange={e => setConfirmPassword(e.target.value)}
                                    placeholder="Repita a nova senha"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showConfirmPassword ? (
                                        <EyeSlashIcon className="w-5 h-5" />
                                    ) : (
                                        <EyeIcon className="w-5 h-5" />
                                    )}
                                </button>
                            </div>
                            {confirmPassword && (
                                <p className={`text-xs mt-1 ${passwordsMatch ? 'text-green-600' : 'text-red-600'}`}>
                                    {passwordsMatch ? '✓ Senhas conferem' : '✗ Senhas não conferem'}
                                </p>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="flex gap-3 pt-4 border-t">
                            <button
                                type="button"
                                onClick={logout}
                                className="btn btn-secondary flex-1"
                            >
                                Sair
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary flex-1"
                                disabled={mutation.isPending || !passwordsMatch}
                            >
                                {mutation.isPending ? 'Salvando...' : 'Alterar Senha'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    )
}
