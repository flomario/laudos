import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import {
    PlusIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon,
    BuildingOffice2Icon,
    CheckCircleIcon,
    ExclamationCircleIcon,
    PowerIcon
} from '@heroicons/react/24/outline'

interface Clinic {
    id: number
    name: string
    cnpj: string | null
    address: string | null
    city: string | null
    state: string | null
    phone: string | null
    email: string | null
    is_active: boolean
    is_main: boolean
    user_count: number
}

interface ClinicList {
    items: Clinic[]
    total: number
    page: number
    per_page: number
    pages: number
}

interface City {
    id: number
    nome: string
    microrregiao: {
        mesorregiao: {
            UF: {
                sigla: string
            }
        }
    }
}

// Utilitários de validação e formatação
const formatCNPJ = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    return numbers
        .replace(/^(\d{2})(\d)/, '$1.$2')
        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .slice(0, 18)
}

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

const formatPhone = (value: string): string => {
    const numbers = value.replace(/\D/g, '')
    return numbers
        .replace(/^(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2')
        .slice(0, 15)
}

const validateEmail = (email: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default function Clinics() {
    const { user } = useAuth()
    const isSuper = user?.user_type === 'super'
    const isAdmin = user?.user_type === 'admin'
    const canEdit = isSuper || isAdmin
    const canDelete = isSuper

    const [search, setSearch] = useState('')
    const [showModal, setShowModal] = useState(false)
    const [editingClinic, setEditingClinic] = useState<Clinic | null>(null)
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [deletingClinic, setDeletingClinic] = useState<Clinic | null>(null)
    const [deleteConfirmText, setDeleteConfirmText] = useState('')

    const queryClient = useQueryClient()

    // Buscar clínicas
    const { data, isLoading, error } = useQuery<ClinicList>({
        queryKey: ['clinics', search],
        queryFn: async () => {
            const params = new URLSearchParams()
            if (search) params.append('search', search)
            params.append('per_page', '100')
            const response = await api.get(`/api/clinics?${params}`)
            return response.data
        }
    })

    // Verificar se já existe uma clínica principal
    const hasMainClinic = data?.items.some(c => c.is_main) || false

    // Mutation para deletar
    const deleteMutation = useMutation({
        mutationFn: (id: number) => api.delete(`/api/clinics/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['clinics'] })
            setShowDeleteConfirm(false)
            setDeletingClinic(null)
            setDeleteConfirmText('')
        }
    })

    // Mutation para toggle ativo/inativo
    const toggleMutation = useMutation({
        mutationFn: (id: number) => api.post(`/api/clinics/${id}/toggle`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['clinics'] })
        }
    })

    const handleEdit = (clinic: Clinic) => {
        setEditingClinic(clinic)
        setShowModal(true)
    }

    const handleDelete = (clinic: Clinic) => {
        setDeletingClinic(clinic)
        setDeleteConfirmText('')
        setShowDeleteConfirm(true)
    }

    const handleToggle = (clinic: Clinic) => {
        toggleMutation.mutate(clinic.id)
    }

    const handleCloseModal = () => {
        setShowModal(false)
        setEditingClinic(null)
    }

    if (error) {
        return (
            <div className="p-4 bg-red-50 text-red-600 rounded-lg">
                Erro ao carregar clínicas. Verifique suas permissões.
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Clínicas</h1>
                    <p className="text-gray-600">Gerencie as clínicas cadastradas no sistema</p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className={`btn btn-primary ${!canEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
                    disabled={!canEdit}
                >
                    <PlusIcon className="w-5 h-5" />
                    Nova Clínica
                </button>
            </div>

            {/* Search */}
            <div className="card">
                <div className="relative">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Buscar por nome, CNPJ ou cidade..."
                        className="form-input pl-10"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* Table */}
            <div className="card overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">CNPJ</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cidade/UF</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Telefone</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Ações</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {isLoading ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                    <div className="loading-spinner w-6 h-6 mx-auto mb-2"></div>
                                    Carregando...
                                </td>
                            </tr>
                        ) : data?.items.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                    <BuildingOffice2Icon className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                                    Nenhuma clínica encontrada
                                </td>
                            </tr>
                        ) : (
                            data?.items.map((clinic) => (
                                <tr key={clinic.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="font-medium text-gray-900">{clinic.name}</div>
                                            {clinic.is_main && (
                                                <span className="px-2 py-0.5 bg-primary-100 text-primary-700 text-xs rounded-full font-medium">
                                                    Principal
                                                </span>
                                            )}
                                        </div>
                                        {clinic.email && (
                                            <div className="text-sm text-gray-500">
                                                {clinic.email}
                                                <span className="ml-2 text-gray-400">({String(clinic.user_count).padStart(2, '0')})</span>
                                            </div>
                                        )}
                                        {!clinic.email && (
                                            <div className="text-sm text-gray-400">({String(clinic.user_count).padStart(2, '0')})</div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-gray-600 font-mono text-sm">
                                        {clinic.cnpj || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-gray-600">
                                        {clinic.city && clinic.state
                                            ? `${clinic.city}/${clinic.state}`
                                            : clinic.city || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-gray-600">
                                        {clinic.phone || '-'}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${clinic.is_active
                                            ? 'bg-green-100 text-green-800'
                                            : 'bg-red-100 text-red-800'
                                            }`}>
                                            {clinic.is_active ? 'Ativa' : 'Inativa'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-2">
                                        {/* Admin não pode fazer nada na clínica principal */}
                                        {(() => {
                                            const isMainAndAdmin = clinic.is_main && isAdmin && !isSuper
                                            // Clínica principal nunca pode ser desativada (por ninguém)
                                            const canToggleThis = canEdit && !isMainAndAdmin && !clinic.is_main
                                            const canEditThis = canEdit && !isMainAndAdmin
                                            const canDeleteThis = canDelete // Só Super pode excluir

                                            return (
                                                <>
                                                    {/* Botão Toggle Ativo/Inativo */}
                                                    <button
                                                        onClick={() => handleToggle(clinic)}
                                                        className={`${canToggleThis
                                                            ? (clinic.is_active ? 'text-green-600 hover:text-green-800' : 'text-gray-400 hover:text-gray-600')
                                                            : 'text-gray-300 cursor-not-allowed'
                                                            }`}
                                                        disabled={!canToggleThis || toggleMutation.isPending}
                                                        title={clinic.is_main ? 'Clínica principal não pode ser desativada' : (clinic.is_active ? 'Desativar' : 'Ativar')}
                                                    >
                                                        <PowerIcon className="w-5 h-5" />
                                                    </button>

                                                    {/* Botão Editar */}
                                                    <button
                                                        onClick={() => handleEdit(clinic)}
                                                        className={`${canEditThis
                                                            ? 'text-primary-600 hover:text-primary-800'
                                                            : 'text-gray-300 cursor-not-allowed'
                                                            }`}
                                                        disabled={!canEditThis}
                                                        title="Editar"
                                                    >
                                                        <PencilSquareIcon className="w-5 h-5" />
                                                    </button>

                                                    {/* Botão Excluir */}
                                                    <button
                                                        onClick={() => handleDelete(clinic)}
                                                        className={`${canDeleteThis
                                                            ? 'text-red-600 hover:text-red-800'
                                                            : 'text-gray-300 cursor-not-allowed'
                                                            }`}
                                                        disabled={!canDeleteThis}
                                                        title="Excluir"
                                                    >
                                                        <TrashIcon className="w-5 h-5" />
                                                    </button>
                                                </>
                                            )
                                        })()}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Modal de Criação/Edição */}
            {showModal && (
                <ClinicModal
                    clinic={editingClinic}
                    hasMainClinic={hasMainClinic}
                    onClose={handleCloseModal}
                    onSuccess={() => {
                        queryClient.invalidateQueries({ queryKey: ['clinics'] })
                        handleCloseModal()
                    }}
                />
            )}

            {/* Modal de Confirmação de Exclusão */}
            {showDeleteConfirm && deletingClinic && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                            Excluir Clínica
                        </h3>
                        <p className="text-gray-600 mb-4">
                            Tem certeza que deseja excluir permanentemente a clínica <strong>{deletingClinic.name}</strong>?
                        </p>
                        <p className="text-sm text-red-600 mb-4">
                            Esta ação não pode ser desfeita. Digite <strong>EXCLUIR</strong> para confirmar.
                        </p>

                        <input
                            type="text"
                            className="form-input mb-4"
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            placeholder="Digite EXCLUIR"
                        />

                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowDeleteConfirm(false)
                                    setDeleteConfirmText('')
                                }}
                                className="btn btn-secondary flex-1"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={() => deleteMutation.mutate(deletingClinic.id)}
                                className="btn btn-danger flex-1"
                                disabled={deleteConfirmText !== 'EXCLUIR' || deleteMutation.isPending}
                            >
                                {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

// Modal de Criação/Edição de Clínica
function ClinicModal({
    clinic,
    hasMainClinic,
    onClose,
    onSuccess
}: {
    clinic: Clinic | null
    hasMainClinic: boolean
    onClose: () => void
    onSuccess: () => void
}) {
    const [formData, setFormData] = useState({
        name: clinic?.name || '',
        cnpj: clinic?.cnpj || '',
        address: clinic?.address || '',
        city: clinic?.city || '',
        state: clinic?.state || '',
        phone: clinic?.phone || '',
        email: clinic?.email || '',
        is_active: clinic?.is_active ?? true,
        is_main: clinic?.is_main ?? false
    })
    const [error, setError] = useState('')

    // Se esta clínica já é a principal, permite editar normalmente
    const canEditIsMain = !hasMainClinic || clinic?.is_main

    // Validações em tempo real
    const [cnpjValid, setCnpjValid] = useState<boolean | null>(null)
    const [emailValid, setEmailValid] = useState<boolean | null>(null)

    // Autocomplete de cidades
    const [citySearch, setCitySearch] = useState(
        clinic?.city && clinic?.state ? `${clinic.city}/${clinic.state}` : ''
    )
    const [cities, setCities] = useState<City[]>([])
    const [showCityDropdown, setShowCityDropdown] = useState(false)
    const [loadingCities, setLoadingCities] = useState(false)

    // Buscar cidades do IBGE
    useEffect(() => {
        const searchCities = async () => {
            if (citySearch.length < 2) {
                setCities([])
                return
            }

            setLoadingCities(true)
            try {
                const response = await fetch(
                    `https://servicodados.ibge.gov.br/api/v1/localidades/municipios`
                )
                const data: City[] = await response.json()

                // Filtrar cidades que começam com o texto digitado
                const filtered = data.filter(city =>
                    city.nome.toLowerCase().startsWith(citySearch.toLowerCase().split('/')[0])
                ).slice(0, 10)

                setCities(filtered)
            } catch (err) {
                console.error('Erro ao buscar cidades:', err)
            } finally {
                setLoadingCities(false)
            }
        }

        const timer = setTimeout(searchCities, 300)
        return () => clearTimeout(timer)
    }, [citySearch])

    // Estados de unicidade
    const [cnpjExists, setCnpjExists] = useState(false)
    const [phoneExists, setPhoneExists] = useState(false)
    const [emailExists, setEmailExists] = useState(false)

    // Verificar unicidade via API
    const checkUnique = async (field: string, value: string) => {
        if (!value || value.length < 3) return false
        try {
            const params = new URLSearchParams({ field, value })
            if (clinic) params.append('exclude_id', clinic.id.toString())
            const response = await api.get(`/api/clinics/check-unique?${params}`)
            return response.data.exists
        } catch {
            return false
        }
    }

    // Handlers
    const handleCNPJChange = async (value: string) => {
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

    const handlePhoneChange = async (value: string) => {
        const formatted = formatPhone(value)
        setFormData({ ...formData, phone: formatted })
        if (formatted.replace(/\D/g, '').length >= 10) {
            setPhoneExists(await checkUnique('phone', formatted))
        } else {
            setPhoneExists(false)
        }
    }

    const handleEmailChange = async (value: string) => {
        setFormData({ ...formData, email: value })
        if (value.length > 0) {
            setEmailValid(validateEmail(value))
            if (validateEmail(value)) {
                setEmailExists(await checkUnique('email', value))
            }
        } else {
            setEmailValid(null)
            setEmailExists(false)
        }
    }

    const handleCitySelect = (city: City) => {
        const uf = city.microrregiao.mesorregiao.UF.sigla
        setFormData({ ...formData, city: city.nome, state: uf })
        setCitySearch(`${city.nome}/${uf}`)
        setShowCityDropdown(false)
    }

    // Mutation
    const mutation = useMutation({
        mutationFn: async () => {
            if (clinic) {
                return api.put(`/api/clinics/${clinic.id}`, formData)
            } else {
                return api.post('/api/clinics', formData)
            }
        },
        onSuccess: () => onSuccess(),
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar clínica')
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        setError('')

        if (!formData.name.trim()) {
            setError('Nome da clínica é obrigatório')
            return
        }

        if (formData.cnpj && !validateCNPJ(formData.cnpj)) {
            setError('CNPJ inválido')
            return
        }

        if (formData.email && !validateEmail(formData.email)) {
            setError('Email inválido')
            return
        }

        mutation.mutate()
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b">
                    <h2 className="text-xl font-semibold text-gray-900">
                        {clinic ? 'Editar Clínica' : 'Nova Clínica'}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="p-3 bg-red-50 text-red-600 rounded-lg flex items-center gap-2">
                            <ExclamationCircleIcon className="w-5 h-5" />
                            {error}
                        </div>
                    )}

                    {/* Nome */}
                    <div className="form-group">
                        <label className="form-label">Nome da Clínica *</label>
                        <input
                            type="text"
                            className="form-input"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Nome da clínica veterinária"
                            required
                        />
                    </div>

                    {/* CNPJ */}
                    <div className="form-group">
                        <label className="form-label">CNPJ *</label>
                        <div className="relative">
                            <input
                                type="text"
                                className={`form-input pr-10 font-mono ${cnpjExists ? 'border-yellow-500' :
                                    cnpjValid === false ? 'border-red-500' :
                                        cnpjValid === true ? 'border-green-500' : ''
                                    }`}
                                value={formData.cnpj}
                                onChange={(e) => handleCNPJChange(e.target.value)}
                                placeholder="00.000.000/0000-00"
                                required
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

                    {/* Endereço */}
                    <div className="form-group">
                        <label className="form-label">Endereço</label>
                        <input
                            type="text"
                            className="form-input"
                            value={formData.address}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            placeholder="Rua, número, bairro"
                        />
                    </div>

                    {/* Cidade/UF */}
                    <div className="form-group">
                        <label className="form-label">Cidade/UF</label>
                        <div className="relative">
                            <input
                                type="text"
                                className="form-input"
                                value={citySearch}
                                onChange={(e) => {
                                    setCitySearch(e.target.value)
                                    setShowCityDropdown(true)
                                }}
                                onFocus={() => setShowCityDropdown(true)}
                                placeholder="Digite o nome da cidade..."
                            />

                            {/* Dropdown de cidades */}
                            {showCityDropdown && (citySearch.length >= 2 || cities.length > 0) && (
                                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                    {loadingCities ? (
                                        <div className="px-4 py-3 text-gray-500 text-sm">
                                            Buscando cidades...
                                        </div>
                                    ) : cities.length === 0 ? (
                                        <div className="px-4 py-3 text-gray-500 text-sm">
                                            {citySearch.length < 2
                                                ? 'Digite pelo menos 2 caracteres'
                                                : 'Nenhuma cidade encontrada'}
                                        </div>
                                    ) : (
                                        cities.map((city) => (
                                            <button
                                                key={city.id}
                                                type="button"
                                                onClick={() => handleCitySelect(city)}
                                                className="w-full px-4 py-2 text-left hover:bg-primary-50 focus:bg-primary-50"
                                            >
                                                {city.nome}/{city.microrregiao.mesorregiao.UF.sigla}
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Telefone */}
                    <div className="form-group">
                        <label className="form-label">Telefone/WhatsApp *</label>
                        <input
                            type="text"
                            className={`form-input ${phoneExists ? 'border-yellow-500' : ''}`}
                            value={formData.phone}
                            onChange={(e) => handlePhoneChange(e.target.value)}
                            placeholder="(00) 00000-0000"
                            required
                        />
                        {phoneExists && (
                            <p className="text-xs text-yellow-600 mt-1">Este telefone já está em uso</p>
                        )}
                    </div>

                    {/* Email */}
                    <div className="form-group">
                        <label className="form-label">Email *</label>
                        <div className="relative">
                            <input
                                type="email"
                                className={`form-input pr-10 ${emailExists ? 'border-yellow-500' :
                                    emailValid === false ? 'border-red-500' :
                                        emailValid === true ? 'border-green-500' : ''
                                    }`}
                                value={formData.email}
                                onChange={(e) => handleEmailChange(e.target.value)}
                                placeholder="email@clinica.com.br"
                                required
                            />
                            {emailValid !== null && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                    {emailValid ? (
                                        <CheckCircleIcon className="w-5 h-5 text-green-500" />
                                    ) : (
                                        <ExclamationCircleIcon className="w-5 h-5 text-red-500" />
                                    )}
                                </div>
                            )}
                        </div>
                        {emailExists && (
                            <p className="text-xs text-yellow-600 mt-1">Este email já está em uso</p>
                        )}
                    </div>

                    {/* Clínica Principal */}
                    <div className="form-group">
                        <label className="flex items-center gap-3">
                            <input
                                type="checkbox"
                                checked={formData.is_main}
                                onChange={(e) => {
                                    const isMain = e.target.checked
                                    setFormData({
                                        ...formData,
                                        is_main: isMain,
                                        is_active: isMain ? true : formData.is_active // Clínica principal sempre ativa
                                    })
                                }}
                                disabled={!canEditIsMain}
                                className="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            <span className={`text-gray-700 ${!canEditIsMain ? 'text-gray-400' : ''}`}>
                                Clínica Principal
                            </span>
                        </label>
                    </div>

                    {/* Status (apenas na edição) */}
                    {clinic && (
                        <div className="form-group">
                            <label className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    checked={formData.is_active}
                                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                    disabled={formData.is_main} // Desabilita se for clínica principal
                                    className="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                <span className="text-gray-700">Clínica ativa</span>
                            </label>
                        </div>
                    )}

                    {/* Footer */}
                    <div className="flex gap-3 pt-4 border-t">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary flex-1"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary flex-1"
                            disabled={mutation.isPending}
                        >
                            {mutation.isPending ? 'Salvando...' : (clinic ? 'Salvar' : 'Criar Clínica')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
