import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import {
    PlusIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon,
    Cog6ToothIcon
} from '@heroicons/react/24/outline'

interface Setting {
    id: number
    key: string
    value: string
    description: string | null
    clinic_id: number | null
    created_at: string
}

export default function Settings() {
    const [showModal, setShowModal] = useState(false)
    const [editingSetting, setEditingSetting] = useState<Setting | null>(null)

    const { user } = useAuth()
    const queryClient = useQueryClient()

    const { data: settings, isLoading } = useQuery<Setting[]>({
        queryKey: ['settings'],
        queryFn: async () => {
            const response = await api.get('/api/settings')
            return response.data
        }
    })

    const deleteMutation = useMutation({
        mutationFn: (key: string) => api.delete(`/api/settings/${key}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['settings'] })
        }
    })

    const handleDelete = (setting: Setting) => {
        if (confirm(`Deseja realmente excluir a configuração "${setting.key}"?`)) {
            deleteMutation.mutate(setting.key)
        }
    }

    const handleEdit = (setting: Setting) => {
        setEditingSetting(setting)
        setShowModal(true)
    }

    const handleNew = () => {
        setEditingSetting(null)
        setShowModal(true)
    }

    const isSuper = user?.user_type === 'super'

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>
                    <p className="text-gray-500">Configurações do sistema</p>
                </div>
                {isSuper && (
                    <button onClick={handleNew} className="btn btn-primary">
                        <PlusIcon className="w-5 h-5" />
                        Nova Configuração
                    </button>
                )}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* System Settings */}
                <div className="card">
                    <div className="card-header">
                        <h2 className="card-title flex items-center gap-2">
                            <Cog6ToothIcon className="w-5 h-5 text-gray-400" />
                            Configurações do Sistema
                        </h2>
                    </div>

                    {isLoading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="skeleton h-12 w-full rounded" />
                            ))}
                        </div>
                    ) : settings?.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center py-8">
                            Nenhuma configuração encontrada
                        </p>
                    ) : (
                        <div className="divide-y">
                            {settings?.map(setting => (
                                <div key={setting.id} className="py-3 flex items-start justify-between">
                                    <div>
                                        <p className="font-medium text-gray-900 font-mono text-sm">
                                            {setting.key}
                                            {setting.clinic_id && (
                                                <span className="ml-2 badge badge-info">Override</span>
                                            )}
                                        </p>
                                        <p className="text-sm text-gray-600 mt-1">{setting.value}</p>
                                        {setting.description && (
                                            <p className="text-xs text-gray-400 mt-1">{setting.description}</p>
                                        )}
                                    </div>
                                    <div className="flex gap-1">
                                        <button
                                            onClick={() => handleEdit(setting)}
                                            className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded"
                                        >
                                            <PencilSquareIcon className="w-4 h-4" />
                                        </button>
                                        {isSuper && !setting.clinic_id && (
                                            <button
                                                onClick={() => handleDelete(setting)}
                                                className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                                            >
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* User Profile */}
                <div className="card">
                    <div className="card-header">
                        <h2 className="card-title">Meu Perfil</h2>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="form-label">Nome</label>
                            <input
                                type="text"
                                className="form-input"
                                value={user?.name || ''}
                                disabled
                            />
                        </div>
                        <div>
                            <label className="form-label">Email</label>
                            <input
                                type="email"
                                className="form-input"
                                value={user?.email || ''}
                                disabled
                            />
                        </div>
                        <div>
                            <label className="form-label">Tipo de Usuário</label>
                            <input
                                type="text"
                                className="form-input capitalize"
                                value={user?.user_type || ''}
                                disabled
                            />
                        </div>

                        <div className="pt-4 border-t">
                            <button className="btn btn-secondary">
                                Alterar Senha
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal */}
            {showModal && (
                <SettingModal
                    setting={editingSetting}
                    isSuper={isSuper}
                    onClose={() => setShowModal(false)}
                />
            )}
        </div>
    )
}

// Modal Component
function SettingModal({
    setting,
    isSuper,
    onClose
}: {
    setting: Setting | null
    isSuper: boolean
    onClose: () => void
}) {
    const [formData, setFormData] = useState({
        key: setting?.key || '',
        value: setting?.value || '',
        description: setting?.description || '',
    })
    const [error, setError] = useState('')

    const queryClient = useQueryClient()

    const mutation = useMutation({
        mutationFn: async (data: typeof formData) => {
            if (setting) {
                return api.put(`/api/settings/${setting.key}`, {
                    value: data.value,
                    description: data.description
                })
            }
            return api.post('/api/settings', data)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['settings'] })
            onClose()
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar')
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        mutation.mutate(formData)
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">
                        {setting ? 'Editar Configuração' : 'Nova Configuração'}
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body space-y-4">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                                {error}
                            </div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Chave (Key) *</label>
                            <input
                                type="text"
                                className="form-input font-mono"
                                value={formData.key}
                                onChange={e => setFormData({ ...formData, key: e.target.value })}
                                disabled={!!setting}
                                required
                                placeholder="ex: app.timezone"
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">Valor *</label>
                            <input
                                type="text"
                                className="form-input"
                                value={formData.value}
                                onChange={e => setFormData({ ...formData, value: e.target.value })}
                                required
                            />
                        </div>

                        {isSuper && (
                            <div className="form-group">
                                <label className="form-label">Descrição</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="Descrição da configuração"
                                />
                            </div>
                        )}
                    </div>

                    <div className="modal-footer">
                        <button type="button" onClick={onClose} className="btn btn-secondary">
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={mutation.isPending}
                        >
                            {mutation.isPending ? 'Salvando...' : 'Salvar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
