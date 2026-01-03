import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import {
    PlusIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon,
    KeyIcon,
    CheckCircleIcon,
    ExclamationCircleIcon,
    ExclamationTriangleIcon,
    EyeIcon,
    EyeSlashIcon,
    ChevronUpIcon,
    ChevronDownIcon
} from '@heroicons/react/24/outline'

interface User {
    id: number
    name: string
    username: string
    email: string
    phone: string | null
    user_type: string
    person_type: string
    cpf: string | null
    cnpj: string | null
    crmv: string | null
    is_active: boolean
    clinic_id: number | null
    clinic_name: string | null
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
    user: 'Colaborador'
}

const userTypeBadges: Record<string, string> = {
    super: 'badge-danger',
    admin: 'badge-warning',
    user: 'badge-info'
}

interface Clinic {
    id: number
    name: string
    is_active: boolean
}

// Lista de UFs para CRMV
const UF_LIST = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
    'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
    'SP', 'SE', 'TO'
]

// Formatação de telefone (10 ou 11 dígitos)
const formatPhone = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    if (numbers.length <= 10) {
        return numbers
            .replace(/^(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{4})(\d)/, '$1-$2')
            .slice(0, 14)
    } else {
        return numbers
            .replace(/^(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .slice(0, 15)
    }
}

// Formatação de CPF
const formatCPF = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    return numbers
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
        .slice(0, 14)
}

// Validação de CPF
const validateCPF = (cpf: string): boolean => {
    const numbers = cpf.replace(/\D/g, '')
    if (numbers.length !== 11) return false
    if (/^(\d)\1+$/.test(numbers)) return false

    let sum = 0
    for (let i = 0; i < 9; i++) sum += parseInt(numbers[i]) * (10 - i)
    let remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    if (remainder !== parseInt(numbers[9])) return false

    sum = 0
    for (let i = 0; i < 10; i++) sum += parseInt(numbers[i]) * (11 - i)
    remainder = (sum * 10) % 11
    if (remainder === 10 || remainder === 11) remainder = 0
    return remainder === parseInt(numbers[10])
}

// Formatação de CNPJ
const formatCNPJ = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    return numbers
        .replace(/^(\d{2})(\d)/, '$1.$2')
        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .slice(0, 18)
}

// Validação de CNPJ
const validateCNPJ = (cnpj: string): boolean => {
    const numbers = cnpj.replace(/\D/g, '')
    if (numbers.length !== 14) return false
    if (/^(\d)\1+$/.test(numbers)) return false

    let sum = 0
    let pos = 5
    for (let i = 0; i < 12; i++) {
        sum += parseInt(numbers[i]) * pos--
        if (pos < 2) pos = 9
    }
    let result = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    if (result !== parseInt(numbers[12])) return false

    sum = 0
    pos = 6
    for (let i = 0; i < 13; i++) {
        sum += parseInt(numbers[i]) * pos--
        if (pos < 2) pos = 9
    }
    result = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    return result === parseInt(numbers[13])
}

