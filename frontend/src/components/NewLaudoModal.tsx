import { useState, useEffect, useRef } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import api from '../services/api'
import AnimalDetailModal from './AnimalDetailModal'
import RichTextEditor from './RichTextEditor'

// Templates de anamnese pré-definidos
const ANAMNESE_TEMPLATES = [
    {
        name: 'Consulta Geral',
        content: '<p><strong>Queixa Principal:</strong>&nbsp;</p><p><br></p><p><strong>Histórico:</strong>&nbsp;</p><p><br></p><p><strong>Observações:</strong>&nbsp;</p>'
    },
    {
        name: 'Exame de Sangue',
        content: '<p><strong>Motivo do exame:</strong>&nbsp;</p><p><br></p><p><strong>Jejum:</strong>&nbsp;Sim / Não</p><p><strong>Medicamentos em uso:</strong>&nbsp;</p>'
    },
    {
        name: 'Ultrassonografia',
        content: '<p><strong>Região a examinar:</strong>&nbsp;</p><p><br></p><p><strong>Suspeita clínica:</strong>&nbsp;</p><p><br></p><p><strong>Preparação:</strong>&nbsp;</p>'
    },
    {
        name: 'Raio-X',
        content: '<p><strong>Região a examinar:</strong>&nbsp;</p><p><br></p><p><strong>Posições solicitadas:</strong>&nbsp;</p><p><br></p><p><strong>Suspeita clínica:</strong>&nbsp;</p>'
    }
]

interface NewLaudoModalProps {
    onClose: () => void
}

interface Animal {
    id: number
    name: string
    tutor_id?: number
    tutor_name?: string
    tutor_cpf?: string
    tutor_last_clinic_id?: number
    tutor_clinic_name?: string
}

interface User {
    id: number
    name: string
    email: string
}

interface ExamType {
    id: number
    name: string
    is_active: boolean
}

