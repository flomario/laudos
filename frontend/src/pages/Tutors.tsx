import React, { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import { useAuth } from '../stores/auth'
import { fetchAddressByCEP } from '../services/cepService'
import TutorDetailsModal from '../components/TutorDetailsModal'
import {
    formatCPF, validateCPF, formatPhone, formatCEP, validateEmail,
    onlyNumbers, UF_STATES, DOC_ISSUERS
} from '../utils/validators'
import {
    PlusIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon,
    CheckCircleIcon,
    XCircleIcon,
    ExclamationCircleIcon,
    PowerIcon,
    LinkSlashIcon
} from '@heroicons/react/24/outline'

interface Tutor {
    id: number
    name: string
    cpf: string | null
    document_number: string | null
    document_issuer: string | null
    document_uf: string | null
    phone: string
    phone2: string | null
    email: string | null
    cep: string | null
    address: string | null
    neighborhood: string | null
    number: string | null
    complement: string | null
    city: string | null
    state: string | null
    is_active: boolean
    clinic_id: number | null
    clinic_name: string | null
    clinic_count: number
    created_at: string
}

interface LinkedClinic {
    link_id: number      // 0 = clínica original, >0 = ID do ClinicTutor
    clinic_id: number
    name: string
    is_original: boolean
    shared_at: string | null
}

interface TutorObservation {
    id: number
    content: string
    tutor_id: number
    created_by_id: number | null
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
    const { user } = useAuth()
    const isAdminOrSuper = user?.user_type === 'admin' || user?.user_type === 'super'

    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [showModal, setShowModal] = useState(false)
    const [editingTutor, setEditingTutor] = useState<Tutor | null>(null)
    const [clinicLinksTutor, setClinicLinksTutor] = useState<Tutor | null>(null)
    const [showTutorDetailsModal, setShowTutorDetailsModal] = useState(false)
    const [selectedTutorId, setSelectedTutorId] = useState<number | null>(null)

    // Fetch user's clinic name
    const { data: clinics = [] } = useQuery<{ id: number; name: string }[]>({
        queryKey: ['clinics-options'],
        queryFn: async () => {
            const res = await api.get('/api/clinics/options')
            return res.data
        }
    })
    const userClinicName = clinics.find(c => c.id === user?.clinic_id)?.name || ''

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

    const toggleActiveMutation = useMutation({
        mutationFn: (id: number) => api.patch(`/api/tutors/${id}/toggle-active`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tutors'] })
        }
    })

    const handleDelete = (tutor: Tutor) => {
        if (confirm(`Deseja realmente excluir o tutor "${tutor.name}"?`)) {
            deleteMutation.mutate(tutor.id)
        }
    }

    const handleToggleActive = (tutor: Tutor) => {
        toggleActiveMutation.mutate(tutor.id)
    }

    const handleManageClinics = (tutor: Tutor) => {
        setClinicLinksTutor(tutor)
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
                    <h1 className="text-2xl font-bold text-gray-900">
                        Tutores {userClinicName && `em ${userClinicName}`}
                    </h1>
                    <p className="text-gray-500">
                        {isAdminOrSuper ? 'Gerencie todos os tutores' : 'Gerencie os tutores cadastrados'}
                    </p>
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
                                        <td><div className="skeleton h-4 w-28" /></td>
                                        <td><div className="skeleton h-4 w-36" /></td>
                                        <td><div className="skeleton h-4 w-20" /></td>
                                        <td><div className="skeleton h-4 w-16" /></td>
                                        <td><div className="skeleton h-4 w-16 ml-auto" /></td>
                                    </tr>
                                ))
                            ) : data?.items.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-8 text-gray-500">
                                        Nenhum tutor encontrado
                                    </td>
                                </tr>
                            ) : (
                                data?.items.map((tutor) => (
                                    <tr key={tutor.id} className={!tutor.is_active ? 'opacity-50' : ''}>
                                        <td className="font-medium">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedTutorId(tutor.id)
                                                    setShowTutorDetailsModal(true)
                                                }}
                                                className="text-primary-600 hover:underline text-left"
                                            >
                                                {tutor.name}
                                            </button>
                                            {isAdminOrSuper && tutor.clinic_name && (
                                                <span className="block text-xs text-gray-400 font-normal">
                                                    {tutor.clinic_name}
                                                </span>
                                            )}
                                        </td>
                                        <td className="font-mono text-sm">{tutor.cpf || '-'}</td>
                                        <td>{tutor.phone}</td>
                                        <td>{tutor.email || '-'}</td>
                                        <td>{tutor.city || '-'}</td>
                                        <td>
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${tutor.is_active
                                                ? 'bg-green-100 text-green-800'
                                                : 'bg-red-100 text-red-800'
                                                }`}>
                                                {tutor.is_active ? 'Ativo' : 'Inativo'}
                                            </span>
                                        </td>
                                        <td className="text-right">
                                            <button
                                                onClick={() => handleToggleActive(tutor)}
                                                className={`p-1.5 rounded ${tutor.is_active
                                                    ? 'text-green-500 hover:text-red-600 hover:bg-red-50'
                                                    : 'text-red-500 hover:text-green-600 hover:bg-green-50'}`}
                                                title={tutor.is_active ? 'Desativar tutor' : 'Ativar tutor'}
                                            >
                                                <PowerIcon className="w-5 h-5" />
                                            </button>
                                            {isAdminOrSuper && (
                                                <button
                                                    onClick={() => handleManageClinics(tutor)}
                                                    className={`p-1.5 rounded ${tutor.clinic_count <= 1
                                                        ? 'text-gray-300 cursor-not-allowed'
                                                        : 'text-gray-500 hover:text-orange-600 hover:bg-orange-50'}`}
                                                    title={tutor.clinic_count <= 1
                                                        ? 'Tutor vinculado a apenas 1 clínica'
                                                        : 'Gerenciar vínculos de clínicas'}
                                                    disabled={tutor.clinic_count <= 1}
                                                >
                                                    <LinkSlashIcon className="w-5 h-5" />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleEdit(tutor)}
                                                className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded"
                                                title="Editar tutor"
                                            >
                                                <PencilSquareIcon className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(tutor)}
                                                className={`p-1.5 rounded ${!isAdminOrSuper
                                                    ? 'text-gray-300 cursor-not-allowed'
                                                    : 'text-gray-500 hover:text-red-600 hover:bg-red-50'
                                                    }`}
                                                title={!isAdminOrSuper ? 'Apenas administradores podem excluir tutores' : 'Excluir tutor'}
                                                disabled={!isAdminOrSuper}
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

            {/* Tutor Modal */}
            {showModal && (
                <TutorModal
                    tutor={editingTutor}
                    onClose={() => setShowModal(false)}
                />
            )}

            {/* Clinic Links Modal */}
            {clinicLinksTutor && (
                <ClinicLinksModal
                    tutor={clinicLinksTutor}
                    onClose={() => setClinicLinksTutor(null)}
                />
            )}

            {/* Tutor Details Modal */}
            {showTutorDetailsModal && selectedTutorId && (
                <TutorDetailsModal
                    tutorId={selectedTutorId}
                    onClose={() => setShowTutorDetailsModal(false)}
                />
            )}
        </div>
    )
}

// Modal Component
export function TutorModal({
    tutor,
    onClose,
    onSave,
    zIndex = 50
}: {
    tutor: Tutor | null;
    onClose: () => void;
    onSave?: (tutor: Tutor) => void;
    zIndex?: number;
}) {
    const { user } = useAuth()
    const isAdminOrSuper = user?.user_type === 'admin' || user?.user_type === 'super'

    // Collaborators can't edit critical fields when editing existing tutor
    const isEditingAsCollaborator = !isAdminOrSuper && tutor !== null

    const [formData, setFormData] = useState({
        name: tutor?.name || '',
        cpf: tutor?.cpf || '',
        document_number: tutor?.document_number || '',
        document_issuer: tutor?.document_issuer || '',
        document_uf: tutor?.document_uf || '',
        phone: tutor?.phone || '',
        phone2: tutor?.phone2 || '',
        email: tutor?.email || '',
        cep: tutor?.cep || '',
        address: tutor?.address || '',
        neighborhood: tutor?.neighborhood || '',
        number: tutor?.number || '',
        complement: tutor?.complement || '',
        city: tutor?.city || '',
        state: tutor?.state || '',
        is_active: tutor?.is_active ?? true,
        clinic_id: tutor?.clinic_id || user?.clinic_id || null
    })

    const [error, setError] = useState('')

    // Validation states
    const [cpfValid, setCpfValid] = useState<boolean | null>(null)
    const [cpfExists, setCpfExists] = useState(false)
    const [cpfOwnerName, setCpfOwnerName] = useState<string | null>(null)
    const [cpfExistingTutorId, setCpfExistingTutorId] = useState<number | null>(null)
    const [emailValid, setEmailValid] = useState<boolean | null>(null)
    const [emailExists, setEmailExists] = useState(false)
    const [phoneExists, setPhoneExists] = useState(false)
    const [cepLoading, setCepLoading] = useState(false)

    // Disable entire form when CPF already exists (for new tutor registration)
    const isFormDisabledDueToCpf = !tutor && cpfExists

    // Track saved tutor ID (for save and continue flow)
    const [savedTutorId, setSavedTutorId] = useState<number | null>(tutor?.id || null)

    // Observations
    const [observations, setObservations] = useState<TutorObservation[]>([])
    const [newObservation, setNewObservation] = useState('')
    const [showObsInput, setShowObsInput] = useState(false)

    // Control whether to close modal on save
    const shouldCloseOnSave = React.useRef(true)

    // Track latest request IDs to prevent race conditions
    const emailCheckRequestId = React.useRef(0)

    const queryClient = useQueryClient()

    // Fetch clinics for combo
    const { data: clinics = [] } = useQuery<{ id: number; name: string }[]>({
        queryKey: ['clinics-options'],
        queryFn: async () => {
            const res = await api.get('/api/clinics/options')
            return res.data
        }
    })

    // Load observations when editing
    useEffect(() => {
        if (tutor) {
            api.get(`/api/tutors/${tutor.id}/observations`)
                .then(res => setObservations(res.data))
                .catch(() => { })
        }
    }, [tutor])

    // CPF validation and uniqueness check
    const handleCpfChange = async (value: string) => {
        const formatted = formatCPF(value)
        setFormData(prev => ({ ...prev, cpf: formatted }))

        if (formatted.length === 14) {
            const isValid = validateCPF(formatted)
            setCpfValid(isValid)
            if (isValid) {
                try {
                    const res = await api.get('/api/tutors/search-cpf', { params: { cpf: formatted } })
                    const currentId = savedTutorId || tutor?.id
                    const exists = res.data.found && (!currentId || res.data.tutor?.id !== currentId)
                    setCpfExists(exists)
                    setCpfOwnerName(exists ? res.data.tutor?.name : null)
                    setCpfExistingTutorId(exists ? res.data.tutor?.id : null)
                } catch {
                    setCpfExists(false)
                    setCpfOwnerName(null)
                    setCpfExistingTutorId(null)
                }
            }
        } else {
            setCpfValid(null)
            setCpfExists(false)
            setCpfOwnerName(null)
            setCpfExistingTutorId(null)
        }
    }

    // Pull existing tutor to user's clinic
    const handlePullCadastro = async () => {
        if (!cpfExistingTutorId) return

        try {
            await api.post(`/api/tutors/share/${cpfExistingTutorId}`)
            queryClient.invalidateQueries({ queryKey: ['tutors'] })
            onClose()
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Erro ao puxar cadastro')
        }
    }

    // Phone uniqueness check
    const handlePhoneChange = async (value: string) => {
        const formatted = formatPhone(value)
        setFormData(prev => ({ ...prev, phone: formatted }))

        if (formatted.length >= 14) {
            try {
                const currentId = savedTutorId || tutor?.id
                const res = await api.get('/api/tutors/check-unique', {
                    params: { field: 'phone', value: formatted, exclude_id: currentId }
                })
                setPhoneExists(res.data.exists)
            } catch {
                setPhoneExists(false)
            }
        } else {
            setPhoneExists(false)
        }
    }

    // Email validation and uniqueness check
    const handleEmailChange = async (value: string) => {
        setFormData(prev => ({ ...prev, email: value }))

        if (value.length > 0) {
            const isValid = validateEmail(value)
            setEmailValid(isValid)
            if (isValid) {
                // Increment request ID and capture it for this request
                const currentRequestId = ++emailCheckRequestId.current
                const currentId = savedTutorId || tutor?.id
                try {
                    const res = await api.get('/api/tutors/check-unique', {
                        params: { field: 'email', value, exclude_id: currentId }
                    })
                    // Only update state if this is still the latest request
                    if (currentRequestId === emailCheckRequestId.current) {
                        setEmailExists(res.data.exists)
                    }
                } catch {
                    if (currentRequestId === emailCheckRequestId.current) {
                        setEmailExists(false)
                    }
                }
            } else {
                // Reset emailExists when email is invalid
                setEmailExists(false)
            }
        } else {
            setEmailValid(null)
            setEmailExists(false)
        }
    }

    // CEP lookup
    const handleCepChange = async (value: string) => {
        const formatted = formatCEP(value)
        setFormData(prev => ({ ...prev, cep: formatted }))

        if (formatted.length === 9) {
            setCepLoading(true)
            const address = await fetchAddressByCEP(formatted)
            setCepLoading(false)

            if (address) {
                setFormData(prev => ({
                    ...prev,
                    address: address.logradouro,
                    neighborhood: address.bairro,
                    city: `${address.localidade}/${address.uf}`,
                    state: address.uf
                }))
            }
        }
    }

    const mutation = useMutation({
        mutationFn: async (data: typeof formData) => {
            // Clean empty strings
            const payload = { ...data }
            if (!payload.cpf) payload.cpf = null as any
            if (!payload.email) payload.email = null as any

            const currentId = savedTutorId || tutor?.id
            if (currentId) {
                return api.put(`/api/tutors/${currentId}`, payload)
            }
            return api.post('/api/tutors', payload)
        },
        onSuccess: (response) => {
            setError('')  // Clear any previous error
            queryClient.invalidateQueries({ queryKey: ['tutors'] })

            // Save the tutor ID after creating (for save and continue flow)
            if (!savedTutorId && !tutor && response.data?.id) {
                setSavedTutorId(response.data.id)
            }

            // Call onSave callback if provided (for auto-linking in Animals)
            if (onSave && response.data) {
                onSave(response.data)
            }

            if (shouldCloseOnSave.current) {
                onClose()
            }
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar')
        }
    })

    const observationMutation = useMutation({
        mutationFn: (content: string) => api.post(`/api/tutors/${tutor?.id}/observations`, { content }),
        onSuccess: (res) => {
            setObservations(prev => [res.data, ...prev])
            setNewObservation('')
            setShowObsInput(false)
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()

        // Validations
        if (cpfValid === false) {
            setError('CPF inválido')
            return
        }
        if (cpfExists) {
            setError('CPF já cadastrado')
            return
        }
        if (phoneExists) {
            setError('Telefone já cadastrado')
            return
        }
        if (formData.email && emailValid === false) {
            setError('Email inválido')
            return
        }
        if (emailExists) {
            setError('Email já cadastrado')
            return
        }

        mutation.mutate(formData)
    }

    const formatObservationDate = (dateStr: string) => {
        const date = new Date(dateStr)
        return ` - Em ${date.toLocaleDateString('pt-BR')} às ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}hs`
    }

    return (
        <div className="modal-backdrop" onClick={onClose} style={{ zIndex }}>
            <div className="modal max-w-3xl max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="modal-header flex-shrink-0 bg-white z-10">
                    <h3 className="modal-title">
                        {(tutor || savedTutorId) ? 'Editar Tutor' : 'Novo Tutor'}
                    </h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                    <div className="modal-body space-y-4 overflow-y-auto flex-1">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg">
                                {error}
                            </div>
                        )}

                        {/* Alert when CPF already exists */}
                        {isFormDisabledDueToCpf && (
                            <div className="p-3 bg-yellow-50 text-yellow-700 text-sm rounded-lg border border-yellow-200">
                                Este CPF já está cadastrado. Clique em "Puxar cadastro" para vincular este tutor à sua clínica.
                            </div>
                        )}

                        {/* Nome e CPF */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">Nome Completo *</label>
                                <input
                                    type="text"
                                    className={`form-input ${isEditingAsCollaborator || isFormDisabledDueToCpf ? 'bg-gray-100' : ''}`}
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    required
                                    disabled={isEditingAsCollaborator || isFormDisabledDueToCpf}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">CPF *</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        className={`form-input font-mono pr-10 ${isEditingAsCollaborator ? 'bg-gray-100' : ''} ${cpfExists ? 'border-yellow-500' :
                                            cpfValid === false ? 'border-red-500' :
                                                cpfValid === true ? 'border-green-500' : ''
                                            }`}
                                        value={formData.cpf}
                                        onChange={e => handleCpfChange(e.target.value)}
                                        placeholder="000.000.000-00"
                                        maxLength={14}
                                        required
                                        disabled={isEditingAsCollaborator}
                                    />
                                    {cpfValid !== null && (
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2">
                                            {cpfValid ? (
                                                <CheckCircleIcon className="w-5 h-5 text-green-500" />
                                            ) : (
                                                <XCircleIcon className="w-5 h-5 text-red-500" />
                                            )}
                                        </span>
                                    )}
                                </div>
                                {cpfValid === false && (
                                    <p className="text-xs text-red-500 mt-1">CPF inválido</p>
                                )}
                                {cpfExists && (
                                    <div className="text-xs text-yellow-600 mt-1">
                                        CPF já cadastrado{cpfOwnerName ? ` para: ${cpfOwnerName}` : ''}
                                        <button
                                            type="button"
                                            onClick={handlePullCadastro}
                                            className="ml-2 text-primary-600 hover:underline font-medium"
                                        >
                                            Puxar cadastro
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Documento */}
                        <div className="grid grid-cols-3 gap-4 items-end">
                            <div className="form-group">
                                <label className="form-label">N° Documento</label>
                                <input
                                    type="text"
                                    className="form-input font-mono"
                                    value={formData.document_number}
                                    onChange={e => setFormData({ ...formData, document_number: onlyNumbers(e.target.value) })}
                                    placeholder="RG ou CNH"
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Órgão Emissor</label>
                                <select
                                    className="form-input"
                                    value={formData.document_issuer}
                                    onChange={e => setFormData({ ...formData, document_issuer: e.target.value })}
                                >
                                    <option value="">Selecione...</option>
                                    {DOC_ISSUERS.map(issuer => (
                                        <option key={issuer} value={issuer}>{issuer}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">UF</label>
                                <select
                                    className="form-input"
                                    value={formData.document_uf}
                                    onChange={e => setFormData({ ...formData, document_uf: e.target.value })}
                                >
                                    <option value="">Selecione...</option>
                                    {UF_STATES.map(uf => (
                                        <option key={uf} value={uf}>{uf}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Endereço */}
                        <div className="border-t pt-4">
                            <h4 className="text-sm font-medium text-gray-700 mb-3">📍 Endereço</h4>

                            <div className="grid grid-cols-3 gap-4 mb-4">
                                <div className="form-group">
                                    <label className="form-label">CEP</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            className="form-input font-mono"
                                            value={formData.cep}
                                            onChange={e => handleCepChange(e.target.value)}
                                            placeholder="00000-000"
                                            maxLength={9}
                                        />
                                        {cepLoading && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                                                ...
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="form-group col-span-2">
                                    <label className="form-label">Logradouro</label>
                                    <input
                                        type="text"
                                        className="form-input bg-gray-50"
                                        value={formData.address}
                                        onChange={e => setFormData({ ...formData, address: e.target.value })}
                                        readOnly={!!formData.cep && formData.address !== ''}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div className="form-group">
                                    <label className="form-label">Bairro</label>
                                    <input
                                        type="text"
                                        className="form-input bg-gray-50"
                                        value={formData.neighborhood}
                                        onChange={e => setFormData({ ...formData, neighborhood: e.target.value })}
                                        readOnly
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Cidade/UF</label>
                                    <input
                                        type="text"
                                        className="form-input bg-gray-50"
                                        value={formData.city}
                                        onChange={e => setFormData({ ...formData, city: e.target.value })}
                                        readOnly
                                        placeholder="Ex: São Paulo/SP"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div className="form-group">
                                    <label className="form-label">Número</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.number}
                                        onChange={e => setFormData({ ...formData, number: e.target.value })}
                                    />
                                </div>
                                <div className="form-group col-span-2">
                                    <label className="form-label">Complemento</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.complement}
                                        onChange={e => setFormData({ ...formData, complement: e.target.value })}
                                        placeholder="Apto, Bloco, etc."
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Contato */}
                        <div className="border-t pt-4">
                            <h4 className="text-sm font-medium text-gray-700 mb-3">📞 Contato</h4>

                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div className="form-group">
                                    <label className="form-label">Telefone/WhatsApp *</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            className={`form-input font-mono ${isEditingAsCollaborator ? 'bg-gray-100' : ''} ${phoneExists ? 'border-yellow-500' : ''}`}
                                            value={formData.phone}
                                            onChange={e => handlePhoneChange(e.target.value)}
                                            placeholder="(00) 00000-0000"
                                            maxLength={15}
                                            required
                                            disabled={isEditingAsCollaborator}
                                        />
                                        {phoneExists && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2">
                                                <ExclamationCircleIcon className="w-5 h-5 text-yellow-500" />
                                            </span>
                                        )}
                                    </div>
                                    {phoneExists && (
                                        <p className="text-xs text-yellow-600 mt-1">Este telefone já está cadastrado</p>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Telefone 2</label>
                                    <input
                                        type="text"
                                        className="form-input font-mono"
                                        value={formData.phone2}
                                        onChange={e => setFormData({ ...formData, phone2: formatPhone(e.target.value) })}
                                        placeholder="(00) 00000-0000"
                                        maxLength={15}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="form-label">E-mail *</label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        className={`form-input pr-10 ${isEditingAsCollaborator ? 'bg-gray-100' : ''} ${emailExists ? 'border-yellow-500' :
                                            emailValid === false ? 'border-red-500' :
                                                emailValid === true ? 'border-green-500' : ''
                                            }`}
                                        value={formData.email}
                                        onChange={e => handleEmailChange(e.target.value)}
                                        placeholder="email@exemplo.com"
                                        required
                                        disabled={isEditingAsCollaborator}
                                    />
                                    {emailValid !== null && (
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2">
                                            {emailValid ? (
                                                <CheckCircleIcon className="w-5 h-5 text-green-500" />
                                            ) : (
                                                <XCircleIcon className="w-5 h-5 text-red-500" />
                                            )}
                                        </span>
                                    )}
                                </div>
                                {emailValid === false && (
                                    <p className="text-xs text-red-500 mt-1">Email inválido</p>
                                )}
                                {emailExists && (
                                    <p className="text-xs text-yellow-600 mt-1">Este email já está cadastrado</p>
                                )}
                            </div>
                        </div>

                        {/* Observações (apenas em edição) */}
                        {tutor && (
                            <div className="border-t pt-4">
                                <div className="flex items-center justify-between mb-3">
                                    <h4 className="text-sm font-medium text-gray-700">📝 Observações</h4>
                                    {!showObsInput && (
                                        <button
                                            type="button"
                                            onClick={() => setShowObsInput(true)}
                                            className="btn btn-secondary btn-sm"
                                        >
                                            <PlusIcon className="w-4 h-4" />
                                            Adicionar
                                        </button>
                                    )}
                                </div>

                                {showObsInput && (
                                    <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                                        <textarea
                                            className="form-input min-h-[80px] mb-2"
                                            value={newObservation}
                                            onChange={e => setNewObservation(e.target.value)}
                                            placeholder="Digite a observação..."
                                        />
                                        <div className="flex gap-2 justify-end">
                                            <button
                                                type="button"
                                                onClick={() => { setShowObsInput(false); setNewObservation(''); }}
                                                className="btn btn-secondary btn-sm"
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => newObservation && observationMutation.mutate(newObservation)}
                                                className="btn btn-primary btn-sm"
                                                disabled={!newObservation || observationMutation.isPending}
                                            >
                                                {observationMutation.isPending ? 'Salvando...' : 'Salvar'}
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2 max-h-40 overflow-y-auto">
                                    {observations.length === 0 ? (
                                        <p className="text-sm text-gray-400 italic">Nenhuma observação</p>
                                    ) : (
                                        observations.map(obs => (
                                            <div key={obs.id} className="p-2 bg-gray-50 rounded text-sm">
                                                <span>{obs.content}</span>
                                                <span className="text-gray-400 text-xs">
                                                    {formatObservationDate(obs.created_at)}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Clínica */}
                        <div className="border-t pt-4">
                            <h4 className="text-sm font-medium text-gray-700 mb-3">🏥 Clínica</h4>
                            <div className="form-group">
                                <label className="form-label">Clínica do Tutor</label>
                                <select
                                    className="form-input"
                                    value={formData.clinic_id || ''}
                                    onChange={e => setFormData({ ...formData, clinic_id: e.target.value ? Number(e.target.value) : null })}
                                    disabled={!isAdminOrSuper}
                                >
                                    {clinics.map(clinic => (
                                        <option key={clinic.id} value={clinic.id}>{clinic.name}</option>
                                    ))}
                                </select>
                                {!isAdminOrSuper && (
                                    <p className="text-xs text-gray-500 mt-1">
                                        Apenas administradores podem alterar a clínica do tutor.
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Status */}
                        <div className="border-t pt-4">
                            <label className="flex items-center gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                    checked={formData.is_active}
                                    onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                                />
                                <span className="text-sm font-medium text-gray-700">Tutor Ativo</span>
                            </label>
                            <p className="text-xs text-gray-500 mt-1 ml-8">
                                Tutores inativos não são excluídos, apenas marcados como inativos.
                            </p>
                        </div>
                    </div>

                    <div className="modal-footer flex-shrink-0 bg-white border-t">
                        <button type="button" onClick={onClose} className="btn btn-secondary">
                            Cancelar
                        </button>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    const form = document.querySelector('form')
                                    if (form?.reportValidity()) {
                                        shouldCloseOnSave.current = false
                                        mutation.mutate(formData)
                                    }
                                }}
                                className="btn btn-secondary"
                                disabled={mutation.isPending || cpfExists || phoneExists || emailExists || cpfValid === false || emailValid === false}
                            >
                                {mutation.isPending ? 'Salvando...' : 'Salvar e Continuar'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const form = document.querySelector('form')
                                    if (form?.reportValidity()) {
                                        shouldCloseOnSave.current = true
                                        mutation.mutate(formData)
                                    }
                                }}
                                className="btn btn-primary"
                                disabled={mutation.isPending || cpfExists || phoneExists || emailExists || cpfValid === false || emailValid === false}
                            >
                                {mutation.isPending ? 'Salvando...' : 'Salvar'}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    )
}

// Clinic Links Modal Component
function ClinicLinksModal({ tutor, onClose }: { tutor: Tutor; onClose: () => void }) {
    const queryClient = useQueryClient()
    const [selectedLinkIds, setSelectedLinkIds] = useState<number[]>([])
    const [error, setError] = useState('')

    // Fetch linked clinics
    const { data: clinicsData, isLoading } = useQuery<{ clinics: LinkedClinic[]; count: number }>({
        queryKey: ['tutor-clinics', tutor.id],
        queryFn: async () => {
            const res = await api.get(`/api/tutors/${tutor.id}/clinics`)
            return res.data
        }
    })

    // Initialize selected links when data loads
    useEffect(() => {
        if (clinicsData?.clinics) {
            setSelectedLinkIds(clinicsData.clinics.map(c => c.link_id))
        }
    }, [clinicsData])

    // Update mutation
    const mutation = useMutation({
        mutationFn: async (linkIds: number[]) => {
            await api.patch(`/api/tutors/${tutor.id}/clinics`, linkIds)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['tutors'] })
            queryClient.invalidateQueries({ queryKey: ['tutor-clinics', tutor.id] })
            onClose()
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao atualizar clínicas')
        }
    })

    const handleToggleLink = (linkId: number) => {
        setSelectedLinkIds(prev => {
            if (prev.includes(linkId)) {
                return prev.filter(id => id !== linkId)
            } else {
                return [...prev, linkId]
            }
        })
    }

    const handleSave = () => {
        if (selectedLinkIds.length === 0) {
            setError('O tutor deve ter pelo menos 1 clínica vinculada')
            return
        }
        mutation.mutate(selectedLinkIds)
    }

    // Check if a link can be unchecked (at least 1 must remain)
    const canUncheck = (linkId: number) => {
        if (!selectedLinkIds.includes(linkId)) return true
        return selectedLinkIds.length > 1
    }

    // Format date
    const formatDate = (dateStr: string | null) => {
        if (!dateStr) return ''
        const date = new Date(dateStr)
        return date.toLocaleDateString('pt-BR')
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal max-w-md" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Gerenciar Clínicas Vinculadas</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="modal-body">
                    <p className="text-sm text-gray-600 mb-4">
                        Tutor: <strong>{tutor.name}</strong>
                    </p>

                    {error && (
                        <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg mb-4">
                            {error}
                        </div>
                    )}

                    {isLoading ? (
                        <div className="py-8 text-center text-gray-400">
                            Carregando clínicas...
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {clinicsData?.clinics.map((clinic, index) => {
                                const isSelected = selectedLinkIds.includes(clinic.link_id)
                                const canToggle = canUncheck(clinic.link_id)

                                return (
                                    <label
                                        key={`${clinic.link_id}-${index}`}
                                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${isSelected
                                            ? 'bg-primary-50 border-primary-200'
                                            : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                                            } ${!canToggle ? 'cursor-not-allowed' : ''}`}
                                    >
                                        <input
                                            type="checkbox"
                                            className="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                            checked={isSelected}
                                            onChange={() => canToggle && handleToggleLink(clinic.link_id)}
                                            disabled={!canToggle}
                                        />
                                        <div className="flex-1 flex items-center justify-between">
                                            <div>
                                                <span className="font-medium text-gray-900">{clinic.name}</span>
                                                {clinic.is_original && (
                                                    <span className="ml-2 text-xs text-primary-600 bg-primary-100 px-2 py-0.5 rounded">
                                                        Clínica Original
                                                    </span>
                                                )}
                                            </div>
                                            {clinic.shared_at && (
                                                <span className="text-xs text-gray-400">
                                                    {formatDate(clinic.shared_at)}
                                                </span>
                                            )}
                                        </div>
                                    </label>
                                )
                            })}
                        </div>
                    )}

                    {selectedLinkIds.length === 1 && (
                        <p className="text-xs text-yellow-600 mt-3">
                            ⚠️ O tutor deve permanecer vinculado a pelo menos 1 clínica.
                        </p>
                    )}
                </div>

                <div className="modal-footer">
                    <button type="button" onClick={onClose} className="btn btn-secondary">
                        Cancelar
                    </button>
                    <button
                        onClick={handleSave}
                        className="btn btn-primary"
                        disabled={mutation.isPending || selectedLinkIds.length === 0}
                    >
                        {mutation.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                </div>
            </div>
        </div>
    )
}