export default function Users() {
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [showModal, setShowModal] = useState(false)
    const [showPasswordModal, setShowPasswordModal] = useState(false)
    const [showDeleteModal, setShowDeleteModal] = useState(false)
    const [editingUser, setEditingUser] = useState<User | null>(null)
    const [passwordUser, setPasswordUser] = useState<User | null>(null)
    const [deletingUser, setDeletingUser] = useState<User | null>(null)

    // Sorting state (only affects collaborators)
    const [sortField, setSortField] = useState<'name' | 'username' | 'email' | 'is_active'>('name')
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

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

    // ===== ORDENAÇÃO =====
    const handleSort = (field: 'name' | 'username' | 'email' | 'is_active') => {
        if (sortField === field) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
        } else {
            setSortField(field)
            setSortDirection('asc')
        }
    }

    const sortedUsers = useMemo(() => {
        if (!data?.items) return []

        // Separar usuários por tipo
        const superUsers = data.items.filter(u => u.user_type === 'super')
        const adminUsers = data.items.filter(u => u.user_type === 'admin')
        const collaborators = data.items.filter(u => u.user_type === 'user')

        // Ordenar apenas colaboradores
        const sortedCollaborators = [...collaborators].sort((a, b) => {
            let aValue: string | boolean
            let bValue: string | boolean

            if (sortField === 'is_active') {
                // Para status: ativo (true) vem primeiro em 'asc'
                aValue = a.is_active
                bValue = b.is_active
                if (sortDirection === 'asc') {
                    return aValue === bValue ? 0 : aValue ? -1 : 1
                } else {
                    return aValue === bValue ? 0 : aValue ? 1 : -1
                }
            } else {
                aValue = (a[sortField] || '').toLowerCase()
                bValue = (b[sortField] || '').toLowerCase()
                if (sortDirection === 'asc') {
                    return aValue.localeCompare(bValue)
                } else {
                    return bValue.localeCompare(aValue)
                }
            }
        })

        // Super e Admin primeiro (fixos), depois colaboradores ordenados
        return [...superUsers, ...adminUsers, ...sortedCollaborators]
    }, [data?.items, sortField, sortDirection])

    const SortIcon = ({ field }: { field: 'name' | 'username' | 'email' | 'is_active' }) => {
        if (sortField !== field) {
            return <span className="ml-1 text-gray-300">⇅</span>
        }
        return sortDirection === 'asc'
            ? <ChevronUpIcon className="w-4 h-4 ml-1 inline" />
            : <ChevronDownIcon className="w-4 h-4 ml-1 inline" />
    }

    // ===== PERMISSÕES =====
    const canEditUser = (targetUser: User): boolean => {
        if (!currentUser) return false
        // Super pode editar todos
        if (currentUser.user_type === 'super') return true
        // Admin pode editar colaboradores e a si mesmo
        if (currentUser.user_type === 'admin') {
            if (targetUser.user_type === 'user') return true
            if (targetUser.id === currentUser.id) return true
        }
        // Colaborador só edita a si mesmo
        if (targetUser.id === currentUser.id) return true
        return false
    }

    const canDeleteUser = (targetUser: User): boolean => {
        if (!currentUser) return false
        if (targetUser.id === currentUser.id) return false // Não pode se auto-deletar
        if (targetUser.user_type === 'super') return false // Não deletar super
        if (currentUser.user_type === 'super') return true
        if (currentUser.user_type === 'admin' && targetUser.user_type === 'user') return true
        return false
    }

    const canChangePassword = (targetUser: User): boolean => {
        if (!currentUser) return false
        // Super pode alterar senha de todos
        if (currentUser.user_type === 'super') return true
        // Admin pode alterar senha de colaboradores e a própria
        if (currentUser.user_type === 'admin') {
            if (targetUser.user_type === 'user') return true
            if (targetUser.id === currentUser.id) return true
        }
        // Colaborador só altera própria senha
        if (targetUser.id === currentUser.id) return true
        return false
    }

    const handleDelete = (user: User) => {
        if (!canDeleteUser(user)) return
        setDeletingUser(user)
        setShowDeleteModal(true)
    }

    const handleEdit = (user: User) => {
        if (!canEditUser(user)) return
        setEditingUser(user)
        setShowModal(true)
    }

    const handlePassword = (user: User) => {
        if (!canChangePassword(user)) return
        setPasswordUser(user)
        setShowPasswordModal(true)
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
                                <th
                                    className="cursor-pointer hover:bg-gray-100 select-none"
                                    onClick={() => handleSort('name')}
                                >
                                    Nome <SortIcon field="name" />
                                </th>
                                <th
                                    className="cursor-pointer hover:bg-gray-100 select-none"
                                    onClick={() => handleSort('username')}
                                >
                                    Usuário <SortIcon field="username" />
                                </th>
                                <th
                                    className="cursor-pointer hover:bg-gray-100 select-none"
                                    onClick={() => handleSort('email')}
                                >
                                    Email <SortIcon field="email" />
                                </th>
                                <th>Tipo</th>
                                <th
                                    className="cursor-pointer hover:bg-gray-100 select-none"
                                    onClick={() => handleSort('is_active')}
                                >
                                    Status <SortIcon field="is_active" />
                                </th>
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
                            ) : sortedUsers.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-center py-8 text-gray-500">
                                        Nenhum usuário encontrado
                                    </td>
                                </tr>
                            ) : (
                                sortedUsers.map((user) => (
                                    <tr key={user.id}>
                                        <td className="font-medium">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                                                    <span className="text-primary-600 font-semibold text-sm">
                                                        {user.name.charAt(0).toUpperCase()}
                                                    </span>
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        {user.name}
                                                        {user.id === currentUser?.id && (
                                                            <span className="badge badge-gray">você</span>
                                                        )}
                                                    </div>
                                                    {user.clinic_name && (
                                                        <div className="text-xs text-gray-500">{user.clinic_name}</div>
                                                    )}
                                                </div>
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
                                            <div className="flex items-center justify-end gap-1">
                                                {/* Botão Editar */}
                                                <button
                                                    onClick={() => handleEdit(user)}
                                                    disabled={!canEditUser(user)}
                                                    className={`p-1.5 rounded transition-colors ${canEditUser(user)
                                                        ? 'text-gray-500 hover:text-primary-600 hover:bg-primary-50'
                                                        : 'text-gray-300 cursor-not-allowed'
                                                        }`}
                                                    title={canEditUser(user) ? 'Editar' : 'Sem permissão'}
                                                >
                                                    <PencilSquareIcon className="w-5 h-5" />
                                                </button>

                                                {/* Botão Senha */}
                                                <button
                                                    onClick={() => handlePassword(user)}
                                                    disabled={!canChangePassword(user)}
                                                    className={`p-1.5 rounded transition-colors ${canChangePassword(user)
                                                        ? 'text-gray-500 hover:text-amber-600 hover:bg-amber-50'
                                                        : 'text-gray-300 cursor-not-allowed'
                                                        }`}
                                                    title={canChangePassword(user) ? 'Alterar Senha' : 'Sem permissão'}
                                                >
                                                    <KeyIcon className="w-5 h-5" />
                                                </button>

                                                {/* Botão Deletar */}
                                                <button
                                                    onClick={() => handleDelete(user)}
                                                    disabled={!canDeleteUser(user)}
                                                    className={`p-1.5 rounded transition-colors ${canDeleteUser(user)
                                                        ? 'text-gray-500 hover:text-red-600 hover:bg-red-50'
                                                        : 'text-gray-300 cursor-not-allowed'
                                                        }`}
                                                    title={canDeleteUser(user) ? 'Desativar' : 'Sem permissão'}
                                                >
                                                    <TrashIcon className="w-5 h-5" />
                                                </button>
                                            </div>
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

            {/* User Modal */}
            {showModal && (
                <UserModal
                    user={editingUser}
                    currentUserType={currentUser?.user_type || 'user'}
                    onClose={() => setShowModal(false)}
                />
            )}

            {/* Password Modal */}
            {showPasswordModal && passwordUser && (
                <PasswordModal
                    user={passwordUser}
                    onClose={() => setShowPasswordModal(false)}
                />
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteModal && deletingUser && (
                <DeleteModal
                    user={deletingUser}
                    onClose={() => setShowDeleteModal(false)}
                    onConfirm={() => {
                        deleteMutation.mutate(deletingUser.id)
                        setShowDeleteModal(false)
                    }}
                />
            )}
        </div>
    )
}

// ===== USER MODAL =====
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
        phone: user?.phone || '',
        user_type: user?.user_type || 'user',
        person_type: user?.person_type || 'PF',
        cpf: user?.cpf || '',
        cnpj: user?.cnpj || '',
        crmv: user?.crmv || '',
        crmv_uf: user?.crmv ? user.crmv.split('-')[0] : 'UF',
        crmv_number: user?.crmv ? user.crmv.split('-')[1] || '' : '',
        clinic_id: user?.clinic_id || null as number | null,
        is_active: user?.is_active ?? true,
    })
    const [error, setError] = useState('')
    const [showPassword, setShowPassword] = useState(false)

    const queryClient = useQueryClient()

    // Buscar roles disponíveis (para saber se pode promover/rebaixar)
    const { data: rolesData, isLoading: rolesLoading } = useQuery({
        queryKey: ['available-roles'],
        queryFn: async () => {
            const response = await api.get('/api/users/available-roles')
            return response.data as {
                can_create_admin: boolean
                can_create_user: boolean
                has_admin: boolean
                default_type: string
            }
        }
        // Sempre busca (necessário para edição também)
    })

    // Buscar lista de clínicas para dropdown (apenas admin/super podem selecionar)
    const { data: clinicsData } = useQuery<{ items: Clinic[] }>({
        queryKey: ['clinics-list'],
        queryFn: async () => {
            const response = await api.get('/api/clinics?per_page=100')
            return response.data
        },
        enabled: currentUserType === 'super' || currentUserType === 'admin'
    })

    // Validação em tempo real de CPF e CNPJ
    const [cpfValid, setCpfValid] = useState<boolean | null>(null)
    const [cnpjValid, setCnpjValid] = useState<boolean | null>(null)

    // Estados de unicidade
    const [usernameExists, setUsernameExists] = useState(false)
    const [emailExists, setEmailExists] = useState(false)
    const [phoneExists, setPhoneExists] = useState(false)
    const [cpfExists, setCpfExists] = useState(false)
    const [cnpjExists, setCnpjExists] = useState(false)
    const [crmvExists, setCrmvExists] = useState(false)

    // Verificar unicidade via API
    const checkUnique = async (field: string, value: string) => {
        if (!value || value.length < 3) return false
        try {
            const params = new URLSearchParams({ field, value })
            if (user) params.append('exclude_id', user.id.toString())
            const response = await api.get(`/api/users/check-unique?${params}`)
            return response.data.exists
        } catch {
            return false
        }
    }

    const handlePhoneChange = async (value: string) => {
        const formatted = formatPhone(value)
        setFormData({ ...formData, phone: formatted })
        if (formatted.replace(/\D/g, '').length >= 10) {
            setPhoneExists(await checkUnique('phone', formatted))
        } else {
            setPhoneExists(false)
        }
    }

    const handleUsernameChange = async (value: string) => {
        setFormData({ ...formData, username: value })
        if (value.length >= 3) {
            setUsernameExists(await checkUnique('username', value))
        } else {
            setUsernameExists(false)
        }
    }

    const handleEmailChange = async (value: string) => {
        setFormData({ ...formData, email: value })
        if (value.includes('@') && value.includes('.')) {
            setEmailExists(await checkUnique('email', value))
        } else {
            setEmailExists(false)
        }
    }

    const handleCpfChange = async (value: string) => {
        const formatted = formatCPF(value)
        setFormData({ ...formData, cpf: formatted })
        if (formatted.replace(/\D/g, '').length === 11) {
            setCpfValid(validateCPF(formatted))
            if (validateCPF(formatted)) {
                setCpfExists(await checkUnique('cpf', formatted))
            }
        } else {
            setCpfValid(null)
            setCpfExists(false)
        }
    }

    const handleCnpjChange = async (value: string) => {
        const formatted = formatCNPJ(value)
        setFormData({ ...formData, cnpj: formatted })
        if (formatted.replace(/\D/g, '').length === 14) {
            setCnpjValid(validateCNPJ(formatted))
            if (validateCNPJ(formatted)) {
                setCnpjExists(await checkUnique('cnpj', formatted))
            }
        } else {
            setCnpjValid(null)
            setCnpjExists(false)
        }
    }

    const handleCrmvChange = async (uf: string, number: string) => {
        setFormData({ ...formData, crmv_uf: uf, crmv_number: number })
        if (uf && uf !== 'UF' && number.length >= 3) {
            const crmv = `${uf}-${number}`
            setCrmvExists(await checkUnique('crmv', crmv))
        } else {
            setCrmvExists(false)
        }
    }

    // Atualizar tipo padrão quando carregar os roles
    useState(() => {
        if (!user && rolesData) {
            setFormData(prev => ({
                ...prev,
                user_type: rolesData.default_type
            }))
        }
    })

    // Atualizar user_type quando rolesData carregar
    if (!user && rolesData && formData.user_type !== rolesData.default_type && formData.user_type === 'user') {
        setFormData(prev => ({ ...prev, user_type: rolesData.default_type }))
    }

    const mutation = useMutation({
        mutationFn: async (data: any) => {
            const payload = { ...data }
            if (!payload.password) delete payload.password

            // Construir CRMV a partir de UF e número
            if (payload.person_type === 'CRMV' && payload.crmv_uf && payload.crmv_number) {
                payload.crmv = `${payload.crmv_uf}-${payload.crmv_number}`
            } else {
                payload.crmv = null
            }

            // Limpar campos não usados baseado no person_type
            if (payload.person_type !== 'PF') payload.cpf = null
            if (payload.person_type !== 'PJ') payload.cnpj = null

            // Remover campos temporários
            delete payload.crmv_uf
            delete payload.crmv_number

            if (user) {
                return api.put(`/api/users/${user.id}`, payload)
            }
            return api.post('/api/users', payload)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] })
            queryClient.invalidateQueries({ queryKey: ['available-roles'] })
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

    // Determinar opções disponíveis
    const isNewUser = !user
    const canSelectType = isNewUser && rolesData?.can_create_admin // Só pode escolher se pode criar admin
    const showAdminOption = isNewUser && rolesData?.can_create_admin
    const onlyCollaborator = isNewUser && rolesData?.has_admin && !rolesData?.can_create_admin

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
                                    className={`form-input ${usernameExists ? 'border-yellow-500' : ''}`}
                                    value={formData.username}
                                    onChange={e => handleUsernameChange(e.target.value)}
                                    required
                                />
                                {usernameExists && (
                                    <p className="text-xs text-yellow-600 mt-1">Este usuário já está em uso</p>
                                )}
                            </div>
                            <div className="form-group">
                                <label className="form-label">Email *</label>
                                <input
                                    type="email"
                                    className={`form-input ${emailExists ? 'border-yellow-500' : ''}`}
                                    value={formData.email}
                                    onChange={e => handleEmailChange(e.target.value)}
                                    required
                                />
                                {emailExists && (
                                    <p className="text-xs text-yellow-600 mt-1">Este email já está em uso</p>
                                )}
                            </div>
                        </div>

                        {/* Telefone */}
                        <div className="form-group">
                            <label className="form-label">Telefone/WhatsApp</label>
                            <input
                                type="text"
                                className={`form-input ${phoneExists ? 'border-yellow-500' : ''}`}
                                value={formData.phone}
                                onChange={e => handlePhoneChange(e.target.value)}
                                placeholder="(00) 00000-0000"
                            />
                            {phoneExists && (
                                <p className="text-xs text-yellow-600 mt-1">Este telefone já está em uso</p>
                            )}
                        </div>

                        {/* Tipo de Pessoa e Documento */}
                        <div className="form-group">
                            <label className="form-label">Tipo de Pessoa</label>
                            <div className="flex gap-4">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="person_type"
                                        value="PF"
                                        checked={formData.person_type === 'PF'}
                                        onChange={() => setFormData({ ...formData, person_type: 'PF' })}
                                        className="w-4 h-4 text-primary-600"
                                    />
                                    <span>CPF</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="person_type"
                                        value="PJ"
                                        checked={formData.person_type === 'PJ'}
                                        onChange={() => setFormData({ ...formData, person_type: 'PJ' })}
                                        className="w-4 h-4 text-primary-600"
                                    />
                                    <span>CNPJ</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="person_type"
                                        value="CRMV"
                                        checked={formData.person_type === 'CRMV'}
                                        onChange={() => setFormData({ ...formData, person_type: 'CRMV' })}
                                        className="w-4 h-4 text-primary-600"
                                    />
                                    <span>Veterinário (CRMV)</span>
                                </label>
                            </div>
                        </div>

                        {/* Campo de Documento - CPF */}
                        {formData.person_type === 'PF' && (
                            <div className="form-group">
                                <label className="form-label">CPF</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        className={`form-input font-mono pr-10 ${cpfExists ? 'border-yellow-500' :
                                            cpfValid === false ? 'border-red-500' :
                                                cpfValid === true ? 'border-green-500' : ''
                                            }`}
                                        value={formData.cpf}
                                        onChange={e => handleCpfChange(e.target.value)}
                                        placeholder="000.000.000-00"
                                    />
                                    {cpfValid !== null && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                            {cpfValid ? (
                                                <CheckCircleIcon className="w-5 h-5 text-green-500" />
                                            ) : (
                                                <ExclamationCircleIcon className="w-5 h-5 text-red-500" />
                                            )}
                                        </div>
                                    )}
                                </div>
                                {cpfValid === false && (
                                    <p className="text-xs text-red-500 mt-1">CPF inválido</p>
                                )}
                                {cpfExists && (
                                    <p className="text-xs text-yellow-600 mt-1">Este CPF já está em uso</p>
                                )}
                            </div>
                        )}

                        {/* Campo de Documento - CNPJ */}
                        {formData.person_type === 'PJ' && (
                            <div className="form-group">
                                <label className="form-label">CNPJ</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        className={`form-input font-mono pr-10 ${cnpjExists ? 'border-yellow-500' :
                                            cnpjValid === false ? 'border-red-500' :
                                                cnpjValid === true ? 'border-green-500' : ''
                                            }`}
                                        value={formData.cnpj}
                                        onChange={e => handleCnpjChange(e.target.value)}
                                        placeholder="00.000.000/0000-00"
                                    />
                                    {cnpjValid !== null && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                            {cnpjValid ? (
                                                <CheckCircleIcon className="w-5 h-5 text-green-500" />
                                            ) : (
                                                <ExclamationCircleIcon className="w-5 h-5 text-red-500" />
                                            )}
                                        </div>
                                    )}
                                </div>
                                {cnpjValid === false && (
                                    <p className="text-xs text-red-500 mt-1">CNPJ inválido</p>
                                )}
                                {cnpjExists && (
                                    <p className="text-xs text-yellow-600 mt-1">Este CNPJ já está em uso</p>
                                )}
                            </div>
                        )}

                        {/* Campo de Documento - CRMV */}
                        {formData.person_type === 'CRMV' && (
                            <div className="form-group">
                                <label className="form-label">CRMV</label>
                                <div className="grid grid-cols-3 gap-2">
                                    <select
                                        className={`form-select ${crmvExists ? 'border-yellow-500' : ''}`}
                                        value={formData.crmv_uf}
                                        onChange={e => handleCrmvChange(e.target.value, formData.crmv_number)}
                                    >
                                        <option value="UF">UF</option>
                                        {UF_LIST.map(uf => (
                                            <option key={uf} value={uf}>{uf}</option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        className={`form-input col-span-2 font-mono ${crmvExists ? 'border-yellow-500' : ''}`}
                                        value={formData.crmv_number}
                                        onChange={e => handleCrmvChange(formData.crmv_uf, e.target.value.replace(/\D/g, '').slice(0, 8))}
                                        placeholder="Número (até 8 dígitos)"
                                        maxLength={8}
                                    />
                                </div>
                                {crmvExists && (
                                    <p className="text-xs text-yellow-600 mt-1">Este CRMV já está em uso</p>
                                )}
                            </div>
                        )}

                        {/* Clínica - apenas admin/super podem selecionar */}
                        {(currentUserType === 'super' || currentUserType === 'admin') && (
                            <div className="form-group">
                                <label className="form-label">Clínica</label>
                                <select
                                    className="form-select"
                                    value={formData.clinic_id || ''}
                                    onChange={e => setFormData({
                                        ...formData,
                                        clinic_id: e.target.value ? parseInt(e.target.value) : null
                                    })}
                                >
                                    <option value="">Sem clínica vinculada</option>
                                    {clinicsData?.items.map(clinic => (
                                        <option key={clinic.id} value={clinic.id}>
                                            {clinic.name} {!clinic.is_active && '(Inativa)'}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">
                                    Senha {user ? '(deixe vazio para manter)' : '*'}
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        className="form-input pr-10"
                                        value={formData.password}
                                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                                        required={!user}
                                        minLength={6}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                    >
                                        {showPassword ? (
                                            <EyeSlashIcon className="w-5 h-5" />
                                        ) : (
                                            <EyeIcon className="w-5 h-5" />
                                        )}
                                    </button>
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Tipo de Usuário</label>
                                {rolesLoading && isNewUser ? (
                                    <div className="form-input bg-gray-100 animate-pulse">Carregando...</div>
                                ) : (
                                    <select
                                        className={`form-select ${!canSelectType && isNewUser ? 'bg-gray-100' : ''}`}
                                        value={formData.user_type}
                                        onChange={e => setFormData({ ...formData, user_type: e.target.value })}
                                        disabled={!canSelectType && isNewUser}
                                    >
                                        {/* ===== MODO EDIÇÃO ===== */}
                                        {user && (
                                            <>
                                                {/* Super Admin editando: mostra tipo atual, não pode mudar */}
                                                {user.user_type === 'super' && (
                                                    <option value="super">Super Admin</option>
                                                )}

                                                {/* Super Admin editando Admin: pode rebaixar a Colaborador */}
                                                {user.user_type === 'admin' && currentUserType === 'super' && (
                                                    <>
                                                        <option value="admin">Administrador</option>
                                                        <option value="user">Colaborador</option>
                                                    </>
                                                )}

                                                {/* Admin editando a si mesmo: pode se rebaixar */}
                                                {user.user_type === 'admin' && currentUserType === 'admin' && (
                                                    <>
                                                        <option value="admin">Administrador</option>
                                                        <option value="user">Colaborador</option>
                                                    </>
                                                )}

                                                {/* Super Admin editando Colaborador: pode promover a Admin (se não houver) */}
                                                {user.user_type === 'user' && currentUserType === 'super' && (
                                                    <>
                                                        {rolesData?.can_create_admin && (
                                                            <option value="admin">Administrador</option>
                                                        )}
                                                        <option value="user">Colaborador</option>
                                                    </>
                                                )}

                                                {/* Admin editando Colaborador: não pode promover */}
                                                {user.user_type === 'user' && currentUserType === 'admin' && (
                                                    <option value="user">Colaborador</option>
                                                )}
                                            </>
                                        )}

                                        {/* ===== MODO CRIAÇÃO ===== */}
                                        {!user && (
                                            <>
                                                {showAdminOption && <option value="admin">Administrador</option>}
                                                <option value="user">Colaborador</option>
                                            </>
                                        )}
                                    </select>
                                )}
                                {onlyCollaborator && (
                                    <p className="text-xs text-gray-500 mt-1">
                                        Já existe um administrador no sistema.
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Toggle Ativo/Inativo - apenas para edição */}
                        {user && (
                            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div>
                                    <label className="font-medium text-gray-900">Status da Conta</label>
                                    <p className="text-sm text-gray-500">
                                        {user.user_type === 'super'
                                            ? 'Super Admin deve permanecer sempre ativo'
                                            : formData.is_active
                                                ? 'O usuário pode acessar o sistema'
                                                : 'O usuário não pode fazer login'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => user.user_type !== 'super' && setFormData(prev => ({ ...prev, is_active: !prev.is_active }))}
                                    disabled={user.user_type === 'super'}
                                    className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${user.user_type === 'super'
                                        ? 'bg-green-500 opacity-50 cursor-not-allowed'
                                        : formData.is_active
                                            ? 'bg-green-500 cursor-pointer'
                                            : 'bg-gray-300 cursor-pointer'
                                        }`}
                                >
                                    <span
                                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${formData.is_active ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                    />
                                </button>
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

// ===== PASSWORD MODAL =====
function PasswordModal({
    user,
    onClose
}: {
    user: User
    onClose: () => void
}) {
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [includeSpecialChars, setIncludeSpecialChars] = useState(true)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState(false)
    const [emailSent, setEmailSent] = useState(false)

    const queryClient = useQueryClient()

    // Mutation combinada: altera senha E envia por email
    const mutation = useMutation({
        mutationFn: async () => {
            // 1. Alterar a senha
            await api.put(`/api/users/${user.id}/password`, { password })

            // 2. Enviar por email (ignora erros de email para não bloquear)
            try {
                await api.post(`/api/users/${user.id}/send-password-email`, { password })
                setEmailSent(true)
            } catch (e) {
                console.warn('Email não enviado:', e)
                // Não bloqueia o sucesso se email falhar
            }
        },
        onSuccess: () => {
            setSuccess(true)
            queryClient.invalidateQueries({ queryKey: ['users'] })
            setTimeout(() => onClose(), 3000) // Aumentado para dar tempo de ler
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao alterar senha')
        }
    })

    // Calcular força da senha
    const calculateStrength = (pwd: string): { score: number; label: string; color: string } => {
        let score = 0
        if (pwd.length >= 6) score += 1
        if (pwd.length >= 10) score += 1
        if (pwd.length >= 14) score += 1
        if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1
        if (/\d/.test(pwd)) score += 1
        if (/[!@#$%^&*(),.?":{}|<>]/.test(pwd)) score += 1

        if (score <= 2) return { score, label: 'Fraca', color: 'bg-red-500' }
        if (score <= 4) return { score, label: 'Média', color: 'bg-yellow-500' }
        return { score, label: 'Forte', color: 'bg-green-500' }
    }

    // Gerar senha forte
    const generatePassword = () => {
        const length = 16
        const lowercase = 'abcdefghijklmnopqrstuvwxyz'
        const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        const numbers = '0123456789'
        const special = '!@#$%^&*'

        let chars = lowercase + uppercase + numbers
        if (includeSpecialChars) chars += special

        let pwd = ''
        // Garantir pelo menos um de cada tipo
        pwd += lowercase[Math.floor(Math.random() * lowercase.length)]
        pwd += uppercase[Math.floor(Math.random() * uppercase.length)]
        pwd += numbers[Math.floor(Math.random() * numbers.length)]
        if (includeSpecialChars) {
            pwd += special[Math.floor(Math.random() * special.length)]
        }

        // Preencher o resto
        for (let i = pwd.length; i < length; i++) {
            pwd += chars[Math.floor(Math.random() * chars.length)]
        }

        // Embaralhar
        pwd = pwd.split('').sort(() => Math.random() - 0.5).join('')

        setPassword(pwd)
        setConfirmPassword(pwd)
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        setError('')

        if (password.length < 6) {
            setError('A senha deve ter no mínimo 6 caracteres')
            return
        }
        if (password.length > 20) {
            setError('A senha deve ter no máximo 20 caracteres')
            return
        }
        if (password !== confirmPassword) {
            setError('As senhas não conferem')
            return
        }
        if (!/[a-zA-Z]/.test(password)) {
            setError('A senha deve conter letras')
            return
        }
        if (!/\d/.test(password)) {
            setError('A senha deve conter números')
            return
        }

        mutation.mutate()
    }

    const strength = calculateStrength(password)
    const passwordsMatch = password === confirmPassword && password.length > 0

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal max-w-md" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title flex items-center gap-2">
                        <KeyIcon className="w-5 h-5 text-amber-500" />
                        Alterar Senha
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="modal-body space-y-4">
                        {success ? (
                            <div className="flex flex-col items-center py-6">
                                <CheckCircleIcon className="w-16 h-16 text-green-500 mb-4" />
                                <p className="text-lg font-medium text-green-600">Senha alterada com sucesso!</p>
                                {emailSent && (
                                    <p className="text-sm text-gray-600 mt-2">
                                        Nova senha enviada para <strong>{user.email}</strong>
                                    </p>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="p-3 bg-blue-50 text-blue-700 text-sm rounded-lg">
                                    Alterando senha de: <strong>{user.name}</strong>
                                </div>

                                {error && (
                                    <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center gap-2">
                                        <ExclamationCircleIcon className="w-5 h-5" />
                                        {error}
                                    </div>
                                )}

                                <div className="form-group">
                                    <label className="form-label">Nova Senha *</label>
                                    <input
                                        type="text"
                                        className="form-input font-mono"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        placeholder="6 a 20 caracteres"
                                        required
                                        minLength={6}
                                        maxLength={20}
                                    />

                                    {/* Barra de força */}
                                    {password && (
                                        <div className="mt-2">
                                            <div className="flex justify-between text-xs mb-1">
                                                <span>Força: {strength.label}</span>
                                                <span>{password.length}/20</span>
                                            </div>
                                            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full transition-all ${strength.color}`}
                                                    style={{ width: `${Math.min(100, (strength.score / 6) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="form-group">
                                    <label className="form-label">Confirmar Senha *</label>
                                    <input
                                        type="text"
                                        className={`form-input font-mono ${confirmPassword && (passwordsMatch ? 'border-green-500' : 'border-red-500')
                                            }`}
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        placeholder="Repita a senha"
                                        required
                                    />
                                    {confirmPassword && (
                                        <p className={`text-xs mt-1 ${passwordsMatch ? 'text-green-600' : 'text-red-600'}`}>
                                            {passwordsMatch ? '✓ Senhas conferem' : '✗ Senhas não conferem'}
                                        </p>
                                    )}
                                </div>

                                <div className="border-t pt-4">
                                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={includeSpecialChars}
                                            onChange={e => setIncludeSpecialChars(e.target.checked)}
                                            className="form-checkbox"
                                        />
                                        Incluir caracteres especiais (!@#$%^&*)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={generatePassword}
                                        className="btn btn-secondary btn-sm w-full mt-3"
                                    >
                                        🎲 Gerar Senha Forte
                                    </button>
                                </div>
                            </>
                        )}
                    </div>

                    {!success && (
                        <div className="modal-footer">
                            <button type="button" onClick={onClose} className="btn btn-secondary">
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={mutation.isPending || !passwordsMatch}
                            >
                                {mutation.isPending ? 'Salvando...' : 'Alterar Senha'}
                            </button>
                        </div>
                    )}
                </form>
            </div>
        </div>
    )
}


// ===== DELETE CONFIRMATION MODAL =====
function DeleteModal({
    user,
    onClose,
    onConfirm
}: {
    user: User
    onClose: () => void
    onConfirm: () => void
}) {
    const [confirmText, setConfirmText] = useState('')
    const [isDeleting, setIsDeleting] = useState(false)

    const isConfirmValid = confirmText === 'EXCLUIR'
    const isSelfDelete = user.id === useAuth().user?.id

    const handleConfirm = async () => {
        if (!isConfirmValid) return
        setIsDeleting(true)
        onConfirm()
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal max-w-md" onClick={e => e.stopPropagation()}>
                <div className="modal-header bg-red-50">
                    <h3 className="modal-title flex items-center gap-2 text-red-700">
                        <ExclamationTriangleIcon className="w-6 h-6" />
                        Confirmar Exclusão
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="modal-body">
                    <div className="text-center mb-6">
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <TrashIcon className="w-8 h-8 text-red-600" />
                        </div>
                        <h4 className="text-lg font-semibold text-gray-900 mb-2">
                            {isSelfDelete ? 'Excluir sua conta?' : `Excluir ${user.name}?`}
                        </h4>
                        <p className="text-gray-600 text-sm">
                            {isSelfDelete ? (
                                <>
                                    <strong className="text-red-600">Atenção!</strong> Você está prestes a excluir
                                    <strong> sua própria conta</strong>. Após a exclusão, você será deslogado
                                    e não poderá mais acessar o sistema.
                                </>
                            ) : (
                                <>
                                    Esta ação irá desativar o usuário <strong>{user.name}</strong>.
                                    O usuário não conseguirá mais acessar o sistema.
                                </>
                            )}
                        </p>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                        <p className="text-amber-800 text-sm">
                            <strong>Importante:</strong> Os laudos, registros e todo o histórico de trabalho
                            permanecerão salvos no sistema. Esta ação afeta apenas o acesso ao login.
                        </p>
                    </div>

                    <div className="form-group">
                        <label className="form-label text-sm">
                            Digite <strong className="text-red-600 font-mono">EXCLUIR</strong> para confirmar:
                        </label>
                        <input
                            type="text"
                            className={`form-input text-center font-mono text-lg tracking-widest ${confirmText && (isConfirmValid ? 'border-green-500 bg-green-50' : 'border-red-300')
                                }`}
                            value={confirmText}
                            onChange={e => setConfirmText(e.target.value.toUpperCase())}
                            placeholder="EXCLUIR"
                            autoFocus
                        />
                    </div>
                </div>

                <div className="modal-footer">
                    <button type="button" onClick={onClose} className="btn btn-secondary">
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        className="btn bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={!isConfirmValid || isDeleting}
                    >
                        {isDeleting ? 'Excluindo...' : 'Confirmar Exclusão'}
                    </button>
                </div>
            </div>
        </div>
    )
}

