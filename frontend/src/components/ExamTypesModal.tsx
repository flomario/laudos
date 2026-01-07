import { useState } from 'react'
import { XMarkIcon, TrashIcon } from '@heroicons/react/24/outline'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'

interface ExamTypesModalProps {
    onClose: () => void
}

interface ExamType {
    id: number
    name: string
    is_active: boolean
}

export default function ExamTypesModal({ onClose }: ExamTypesModalProps) {
    const queryClient = useQueryClient()
    const [showNewModal, setShowNewModal] = useState(false)
    const [changes, setChanges] = useState<Record<number, boolean>>({})
    const [isSaving, setIsSaving] = useState(false)

    // Buscar tipos de exame (incluindo inativos)
    const { data: examTypes, isLoading, refetch } = useQuery<ExamType[]>({
        queryKey: ['exam-types-all'],
        queryFn: async () => {
            const response = await api.get('/api/exam-types?include_inactive=true')
            return response.data
        }
    })

    // Mutation para atualizar status
    const updateMutation = useMutation({
        mutationFn: async ({ id, is_active }: { id: number; is_active: boolean }) => {
            return api.put(`/api/exam-types/${id}`, { is_active })
        }
    })

    // Mutation para deletar
    const deleteMutation = useMutation({
        mutationFn: async (id: number) => {
            return api.delete(`/api/exam-types/${id}`)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exam-types'] })
            queryClient.invalidateQueries({ queryKey: ['exam-types-all'] })
            queryClient.invalidateQueries({ queryKey: ['exam-types-for-templates'] })
            refetch()
        },
        onError: (error: any) => {
            console.error('Erro ao excluir:', error)
            alert('Erro ao excluir tipo de exame: ' + (error.response?.data?.detail || error.message))
        }
    })

    // Toggle checkbox
    const handleToggle = (id: number, currentValue: boolean) => {
        setChanges(prev => ({
            ...prev,
            [id]: prev[id] !== undefined ? !prev[id] : !currentValue
        }))
    }

    // Verificar valor atual (original ou modificado)
    const getIsActive = (examType: ExamType) => {
        return changes[examType.id] !== undefined ? changes[examType.id] : examType.is_active
    }

    // Salvar mudanças
    const handleSave = async (closeAfter: boolean) => {
        setIsSaving(true)
        try {
            const promises = Object.entries(changes).map(([id, is_active]) =>
                updateMutation.mutateAsync({ id: parseInt(id), is_active })
            )
            await Promise.all(promises)
            setChanges({})
            queryClient.invalidateQueries({ queryKey: ['exam-types'] })
            await refetch()
            if (closeAfter) {
                onClose()
            }
        } catch (error) {
            console.error('Erro ao salvar:', error)
            alert('Erro ao salvar alterações')
        } finally {
            setIsSaving(false)
        }
    }

    // Callback quando novo tipo é criado
    const handleNewExamTypeCreated = () => {
        setShowNewModal(false)
        refetch()
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal max-w-lg" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="modal-header">
                    <h3 className="modal-title">Tipos de Exame</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="modal-body max-h-[60vh] overflow-y-auto">
                    {isLoading ? (
                        <div className="text-center py-8 text-gray-500">Carregando...</div>
                    ) : examTypes && examTypes.length > 0 ? (
                        <table className="w-full">
                            <thead>
                                <tr className="border-b">
                                    <th className="text-left py-2 text-sm font-medium text-gray-700">Nome</th>
                                    <th className="text-center py-2 text-sm font-medium text-gray-700 w-20">Ativo</th>
                                    <th className="text-center py-2 text-sm font-medium text-gray-700 w-16"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {examTypes.map(examType => (
                                    <tr key={examType.id} className="border-b border-gray-100 hover:bg-gray-50">
                                        <td className="py-3 text-sm whitespace-nowrap overflow-hidden text-ellipsis max-w-[300px]">
                                            {examType.name}
                                        </td>
                                        <td className="py-3 text-center">
                                            <input
                                                type="checkbox"
                                                checked={getIsActive(examType)}
                                                onChange={() => handleToggle(examType.id, examType.is_active)}
                                                className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                            />
                                        </td>
                                        <td className="py-3 text-center">
                                            <button
                                                type="button"
                                                onClick={() => deleteMutation.mutate(examType.id)}
                                                className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                title="Excluir"
                                                disabled={deleteMutation.isPending}
                                            >
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="text-center py-8 text-gray-500">
                            Nenhum tipo de exame cadastrado
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-secondary"
                        disabled={isSaving}
                    >
                        Fechar
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowNewModal(true)}
                        className="btn btn-secondary"
                        disabled={isSaving}
                    >
                        + Novo Tipo de Exame
                    </button>
                    <button
                        type="button"
                        onClick={() => handleSave(false)}
                        className="btn btn-secondary"
                        disabled={isSaving || Object.keys(changes).length === 0}
                    >
                        {isSaving ? 'Salvando...' : 'Salvar e Continuar'}
                    </button>
                    <button
                        type="button"
                        onClick={() => handleSave(true)}
                        className="btn btn-primary"
                        disabled={isSaving || Object.keys(changes).length === 0}
                    >
                        {isSaving ? 'Salvando...' : 'Salvar'}
                    </button>
                </div>
            </div>

            {/* Modal de Novo Tipo de Exame */}
            {showNewModal && (
                <NewExamTypeModal
                    onClose={() => setShowNewModal(false)}
                    onSuccess={handleNewExamTypeCreated}
                />
            )}
        </div>
    )
}

// Modal para criar novo tipo de exame
function NewExamTypeModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
    const [name, setName] = useState('')
    const [isSaving, setIsSaving] = useState(false)

    const handleSubmit = async () => {
        if (!name.trim()) {
            alert('Digite o nome do tipo de exame')
            return
        }

        setIsSaving(true)
        try {
            await api.post('/api/exam-types', { name: name.trim() })
            onSuccess()
        } catch (error) {
            console.error('Erro ao criar:', error)
            alert('Erro ao criar tipo de exame')
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div className="modal-backdrop" onClick={onClose} style={{ background: 'rgba(0,0,0,0.3)' }}>
            <div className="modal max-w-md" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="modal-header">
                    <h3 className="modal-title">Novo Tipo de Exame</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="modal-body">
                    <div className="form-group">
                        <label className="form-label">Nome *</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Ex: Ultrassonografia"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            autoFocus
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-secondary"
                        disabled={isSaving}
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        className="btn btn-primary"
                        disabled={isSaving || !name.trim()}
                    >
                        {isSaving ? 'Salvando...' : 'Salvar'}
                    </button>
                </div>
            </div>
        </div>
    )
}
