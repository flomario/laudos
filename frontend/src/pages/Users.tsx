import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import {
    PlusIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon
} from '@heroicons/react/24/outline'

interface User {
    id: number
    name: string
    username: string
    email: string
    user_type: string
    is_active: boolean
    clinic_id: number | null
    created_at: string
}

interface UserList {
    items: User[]
    total: number
    page: number
    per_page: number
    pages: number
}

const userTypeLabels: Record<string, string> = {
    super: 'Super Admin',
    admin: 'Administrador',
    user: 'Usuário'
}

const userTypeBadges: Record<string, string> = {
    super: 'badge-danger',
    admin: 'badge-warning',
    user: 'badge-info'
}

export default function Users() {
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [showModal, setShowModal] = useState(false)
    const [editingUser, setEditingUser] = useState<User | null>(null)

    const { user: currentUser } = useAuth()
    const queryClient = useQueryClient()

    const { data, isLoading } = useQuery<UserList>({
        queryKey: ['users', page, search],
        queryFn: async () => {
            const params = new URLSearchParams({ page: String(page), per_page: '20' })
            if (search) params.append('search', search)
            const response = await api.get(`/api/users?${params}`)
            return response.data
        }
    })

    const deleteMutation = useMutation({
        mutationFn: (id: number) => api.delete(`/api/users/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] })
        }
    })

    const handleDelete = (user: User) => {
        if (user.id === currentUser?.id) {
            alert('Você não pode excluir seu próprio usuário!')
            return
        }
        if (confirm(`Deseja realmente desativar o usuário "${user.name}"?`)) {
            deleteMutation.mutate(user.id)
        }
    }

    const handleEdit = (user: User) => {
        setEditingUser(user)
        setShowModal(true)
    }

    const handleNew = () => {
        setEditingUser(null)
        setShowModal(true)
    }

    const canEdit = currentUser?.user_type === 'super' || currentUser?.user_type === 'admin'

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Usuários</h1>
                    <p className="text-gray-500">Gerencie os usuários do sistema</p>
                </div>
                {canEdit && (
                    <button onClick={handleNew} className="btn btn-primary">
                        <PlusIcon className="w-5 h-5" />
                        Novo Usuário
                    </button>
                )}
            </div>

            {/* Search */}
            <div className="card mb-6">
                <div className="relative max-w-md">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Buscar por nome, usuário ou email..."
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
                                <th>Usuário</th>
                                <th>Email</th>
                                <th>Tipo</th>
                                <th>Status</th>
                                <th className="text-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {isLoading ? (
                                [...Array(5)].map((_, i) => (
                                    <tr key={i}>
                                        <td><div className="skeleton h-4 w-32" /></td>
                                        <td><div className="skeleton h-4 w-24" /></td>
                                        <td><div className="skeleton h-4 w-40" /></td>
                                        <td><div className="skeleton h-4 w-24" /></td>
                                        <td><div className="skeleton h-4 w-16" /></td>
                                        <td><div className="skeleton h-4 w-16 ml-auto" /></td>
                                    </tr>
                                ))
                            ) : data?.items.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-8 text-gray-500">
                                        Nenhum usuário encontrado
                                    </td>
                                </tr>
                            ) : (
                                data?.items.map((user) => (
                                    <tr key={user.id}>
                                        <td className="font-medium">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                                                    <span className="text-primary-600 font-semibold text-sm">
                                                        {user.name.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                {user.name}
                                                {user.id === currentUser?.id && (
                                                    <span className="badge badge-gray">você</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="font-mono text-sm">{user.username}</td>
                                        <td>{user.email}</td>
                                        <td>
                                            <span className={`badge ${userTypeBadges[user.user_type] || 'badge-gray'}`}>
                                                {userTypeLabels[user.user_type] || user.user_type}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`badge ${user.is_active ? 'badge-success' : 'badge-gray'}`}>
                                                {user.is_active ? 'Ativo' : 'Inativo'}
                                            </span>
                                        </td>
                                        <td className="text-right">
                                            {canEdit && (
                                                <>
                                                    <button
                                                        onClick={() => handleEdit(user)}
                                                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded"
                                                    >
                                                        <PencilSquareIcon className="w-5 h-5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(user)}
                                                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                                                        disabled={user.id === currentUser?.id}
                                                    >
                                                        <TrashIcon className="w-5 h-5" />
                                                    </button>
                                                </>
                                            )}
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
                <UserModal
                    user={editingUser}
                    currentUserType={currentUser?.user_type || 'user'}
                    onClose={() => setShowModal(false)}
                />
            )}
        </div>
    )
}

// Modal Component
function UserModal({
    user,
    currentUserType,
    onClose
}: {
    user: User | null
    currentUserType: string
    onClose: () => void
}) {
    const [formData, setFormData] = useState({
        name: user?.name || '',
        username: user?.username || '',
        email: user?.email || '',
        password: '',
        user_type: user?.user_type || 'user',
    })
    const [error, setError] = useState('')

    const queryClient = useQueryClient()

    const mutation = useMutation({
        mutationFn: async (data: any) => {
            const payload = { ...data }
            if (!payload.password) delete payload.password

            if (user) {
                return api.put(`/api/users/${user.id}`, payload)
            }
            return api.post('/api/users', payload)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] })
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

    const canCreateAdmin = currentUserType === 'super'

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">
                        {user ? 'Editar Usuário' : 'Novo Usuário'}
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
                            <label className="form-label">Nome Completo *</label>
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
                                <label className="form-label">Usuário *</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.username}
                                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Email *</label>
                                <input
                                    type="email"
                                    className="form-input"
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">
                                    Senha {user ? '(deixe vazio para manter)' : '*'}
                                </label>
                                <input
                                    type="password"
                                    className="form-input"
                                    value={formData.password}
                                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                                    required={!user}
                                    minLength={6}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Tipo de Usuário</label>
                                <select
                                    className="form-select"
                                    value={formData.user_type}
                                    onChange={e => setFormData({ ...formData, user_type: e.target.value })}
                                >
                                    <option value="user">Usuário</option>
                                    {canCreateAdmin && <option value="admin">Administrador</option>}
                                    {canCreateAdmin && <option value="super">Super Admin</option>}
                                </select>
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