export default function NewLaudoModal({ onClose }: NewLaudoModalProps) {
    const queryClient = useQueryClient()

    // Estados do formulário
    const [animalId, setAnimalId] = useState<number | null>(null)
    const [animalSearch, setAnimalSearch] = useState('')
    const [animalSelected, setAnimalSelected] = useState<Animal | null>(null)
    const [showAnimalDropdown, setShowAnimalDropdown] = useState(false)
    const [showAnimalDetailModal, setShowAnimalDetailModal] = useState(false)

    const [requisitanteId, setRequisitanteId] = useState<number | null>(null)
    const [requisitanteSearch, setRequisitanteSearch] = useState('')
    const [requisitanteSelected, setRequisitanteSelected] = useState<User | null>(null)
    const [showRequisitanteDropdown, setShowRequisitanteDropdown] = useState(false)

    const [tipoExame, setTipoExame] = useState('')
    const [prioridade, setPrioridade] = useState('media')
    const [descricao, setDescricao] = useState('')
    const [resultado, setResultado] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    // Estados para modo edição
    const [laudoId, setLaudoId] = useState<number | null>(null)
    const [laudoProtocolo, setLaudoProtocolo] = useState<string | null>(null)
    const isEditMode = laudoId !== null

    const animalInputRef = useRef<HTMLInputElement>(null)
    const requisitanteInputRef = useRef<HTMLInputElement>(null)

    // Debounce states
    const [debouncedAnimalSearch, setDebouncedAnimalSearch] = useState('')
    const [debouncedRequisitanteSearch, setDebouncedRequisitanteSearch] = useState('')

    // Debounce effect for animal search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedAnimalSearch(animalSearch)
        }, 300)
        return () => clearTimeout(timer)
    }, [animalSearch])

    // Debounce effect for requisitante search
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedRequisitanteSearch(requisitanteSearch)
        }, 300)
        return () => clearTimeout(timer)
    }, [requisitanteSearch])

    // Busca animais
    const { data: animals } = useQuery<{ items: Animal[] }>({
        queryKey: ['animals-search', debouncedAnimalSearch],
        queryFn: async () => {
            const response = await api.get(`/api/animals?search=${encodeURIComponent(debouncedAnimalSearch)}&per_page=10`)
            return response.data
        },
        enabled: debouncedAnimalSearch.length >= 2,
        staleTime: 0
    })

    // Busca usuários
    const { data: users } = useQuery<{ items: User[] }>({
        queryKey: ['users-search', debouncedRequisitanteSearch],
        queryFn: async () => {
            const response = await api.get(`/api/users?search=${encodeURIComponent(debouncedRequisitanteSearch)}&per_page=10`)
            return response.data
        },
        enabled: debouncedRequisitanteSearch.length >= 2,
        staleTime: 0
    })

    // Buscar tipos de exame
    const { data: examTypes } = useQuery<ExamType[]>({
        queryKey: ['exam-types'],
        queryFn: async () => {
            const response = await api.get('/api/exam-types')
            return response.data
        }
    })

    // Buscar usuário atual para verificar clínica e tipo
    const { data: currentUser } = useQuery<{ id: number; clinic_id: number; user_type: string; name: string; email: string }>({
        queryKey: ['current-user'],
        queryFn: async () => {
            const response = await api.get('/api/auth/me')
            return response.data
        }
    })

    // Verificar se é admin ou super
    const isAdminOrSuper = currentUser?.user_type === 'admin' || currentUser?.user_type === 'super'

    // Auto-selecionar usuário como requisitante se for colaborador
    useEffect(() => {
        if (currentUser && !isAdminOrSuper && !requisitanteId) {
            setRequisitanteId(currentUser.id)
            setRequisitanteSelected({
                id: currentUser.id,
                name: currentUser.name,
                email: currentUser.email
            })
        }
    }, [currentUser, isAdminOrSuper, requisitanteId])

    // Selecionar animal
    const handleSelectAnimal = (animal: Animal) => {
        setAnimalId(animal.id)
        setAnimalSelected(animal)
        setAnimalSearch('')
        setShowAnimalDropdown(false)
    }

    // Limpar seleção de animal
    const handleClearAnimal = () => {
        setAnimalId(null)
        setAnimalSelected(null)
        setAnimalSearch('')
    }

    // Estado para puxar cadastro
    const [isPuxandoCadastro, setIsPuxandoCadastro] = useState(false)

    // Verificar se precisa mostrar "Puxar Cadastro"
    const showPuxarCadastro = animalSelected?.tutor_last_clinic_id &&
        currentUser?.clinic_id &&
        animalSelected.tutor_last_clinic_id !== currentUser.clinic_id

    // Função para puxar cadastro
    const handlePuxarCadastro = async () => {
        if (!animalSelected?.tutor_id || !currentUser?.clinic_id) return

        setIsPuxandoCadastro(true)
        try {
            // Vincular tutor à clínica do usuário
            await api.post(`/api/tutors/share/${animalSelected.tutor_id}`)

            // Atualizar dados do animal selecionado
            setAnimalSelected(prev => prev ? {
                ...prev,
                tutor_last_clinic_id: currentUser.clinic_id
            } : null)

            queryClient.invalidateQueries({ queryKey: ['animals-search'] })
        } catch (error) {
            console.error('Erro ao puxar cadastro:', error)
            alert('Erro ao puxar cadastro')
        } finally {
            setIsPuxandoCadastro(false)
        }
    }

    // Selecionar requisitante
    const handleSelectRequisitante = (user: User) => {
        setRequisitanteId(user.id)
        setRequisitanteSelected(user)
        setRequisitanteSearch(user.name)
        setShowRequisitanteDropdown(false)
    }

    // Mutation para criar laudo
    const createMutation = useMutation({
        mutationFn: async (data: any) => {
            const response = await api.post('/api/laudos', data)
            return response.data
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['laudos'] })
            queryClient.invalidateQueries({ queryKey: ['laudos-kanban'] })
        }
    })

    // Mutation para atualizar laudo
    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: number; data: any }) => {
            const response = await api.put(`/api/laudos/${id}`, data)
            return response.data
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['laudos'] })
            queryClient.invalidateQueries({ queryKey: ['laudos-kanban'] })
        }
    })

    const handleSubmit = async (action: 'edit' | 'close') => {
        if (!animalId || !requisitanteId || !tipoExame) {
            alert('Preencha os campos obrigatórios')
            return
        }

        setIsSubmitting(true)
        try {
            const data = {
                titulo: animalSelected?.name || 'Laudo',
                animal_id: animalId,
                requested_by: requisitanteId,
                exam_type_id: parseInt(tipoExame),
                prioridade,
                descricao,
                resultado,
                status: 'pendente'
            }

            let result
            if (isEditMode && laudoId) {
                // Modo edição - atualizar laudo existente
                result = await updateMutation.mutateAsync({ id: laudoId, data })
            } else {
                // Modo criação - criar novo laudo
                result = await createMutation.mutateAsync(data)
            }

            if (action === 'close') {
                onClose()
            } else {
                // Salvar e Continuar - mudar para modo edição
                setLaudoId(result.id)
                setLaudoProtocolo(result.protocolo)
            }
        } catch (error) {
            console.error('Erro ao salvar laudo:', error)
            alert('Erro ao salvar laudo')
        } finally {
            setIsSubmitting(false)
        }
    }

    // Fechar dropdowns ao clicar fora
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (animalInputRef.current && !animalInputRef.current.contains(e.target as Node)) {
                setShowAnimalDropdown(false)
            }
            if (requisitanteInputRef.current && !requisitanteInputRef.current.contains(e.target as Node)) {
                setShowRequisitanteDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    return (
        <>
            <div className="modal-backdrop" onClick={onClose}>
                <div
                    className="modal max-w-2xl"
                    onClick={e => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className="modal-header">
                        <h3 className="modal-title">
                            {isEditMode ? `Editar Laudo - ${laudoProtocolo}` : 'Novo Laudo'}
                        </h3>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <XMarkIcon className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="modal-body space-y-6 max-h-[70vh] overflow-y-auto">

                        {/* Paciente (Animal) */}
                        <div className="form-group">
                            <label className="form-label">Paciente (Animal) *</label>

                            {!animalSelected ? (
                                /* Campo de busca */
                                <div className="flex gap-2">
                                    <div className="relative flex-1" ref={animalInputRef}>
                                        <input
                                            type="text"
                                            placeholder="Digite o nome do animal ou tutor..."
                                            className="form-input w-full"
                                            value={animalSearch}
                                            onChange={(e) => {
                                                setAnimalSearch(e.target.value)
                                                setShowAnimalDropdown(true)
                                            }}
                                            onFocus={() => animalSearch.length >= 2 && setShowAnimalDropdown(true)}
                                        />
                                        {showAnimalDropdown && animals?.items && animals.items.length > 0 && (
                                            <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                {animals.items.map(animal => (
                                                    <button
                                                        key={animal.id}
                                                        type="button"
                                                        onClick={() => handleSelectAnimal(animal)}
                                                        className="w-full px-4 py-2 text-left hover:bg-gray-100 border-b border-gray-100 last:border-0"
                                                    >
                                                        <span className="font-medium">{animal.name}</span>
                                                        {animal.tutor_name && (
                                                            <span className="text-gray-500 text-sm ml-2">- {animal.tutor_name}</span>
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button type="button" className="btn btn-primary whitespace-nowrap">
                                        + Novo Animal
                                    </button>
                                </div>
                            ) : (
                                /* Card azul com animal selecionado */
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                    <div className="font-medium text-gray-900">{animalSelected.name}</div>
                                    {animalSelected.tutor_name && (
                                        <div className="text-sm text-gray-600">
                                            {animalSelected.tutor_name}
                                            {animalSelected.tutor_cpf && ` - CPF: ${animalSelected.tutor_cpf}`}
                                        </div>
                                    )}
                                    <div className="flex gap-4 mt-2 text-sm">
                                        <button
                                            type="button"
                                            className="text-blue-600 hover:text-blue-800 hover:underline"
                                            onClick={() => setShowAnimalDetailModal(true)}
                                        >
                                            Ficha do Animal
                                        </button>
                                        {showPuxarCadastro && (
                                            <button
                                                type="button"
                                                className="text-amber-600 hover:text-amber-800 hover:underline"
                                                onClick={handlePuxarCadastro}
                                                disabled={isPuxandoCadastro}
                                            >
                                                {isPuxandoCadastro ? 'Puxando cadastro...' : 'Puxar Cadastro'}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            className="text-red-600 hover:text-red-800 hover:underline"
                                            onClick={handleClearAnimal}
                                        >
                                            Trocar Animal
                                        </button>
                                    </div>
                                </div>
                            )}

                            {showPuxarCadastro && (
                                <p className="text-xs text-amber-600 mt-1">Puxe o cadastro para continuar</p>
                            )}
                            {!animalSelected && (
                                <p className="text-xs text-gray-500 mt-1">Digite pelo menos 2 caracteres para buscar</p>
                            )}
                        </div>

                        {/* Profissional Requisitante */}
                        <div className="form-group">
                            <label className="form-label">Profissional Requisitante *</label>

                            {/* Colaborador: apenas card fixo sem opção de troca */}
                            {!isAdminOrSuper && requisitanteSelected && (
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                    <div className="font-medium text-gray-900">{requisitanteSelected.name}</div>
                                    <div className="text-sm text-gray-600">{requisitanteSelected.email}</div>
                                </div>
                            )}

                            {/* Admin/Super: campo de busca ou card com ações */}
                            {isAdminOrSuper && (
                                <>
                                    {!requisitanteSelected ? (
                                        /* Campo de busca */
                                        <div className="flex gap-2">
                                            <div className="relative flex-1" ref={requisitanteInputRef}>
                                                <input
                                                    type="text"
                                                    placeholder="Digite nome, e-mail ou usuário..."
                                                    className="form-input w-full"
                                                    value={requisitanteSearch}
                                                    onChange={(e) => {
                                                        setRequisitanteSearch(e.target.value)
                                                        setShowRequisitanteDropdown(true)
                                                        if (!e.target.value) {
                                                            setRequisitanteId(null)
                                                            setRequisitanteSelected(null)
                                                        }
                                                    }}
                                                    onFocus={() => requisitanteSearch.length >= 2 && setShowRequisitanteDropdown(true)}
                                                />
                                                {showRequisitanteDropdown && users?.items && users.items.length > 0 && (
                                                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                        {users.items.map(user => (
                                                            <button
                                                                key={user.id}
                                                                type="button"
                                                                onClick={() => handleSelectRequisitante(user)}
                                                                className="w-full px-4 py-2 text-left hover:bg-gray-100 border-b border-gray-100 last:border-0"
                                                            >
                                                                <span className="font-medium">{user.name}</span>
                                                                <span className="text-gray-500 text-sm ml-2">({user.email})</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                            <button type="button" className="btn btn-success whitespace-nowrap">
                                                + Novo
                                            </button>
                                        </div>
                                    ) : (
                                        /* Card com profissional selecionado */
                                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                            <div className="font-medium text-gray-900">{requisitanteSelected.name}</div>
                                            <div className="text-sm text-gray-600">{requisitanteSelected.email}</div>
                                            <div className="flex gap-4 mt-2 text-sm">
                                                <button
                                                    type="button"
                                                    className="text-blue-600 hover:text-blue-800 hover:underline"
                                                    onClick={() => { /* TODO: Abrir ficha do profissional */ }}
                                                >
                                                    Ficha do Profissional
                                                </button>
                                                <button
                                                    type="button"
                                                    className="text-red-600 hover:text-red-800 hover:underline"
                                                    onClick={() => {
                                                        setRequisitanteId(null)
                                                        setRequisitanteSelected(null)
                                                        setRequisitanteSearch('')
                                                    }}
                                                >
                                                    Trocar Profissional
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {!requisitanteSelected && (
                                        <p className="text-xs text-gray-500 mt-1">Digite pelo menos 2 caracteres para buscar</p>
                                    )}
                                </>
                            )}

                            {isAdminOrSuper && (
                                <p className="text-xs text-gray-500 mt-1">Não pode ser alterado após criação.</p>
                            )}
                        </div>

                        {/* Tipo de Exame e Prioridade */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">Tipo de Exame *</label>
                                <select
                                    className="form-select"
                                    value={tipoExame}
                                    onChange={(e) => setTipoExame(e.target.value)}
                                >
                                    <option value="">Selecione...</option>
                                    {examTypes?.map(et => (
                                        <option key={et.id} value={String(et.id)}>{et.name}</option>
                                    ))}
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Não pode ser alterado após criação.</p>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Prioridade *</label>
                                <select
                                    className="form-select"
                                    value={prioridade}
                                    onChange={(e) => setPrioridade(e.target.value)}
                                >
                                    <option value="baixa">Baixa</option>
                                    <option value="media">Média</option>
                                    <option value="alta">Alta</option>
                                </select>
                            </div>
                        </div>

                        {/* Descrição / Anamnese */}
                        <div className="form-group">
                            <label className="form-label">Descrição / Anamnese</label>
                            <RichTextEditor
                                value={descricao}
                                onChange={setDescricao}
                                placeholder="Descreva o motivo do exame, histórico clínico..."
                                minHeight="100px"
                                templates={ANAMNESE_TEMPLATES}
                            />
                        </div>

                        {/* Resultado do Exame */}
                        <div className="form-group">
                            <label className="form-label">Resultado do Exame</label>
                            <RichTextEditor
                                value={resultado}
                                onChange={setResultado}
                                placeholder="Descreva o resultado do exame..."
                                minHeight="120px"
                            />
                        </div>

                    </div>

                    {/* Footer */}
                    <div className="modal-footer">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary"
                            disabled={isSubmitting}
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSubmit('edit')}
                            className="btn btn-secondary"
                            disabled={isSubmitting || !!showPuxarCadastro}
                            title={showPuxarCadastro ? 'Puxe o cadastro do animal antes de salvar' : ''}
                        >
                            {isSubmitting ? 'Salvando...' : 'Salvar e Continuar'}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSubmit('close')}
                            className="btn btn-primary"
                            disabled={isSubmitting || !!showPuxarCadastro}
                            title={showPuxarCadastro ? 'Puxe o cadastro do animal antes de salvar' : ''}
                        >
                            {isSubmitting ? 'Salvando...' : 'Salvar'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Modal Ficha do Animal */}
            {
                showAnimalDetailModal && animalId && (
                    <AnimalDetailModal
                        animalId={animalId}
                        onClose={() => setShowAnimalDetailModal(false)}
                    />
                )
            }
        </>
    )
}
