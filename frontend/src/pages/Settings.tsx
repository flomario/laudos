import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import {
    PencilSquareIcon,
    CloudIcon,
    CheckCircleIcon,
    ExclamationTriangleIcon
} from '@heroicons/react/24/outline'

interface GoogleDriveSettings {
    client_id: string | null
    client_secret: string | null
    refresh_token: string | null
    folder_id: string | null
    is_configured: boolean
}

export default function Settings() {
    const { user } = useAuth()

    const isSuper = user?.user_type === 'super'

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>
                    <p className="text-gray-500">Configurações do sistema</p>
                </div>
            </div>

            {/* Google Drive Settings - Only Super */}
            {isSuper && <GoogleDriveSettingsCard />}
        </div>
    )
}


// Google Drive Settings Card Component
function GoogleDriveSettingsCard() {
    const queryClient = useQueryClient()
    const [formData, setFormData] = useState({
        client_id: '',
        client_secret: '',
        refresh_token: '',
        folder_id: ''
    })
    const [testResult, setTestResult] = useState<{ status: string; message: string } | null>(null)
    const [isEditing, setIsEditing] = useState(false)

    // Buscar configurações
    const { data: driveSettings, isLoading } = useQuery<GoogleDriveSettings>({
        queryKey: ['google-drive-settings'],
        queryFn: async () => {
            const response = await api.get('/api/settings/google-drive/credentials')
            return response.data
        }
    })

    // Atualizar formulário quando carregar
    useEffect(() => {
        if (driveSettings) {
            setFormData({
                client_id: driveSettings.client_id || '',
                client_secret: driveSettings.client_secret || '',
                refresh_token: driveSettings.refresh_token || '',
                folder_id: driveSettings.folder_id || ''
            })
        }
    }, [driveSettings])

    // Mutation para salvar
    const saveMutation = useMutation({
        mutationFn: async (data: typeof formData) => {
            return api.put('/api/settings/google-drive/credentials', data)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['google-drive-settings'] })
            setIsEditing(false)
            setTestResult({ status: 'success', message: 'Credenciais salvas!' })
        },
        onError: (err: any) => {
            setTestResult({
                status: 'error',
                message: err.response?.data?.detail || 'Erro ao salvar'
            })
        }
    })

    // Testar conexão
    const testMutation = useMutation({
        mutationFn: async () => {
            const response = await api.get('/api/settings/google-drive/test')
            return response.data
        },
        onSuccess: (data) => {
            setTestResult(data)
        },
        onError: (err: any) => {
            setTestResult({
                status: 'error',
                message: err.response?.data?.detail || 'Erro ao testar'
            })
        }
    })

    const handleEdit = () => {
        setFormData({
            client_id: driveSettings?.client_id || '',
            client_secret: driveSettings?.client_secret || '',
            refresh_token: driveSettings?.refresh_token || '',
            folder_id: driveSettings?.folder_id || ''
        })
        setIsEditing(true)
        setTestResult(null)
    }

    const handleSave = () => {
        saveMutation.mutate(formData)
    }

    const handleCancel = () => {
        setIsEditing(false)
        setTestResult(null)
    }

    if (isLoading) {
        return (
            <div className="card mt-6">
                <div className="skeleton h-48 w-full rounded" />
            </div>
        )
    }

    return (
        <div className="card mt-6">
            <div className="card-header flex items-center justify-between">
                <h2 className="card-title flex items-center gap-2">
                    <CloudIcon className="w-5 h-5 text-blue-500" />
                    Google Drive
                    {driveSettings?.is_configured ? (
                        <span className="badge badge-success text-xs">Configurado</span>
                    ) : (
                        <span className="badge badge-warning text-xs">Não configurado</span>
                    )}
                </h2>
                {!isEditing && (
                    <button onClick={handleEdit} className="btn btn-secondary btn-sm">
                        <PencilSquareIcon className="w-4 h-4" />
                        Editar
                    </button>
                )}
            </div>

            {/* Status Message */}
            {testResult && (
                <div className={`mx-4 mb-4 p-3 rounded-lg flex items-center gap-2 ${testResult.status === 'success'
                    ? 'bg-green-50 text-green-700'
                    : 'bg-red-50 text-red-700'
                    }`}>
                    {testResult.status === 'success'
                        ? <CheckCircleIcon className="w-5 h-5" />
                        : <ExclamationTriangleIcon className="w-5 h-5" />
                    }
                    {testResult.message}
                </div>
            )}

            <div className="space-y-4 px-4 pb-4">
                {/* Client ID */}
                <div className="form-group">
                    <label className="form-label">Client ID</label>
                    {isEditing ? (
                        <textarea
                            className="form-input font-mono text-sm resize-none"
                            rows={2}
                            value={formData.client_id}
                            onChange={e => setFormData({ ...formData, client_id: e.target.value })}
                            style={{ wordBreak: 'break-all' }}
                        />
                    ) : (
                        <div className="p-3 bg-gray-50 rounded-lg font-mono text-sm break-all">
                            {driveSettings?.client_id || <span className="text-gray-400">Não configurado</span>}
                        </div>
                    )}
                </div>

                {/* Client Secret */}
                <div className="form-group">
                    <label className="form-label">Client Secret</label>
                    {isEditing ? (
                        <textarea
                            className="form-input font-mono text-sm resize-none"
                            rows={2}
                            value={formData.client_secret}
                            onChange={e => setFormData({ ...formData, client_secret: e.target.value })}
                            style={{ wordBreak: 'break-all' }}
                        />
                    ) : (
                        <div className="p-3 bg-gray-50 rounded-lg font-mono text-sm break-all">
                            {driveSettings?.client_secret || <span className="text-gray-400">Não configurado</span>}
                        </div>
                    )}
                </div>

                {/* Refresh Token */}
                <div className="form-group">
                    <label className="form-label">
                        Refresh Token
                        <span className="text-xs text-gray-400 ml-2">(pode expirar)</span>
                    </label>
                    {isEditing ? (
                        <textarea
                            className="form-input font-mono text-sm resize-none"
                            rows={3}
                            value={formData.refresh_token}
                            onChange={e => setFormData({ ...formData, refresh_token: e.target.value })}
                            style={{ wordBreak: 'break-all' }}
                        />
                    ) : (
                        <div className="p-3 bg-gray-50 rounded-lg font-mono text-sm break-all">
                            {driveSettings?.refresh_token || <span className="text-gray-400">Não configurado</span>}
                        </div>
                    )}
                </div>

                {/* Folder ID */}
                <div className="form-group">
                    <label className="form-label">Folder ID</label>
                    {isEditing ? (
                        <textarea
                            className="form-input font-mono text-sm resize-none"
                            rows={1}
                            value={formData.folder_id}
                            onChange={e => setFormData({ ...formData, folder_id: e.target.value })}
                            style={{ wordBreak: 'break-all' }}
                        />
                    ) : (
                        <div className="p-3 bg-gray-50 rounded-lg font-mono text-sm break-all">
                            {driveSettings?.folder_id || <span className="text-gray-400">Não configurado</span>}
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-4 border-t">
                    {isEditing ? (
                        <>
                            <button
                                onClick={handleCancel}
                                className="btn btn-secondary"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleSave}
                                className="btn btn-primary"
                                disabled={saveMutation.isPending}
                            >
                                {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
                            </button>
                        </>
                    ) : (
                        <button
                            onClick={() => testMutation.mutate()}
                            className="btn btn-secondary"
                            disabled={testMutation.isPending || !driveSettings?.is_configured}
                        >
                            {testMutation.isPending ? 'Testando...' : 'Testar Conexão'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
