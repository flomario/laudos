import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import NewLaudoModal from '../components/NewLaudoModal'
import EditLaudoModal from '../components/EditLaudoModal'
import ExamTypesModal from '../components/ExamTypesModal'
import TemplatesModal from '../components/TemplatesModal'
import { PlusIcon, PencilSquareIcon, DocumentTextIcon } from '@heroicons/react/24/outline'

interface Laudo {
    id: number
    titulo: string
    protocolo: string
    status: string
    prioridade: string
    paciente_nome: string
    tutor_nome: string
    created_at: string
}

interface KanbanColumn {
    status: string
    label: string
    count: number
    items: Laudo[]
}

const priorityColors = {
    alta: 'bg-red-100 text-red-800 border-red-200',
    media: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    baixa: 'bg-green-100 text-green-800 border-green-200',
}

const statusColors = {
    pendente: 'border-l-yellow-500',
    em_andamento: 'border-l-blue-500',
    concluido: 'border-l-green-500',
}

export default function Laudos() {
    const [view, setView] = useState<'kanban' | 'list'>('kanban')
    const [showModal, setShowModal] = useState(false)
    const [showExamTypesModal, setShowExamTypesModal] = useState(false)
    const [showTemplatesModal, setShowTemplatesModal] = useState(false)
    const [editingLaudoId, setEditingLaudoId] = useState<number | null>(null)

    const queryClient = useQueryClient()

    const { data: columns, isLoading } = useQuery<KanbanColumn[]>({
        queryKey: ['laudos-kanban'],
        queryFn: async () => {
            const response = await api.get('/api/laudos/kanban')
            return response.data
        }
    })

    // Buscar usuário atual
    const { data: user } = useQuery<{ id: number; name: string; user_type: string }>({
        queryKey: ['current-user'],
        queryFn: async () => {
            const response = await api.get('/api/auth/me')
            return response.data
        }
    })

    const isAdminOrSuper = user?.user_type === 'admin' || user?.user_type === 'super'

    const updateStatusMutation = useMutation({
        mutationFn: async ({ id, status }: { id: number; status: string }) => {
            return api.patch(`/api/laudos/${id}/status`, { status })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['laudos-kanban'] })
        }
    })

    const handleEditLaudo = (laudo: Laudo, e: React.MouseEvent) => {
        e.stopPropagation()
        setEditingLaudoId(laudo.id)
    }

    const handleDragStart = (e: React.DragEvent, laudo: Laudo) => {
        e.dataTransfer.setData('laudoId', String(laudo.id))
        e.dataTransfer.setData('currentStatus', laudo.status)
    }

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault()
        e.currentTarget.classList.add('bg-gray-200')
    }

    const handleDragLeave = (e: React.DragEvent) => {
        e.currentTarget.classList.remove('bg-gray-200')
    }

    const handleDrop = (e: React.DragEvent, newStatus: string) => {
        e.preventDefault()
        e.currentTarget.classList.remove('bg-gray-200')

        const laudoId = parseInt(e.dataTransfer.getData('laudoId'))
        const currentStatus = e.dataTransfer.getData('currentStatus')

        if (currentStatus !== newStatus) {
            updateStatusMutation.mutate({ id: laudoId, status: newStatus })
        }
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Laudos</h1>
                    <p className="text-gray-500">Gerencie os laudos veterinários</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex bg-gray-100 rounded-lg p-1">
                        <button
                            onClick={() => setView('kanban')}
                            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${view === 'kanban' ? 'bg-white shadow-sm' : 'text-gray-600'
                                }`}
                        >
                            Kanban
                        </button>
                        <button
                            onClick={() => setView('list')}
                            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${view === 'list' ? 'bg-white shadow-sm' : 'text-gray-600'
                                }`}
                        >
                            Lista
                        </button>
                    </div>
                    {isAdminOrSuper && (
                        <>
                            <button onClick={() => setShowExamTypesModal(true)} className="btn btn-secondary">
                                Tipos de Exame
                            </button>
                            <button onClick={() => setShowTemplatesModal(true)} className="btn btn-secondary">
                                <DocumentTextIcon className="w-5 h-5" />
                                Templates
                            </button>
                        </>
                    )}
                    <button onClick={() => setShowModal(true)} className="btn btn-primary">
                        <PlusIcon className="w-5 h-5" />
                        Novo Laudo
                    </button>
                </div>
            </div>

            {isLoading ? (
                <div className="flex gap-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="flex-shrink-0 w-80 bg-gray-100 rounded-xl p-4">
                            <div className="skeleton h-6 w-32 mb-4" />
                            {[1, 2, 3].map((j) => (
                                <div key={j} className="skeleton h-32 w-full mb-3 rounded-lg" />
                            ))}
                        </div>
                    ))}
                </div>
            ) : (
                <div className="kanban-board">
                    {columns?.map((column) => (
                        <div
                            key={column.status}
                            className="kanban-column transition-colors"
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, column.status)}
                        >
                            <div className="kanban-column-header">
                                <h3 className="kanban-column-title">{column.label}</h3>
                                <span className="kanban-column-count">{column.count}</span>
                            </div>

                            <div className="space-y-3 min-h-[200px]">
                                {column.items.map((laudo) => (
                                    <div
                                        key={laudo.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, laudo)}
                                        className={`kanban-card border-l-4 ${statusColors[laudo.status as keyof typeof statusColors] || ''}`}
                                    >
                                        <div className="flex items-start justify-between mb-2">
                                            <span className="text-xs text-gray-500 font-mono">
                                                {laudo.protocolo}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <span className={`badge ${priorityColors[laudo.prioridade as keyof typeof priorityColors] || 'badge-gray'}`}>
                                                    {laudo.prioridade}
                                                </span>
                                                <button
                                                    onClick={(e) => handleEditLaudo(laudo, e)}
                                                    className="text-gray-400 hover:text-blue-600 transition-colors"
                                                    title="Editar laudo"
                                                >
                                                    <PencilSquareIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                        <h4 className="font-medium text-gray-900 mb-2 line-clamp-2">
                                            {laudo.titulo}
                                        </h4>
                                        <div className="text-sm text-gray-500">
                                            <p>🐾 {laudo.paciente_nome || 'Sem paciente'}</p>
                                            <p>👤 {laudo.tutor_nome || 'Sem tutor'}</p>
                                        </div>
                                    </div>
                                ))}

                                {column.items.length === 0 && (
                                    <div className="text-center py-8 text-gray-400 text-sm border-2 border-dashed border-gray-200 rounded-lg">
                                        Arraste laudos aqui
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal de Novo Laudo */}
            {showModal && (
                <NewLaudoModal
                    onClose={() => setShowModal(false)}
                    onSaved={(laudoId) => {
                        setShowModal(false)
                        setEditingLaudoId(laudoId)
                    }}
                />
            )}

            {/* Modal de Edição de Laudo */}
            {editingLaudoId && (
                <EditLaudoModal
                    laudoId={editingLaudoId}
                    onClose={() => setEditingLaudoId(null)}
                />
            )}

            {/* Modal de Tipos de Exame */}
            {showExamTypesModal && (
                <ExamTypesModal onClose={() => setShowExamTypesModal(false)} />
            )}

            {/* Modal de Templates */}
            {showTemplatesModal && (
                <TemplatesModal
                    isOpen={showTemplatesModal}
                    onClose={() => setShowTemplatesModal(false)}
                />
            )}
        </div>
    )
}
