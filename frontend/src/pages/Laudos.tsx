import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import {
    PlusIcon,
    XMarkIcon
} from '@heroicons/react/24/outline'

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

interface Species {
    id: number
    name: string
}

interface ExamType {
    id: number
    name: string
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

    const queryClient = useQueryClient()

    const { data: columns, isLoading } = useQuery<KanbanColumn[]>({
        queryKey: ['laudos-kanban'],
        queryFn: async () => {
            const response = await api.get('/api/laudos/kanban')
            return response.data
        }
    })

    const updateStatusMutation = useMutation({
        mutationFn: async ({ id, status }: { id: number; status: string }) => {
            return api.patch(`/api/laudos/${id}/status`, { status })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['laudos-kanban'] })
        }
    })

    const handleCardClick = (_laudo: Laudo) => {
        // TODO: Open detail modal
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
                                        onClick={() => handleCardClick(laudo)}
                                        className={`kanban-card border-l-4 ${statusColors[laudo.status as keyof typeof statusColors] || ''}`}
                                    >
                                        <div className="flex items-start justify-between mb-2">
                                            <span className="text-xs text-gray-500 font-mono">
                                                {laudo.protocolo}
                                            </span>
                                            <span className={`badge ${priorityColors[laudo.prioridade as keyof typeof priorityColors] || 'badge-gray'}`}>
                                                {laudo.prioridade}
                                            </span>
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
                <NewLaudoModal onClose={() => setShowModal(false)} />
            )}
        </div>
    )
}

// Modal de Novo Laudo
function NewLaudoModal({ onClose }: { onClose: () => void }) {
    const [formData, setFormData] = useState({
        titulo: '',
        descricao: '',
        prioridade: 'media',
        tipo_exame: '',
        paciente_nome: '',
        paciente_especie: '',
        paciente_raca: '',
        tutor_nome: '',
        tutor_telefone: '',
    })
    const [error, setError] = useState('')

    const queryClient = useQueryClient()

    const { data: examTypes } = useQuery<ExamType[]>({
        queryKey: ['exam-types'],
        queryFn: async () => {
            const response = await api.get('/api/exam-types')
            return response.data
        }
    })

    const { data: species } = useQuery<Species[]>({
        queryKey: ['species'],
        queryFn: async () => {
            const response = await api.get('/api/species')
            return response.data
        }
    })

    const mutation = useMutation({
        mutationFn: async (data: typeof formData) => {
            return api.post('/api/laudos', data)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['laudos-kanban'] })
            queryClient.invalidateQueries({ queryKey: ['laudos-stats'] })
            onClose()
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao criar laudo')
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        mutation.mutate(formData)
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal max-w-2xl" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Novo Laudo</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body space-y-6 max-h-[70vh] overflow-y-auto">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                                {error}
                            </div>
                        )}

                        {/* Informações do Laudo */}
                        <div>
                            <h4 className="text-sm font-semibold text-gray-700 mb-3 pb-2 border-b">
                                Informações do Laudo
                            </h4>
                            <div className="space-y-4">
                                <div className="form-group">
                                    <label className="form-label">Título *</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        placeholder="Ex: Radiografia de Tórax"
                                        value={formData.titulo}
                                        onChange={e => setFormData({ ...formData, titulo: e.target.value })}
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="form-group">
                                        <label className="form-label">Tipo de Exame</label>
                                        <select
                                            className="form-select"
                                            value={formData.tipo_exame}
                                            onChange={e => setFormData({ ...formData, tipo_exame: e.target.value })}
                                        >
                                            <option value="">Selecione...</option>
                                            {examTypes?.map(et => (
                                                <option key={et.id} value={et.name}>{et.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Prioridade</label>
                                        <select
                                            className="form-select"
                                            value={formData.prioridade}
                                            onChange={e => setFormData({ ...formData, prioridade: e.target.value })}
                                        >
                                            <option value="baixa">Baixa</option>
                                            <option value="media">Média</option>
                                            <option value="alta">Alta</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Descrição / Achados Clínicos</label>
                                    <textarea
                                        className="form-input min-h-[80px]"
                                        placeholder="Descreva os achados clínicos e suspeitas..."
                                        value={formData.descricao}
                                        onChange={e => setFormData({ ...formData, descricao: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Dados do Paciente */}
                        <div>
                            <h4 className="text-sm font-semibold text-gray-700 mb-3 pb-2 border-b">
                                Dados do Paciente
                            </h4>
                            <div className="space-y-4">
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="form-group">
                                        <label className="form-label">Nome do Animal</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.paciente_nome}
                                            onChange={e => setFormData({ ...formData, paciente_nome: e.target.value })}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Espécie</label>
                                        <select
                                            className="form-select"
                                            value={formData.paciente_especie}
                                            onChange={e => setFormData({ ...formData, paciente_especie: e.target.value })}
                                        >
                                            <option value="">Selecione...</option>
                                            {species?.map(s => (
                                                <option key={s.id} value={s.name}>{s.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Raça</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.paciente_raca}
                                            onChange={e => setFormData({ ...formData, paciente_raca: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Dados do Tutor */}
                        <div>
                            <h4 className="text-sm font-semibold text-gray-700 mb-3 pb-2 border-b">
                                Dados do Tutor
                            </h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="form-group">
                                    <label className="form-label">Nome do Tutor</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.tutor_nome}
                                        onChange={e => setFormData({ ...formData, tutor_nome: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Telefone</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.tutor_telefone}
                                        onChange={e => setFormData({ ...formData, tutor_telefone: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>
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
                            {mutation.isPending ? 'Criando...' : 'Criar Laudo'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
