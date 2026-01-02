import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import {
    PlusIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon
} from '@heroicons/react/24/outline'

interface Tutor {
    id: number
    name: string
    cpf: string | null
    phone: string
    phone2: string | null
    email: string | null
    city: string | null
    state: string | null
    created_at: string
}

interface TutorList {
    items: Tutor[]
    total: number
    page: number
    per_page: number
    pages: number
}

export default function Tutors() {
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [showModal, setShowModal] = useState(false)
    const [editingTutor, setEditingTutor] = useState<Tutor | null>(null)

    const queryClient = useQueryClient()

    const { data, isLoading } = useQuery<TutorList>({
        queryKey: ['tutors', page, search],
        queryFn: async () => {
            const params = new URLSearchParams({ page: String(page), per_page: '20' })
            if (search) params.append('search', search)
            const response = await api.get(`/api/tutors?${params}`)
            return response.data
        }
    })

    const deleteMutation = useMutation({
        mutationFn: (id: number) => api.delete(`/api/tutors/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tutors'] })
        }
    })

    const handleDelete = (tutor: Tutor) => {
        if (confirm(`Deseja realmente excluir o tutor "${tutor.name}"?`)) {
            deleteMutation.mutate(tutor.id)
        }
    }

    const handleEdit = (tutor: Tutor) => {
        setEditingTutor(tutor)
        setShowModal(true)
    }

    const handleNew = () => {
        setEditingTutor(null)
        setShowModal(true)
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Tutores</h1>
                    <p className="text-gray-500">Gerencie os tutores cadastrados</p>
                </div>
                <button onClick={handleNew} className="btn btn-primary">
                    <PlusIcon className="w-5 h-5" />
                    Novo Tutor
                </button>
            </div>

            {/* Search */}
            <div className="card mb-6">
                <div className="relative max-w-md">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Buscar por nome, CPF ou telefone..."
                        className="form-input pl-10"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* Table */}
            <div className="card p-0">
                <div className="table-container">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Nome</th>
                                <th>CPF</th>
                                <th>Telefone</th>
                                <th>Email</th>
                                <th>Cidade/UF</th>
                                <th className="text-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {isLoading ? (
                                [...Array(5)].map((_, i) => (
                                    <tr key={i}>
                                        <td><div className="skeleton h-4 w-32" /></td>
                                        <td><div className="skeleton h-4 w-24" /></td>
                                        <td><div className="skeleton h-4 w-28" /></td>
                                        <td><div className="skeleton h-4 w-36" /></td>
                                        <td><div className="skeleton h-4 w-20" /></td>
                                        <td><div className="skeleton h-4 w-16 ml-auto" /></td>
                                    </tr>
                                ))
                            ) : data?.items.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-8 text-gray-500">
                                        Nenhum tutor encontrado
                                    </td>
                                </tr>
                            ) : (
                                data?.items.map((tutor) => (
                                    <tr key={tutor.id}>
                                        <td className="font-medium">{tutor.name}</td>
                                        <td className="font-mono text-sm">{tutor.cpf || '-'}</td>
                                        <td>{tutor.phone}</td>
                                        <td>{tutor.email || '-'}</td>
                                        <td>{tutor.city ? `${tutor.city}/${tutor.state}` : '-'}</td>
                                        <td className="text-right">
                                            <button
                                                onClick={() => handleEdit(tutor)}
                                                className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded"
                                            >
                                                <PencilSquareIcon className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(tutor)}
                                                className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                                            >
                                                <TrashIcon className="w-5 h-5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {data && data.pages > 1 && (
                    <div className="flex items-center justify-between px-6 py-4 border-t">
                        <p className="text-sm text-gray-500">
                            Mostrando {((page - 1) * 20) + 1} a {Math.min(page * 20, data.total)} de {data.total}
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="btn btn-secondary btn-sm"
                            >
                                Anterior
                            </button>
                            <button
                                onClick={() => setPage(p => p + 1)}
                                disabled={page >= data.pages}
                                className="btn btn-secondary btn-sm"
                            >
                                Próximo
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Modal */}
            {showModal && (
                <TutorModal
                    tutor={editingTutor}
                    onClose={() => setShowModal(false)}
                />
            )}
        </div>
    )
}

// Modal Component
function TutorModal({ tutor, onClose }: { tutor: Tutor | null; onClose: () => void }) {
    const [formData, setFormData] = useState({
        name: tutor?.name || '',
        cpf: tutor?.cpf || '',
        phone: tutor?.phone || '',
        phone2: tutor?.phone2 || '',
        email: tutor?.email || '',
        city: tutor?.city || '',
        state: tutor?.state || '',
    })
    const [error, setError] = useState('')

    const queryClient = useQueryClient()

    const mutation = useMutation({
        mutationFn: async (data: typeof formData) => {
            if (tutor) {
                return api.put(`/api/tutors/${tutor.id}`, data)
            }
            return api.post('/api/tutors', data)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tutors'] })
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
                        {tutor ? 'Editar Tutor' : 'Novo Tutor'}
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
                            <label className="form-label">Nome *</label>
                            <input
                                type="text"
                                className="form-input"
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                required
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">CPF</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.cpf}
                                    onChange={e => setFormData({ ...formData, cpf: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Telefone *</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.phone}
                                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">Telefone 2</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.phone2}
                                    onChange={e => setFormData({ ...formData, phone2: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Email</label>
                                <input
                                    type="email"
                                    className="form-input"
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="form-group col-span-2">
                                <label className="form-label">Cidade</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.city}
                                    onChange={e => setFormData({ ...formData, city: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">UF</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    maxLength={2}
                                    value={formData.state}
                                    onChange={e => setFormData({ ...formData, state: e.target.value.toUpperCase() })}
                                />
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
                            {mutation.isPending ? 'Salvando...' : 'Salvar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
