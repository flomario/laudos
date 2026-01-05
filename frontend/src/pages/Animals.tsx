import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import TutorDetailsModal from '../components/TutorDetailsModal'
import AnimalDetailsModal from '../components/AnimalDetailsModal'
import {
    PlusIcon,
    MagnifyingGlassIcon,
    PencilSquareIcon,
    TrashIcon,
    XMarkIcon,
    ArrowDownTrayIcon,
    ArrowUpTrayIcon,
    SparklesIcon,
    TagIcon
} from '@heroicons/react/24/outline'

interface Animal {
    id: number
    name: string
    species_id: number
    breed_id: number | null
    tutor_id: number | null
    gender: string
    birth_date: string | null
    weight: number | null
    color: string | null
    microchip?: string
    is_active: boolean
    created_at: string
    tutor_name?: string
    tutor_animals_count?: number
    tutor_clinic_name?: string
}

interface Species {
    id: number
    name: string
}

interface Breed {
    id: number
    name: string
    species_id: number
}

interface AnimalList {
    items: Animal[]
    total: number
    page: number
    per_page: number
    pages: number
}

const genderLabels: Record<string, string> = {
    M: 'Macho',
    F: 'Fêmea',
    U: 'Indefinido'
}

export default function Animals() {
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [showModal, setShowModal] = useState(false)
    const [showSpeciesModal, setShowSpeciesModal] = useState(false)
    const [showBreedsModal, setShowBreedsModal] = useState(false)
    const [editingAnimal, setEditingAnimal] = useState<Animal | null>(null)
    const [selectedAnimalId, setSelectedAnimalId] = useState<number | null>(null)
    const [showAnimalDetailsModal, setShowAnimalDetailsModal] = useState(false)

    // Fetch current user
    const { data: user } = useQuery<{ id: number; name: string; clinic_id: number; user_type: string }>({
        queryKey: ['current-user'],
        queryFn: async () => {
            const res = await api.get('/api/auth/me')
            return res.data
        }
    })

    // Fetch clinic name based on user's clinic_id
    const { data: clinic } = useQuery<{ id: number; name: string }>({
        queryKey: ['clinic', user?.clinic_id],
        queryFn: async () => {
            if (!user?.clinic_id) return null
            const res = await api.get(`/api/clinics/${user.clinic_id}`)
            return res.data
        },
        enabled: !!user?.clinic_id
    })
    const userClinicName = clinic?.name || ''

    const queryClient = useQueryClient()

    const { data: speciesList } = useQuery<Species[]>({
        queryKey: ['species'],
        queryFn: async () => {
            const response = await api.get('/api/species')
            return response.data
        }
    })

    const { data, isLoading } = useQuery<AnimalList>({
        queryKey: ['animals', page, search],
        queryFn: async () => {
            const params = new URLSearchParams({ page: String(page), per_page: '20' })
            if (search) params.append('search', search)
            const response = await api.get(`/api/animals?${params}`)
            return response.data
        }
    })

    const deleteMutation = useMutation({
        mutationFn: (id: number) => api.delete(`/api/animals/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['animals'] })
        }
    })

    const handleDelete = (animal: Animal) => {
        if (confirm(`Deseja realmente desativar o animal "${animal.name}"?`)) {
            deleteMutation.mutate(animal.id)
        }
    }

    const handleEdit = (animal: Animal) => {
        setEditingAnimal(animal)
        setShowModal(true)
    }

    const handleNew = () => {
        setEditingAnimal(null)
        setShowModal(true)
    }

    const getSpeciesName = (id: number) => {
        return speciesList?.find(s => s.id === id)?.name || '-'
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">
                        Animais{userClinicName && ` em ${userClinicName}`}
                    </h1>
                    <p className="text-gray-500">Gerencie os animais cadastrados</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setShowSpeciesModal(true)}
                        className="btn btn-secondary"
                    >
                        <SparklesIcon className="w-5 h-5" />
                        Espécies
                    </button>
                    <button
                        onClick={() => setShowBreedsModal(true)}
                        className="btn btn-secondary"
                    >
                        <TagIcon className="w-5 h-5" />
                        Raças
                    </button>
                    <button onClick={handleNew} className="btn btn-primary">
                        <PlusIcon className="w-5 h-5" />
                        Novo Animal
                    </button>
                </div>
            </div>

            {/* Search */}
            <div className="card mb-6">
                <div className="relative max-w-md">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Buscar por nome ou microchip..."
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
                                <th>Espécie</th>
                                <th>Sexo</th>
                                <th>Peso</th>
                                <th>Cor</th>
                                <th>Status</th>
                                <th className="text-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {isLoading ? (
                                [...Array(5)].map((_, i) => (
                                    <tr key={i}>
                                        <td><div className="skeleton h-4 w-24" /></td>
                                        <td><div className="skeleton h-4 w-20" /></td>
                                        <td><div className="skeleton h-4 w-16" /></td>
                                        <td><div className="skeleton h-4 w-12" /></td>
                                        <td><div className="skeleton h-4 w-16" /></td>
                                        <td><div className="skeleton h-4 w-16" /></td>
                                        <td><div className="skeleton h-4 w-16 ml-auto" /></td>
                                    </tr>
                                ))
                            ) : data?.items.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-8 text-gray-500">
                                        Nenhum animal encontrado
                                    </td>
                                </tr>
                            ) : (
                                data?.items.map((animal) => (
                                    <tr key={animal.id}>
                                        <td className="font-medium">
                                            <button
                                                onClick={() => {
                                                    setSelectedAnimalId(animal.id);
                                                    setShowAnimalDetailsModal(true);
                                                }}
                                                className="flex items-center gap-2 text-left hover:text-primary-600 transition-colors w-full"
                                            >
                                                <div className="flex flex-col">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xl">🐾</span>
                                                        <span className="underline decoration-dotted underline-offset-2">{animal.name}</span>
                                                    </div>
                                                    {animal.tutor_name && (
                                                        <div className="flex flex-col ml-7">
                                                            <span className="text-sm text-gray-500">
                                                                {animal.tutor_name}
                                                                {animal.tutor_animals_count !== undefined && (
                                                                    <span className="ml-1">({String(animal.tutor_animals_count).padStart(2, '0')})</span>
                                                                )}
                                                            </span>
                                                            {(user?.user_type === 'super' || user?.user_type === 'admin') && animal.tutor_clinic_name && (
                                                                <span className="text-xs text-gray-400">
                                                                    {animal.tutor_clinic_name}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </button>
                                        </td>
                                        <td>{getSpeciesName(animal.species_id)}</td>
                                        <td>{genderLabels[animal.gender] || animal.gender}</td>
                                        <td>{animal.weight ? `${animal.weight} kg` : '-'}</td>
                                        <td>{animal.color || '-'}</td>
                                        <td>
                                            <span className={`badge ${animal.is_active ? 'badge-success' : 'badge-gray'}`}>
                                                {animal.is_active ? 'Ativo' : 'Inativo'}
                                            </span>
                                        </td>
                                        <td className="text-right">
                                            <button
                                                onClick={() => handleEdit(animal)}
                                                className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded"
                                            >
                                                <PencilSquareIcon className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => user?.user_type === 'super' || user?.user_type === 'admin' ? handleDelete(animal) : undefined}
                                                disabled={user?.user_type !== 'super' && user?.user_type !== 'admin'}
                                                className={`p-1.5 rounded ${user?.user_type === 'super' || user?.user_type === 'admin'
                                                    ? 'text-gray-500 hover:text-red-600 hover:bg-red-50 cursor-pointer'
                                                    : 'text-gray-300 cursor-not-allowed'
                                                    }`}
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
                <AnimalModal
                    animal={editingAnimal}
                    speciesList={speciesList || []}
                    onClose={() => setShowModal(false)}
                    onAnimalSaved={(savedAnimal) => setEditingAnimal(savedAnimal)}
                />
            )}

            {/* Species Modal */}
            {showSpeciesModal && (
                <SpeciesModal onClose={() => setShowSpeciesModal(false)} />
            )}

            {/* Breeds Modal */}
            {showBreedsModal && (
                <BreedsModal
                    speciesList={speciesList || []}
                    onClose={() => setShowBreedsModal(false)}
                />
            )}

            {/* Animal Details Modal */}
            {showAnimalDetailsModal && selectedAnimalId && (
                <AnimalDetailsModal
                    animalId={selectedAnimalId}
                    onClose={() => setShowAnimalDetailsModal(false)}
                />
            )}
        </div>
    )
}

// Modal Component
function AnimalModal({
    animal,
    speciesList,
    onClose,
    onAnimalSaved
}: {
    animal: Animal | null
    speciesList: Species[]
    onClose: () => void
    onAnimalSaved?: (animal: Animal) => void
}) {
    const [formData, setFormData] = useState({
        name: animal?.name || '',
        species_id: animal?.species_id || 0,
        breed_id: animal?.breed_id || 0,
        gender: animal?.gender || '',
        weight: animal?.weight || '',
        color: animal?.color || '',
        tutor_id: animal?.tutor_id || 0,
        microchip: animal?.microchip || '',
    })
    const [tutorSearch, setTutorSearch] = useState('')
    const [showTutorDropdown, setShowTutorDropdown] = useState(false)
    const [selectedTutor, setSelectedTutor] = useState<{ id: number; name: string; cpf: string; is_linked?: boolean } | null>(null)
    const [showTutorDetailsModal, setShowTutorDetailsModal] = useState(false)
    const [isPulling, setIsPulling] = useState(false)
    const [error, setError] = useState('')
    const continueEditingRef = useRef(false)

    const queryClient = useQueryClient()

    const { data: breeds } = useQuery<Breed[]>({
        queryKey: ['breeds', formData.species_id],
        queryFn: async () => {
            const response = await api.get(`/api/species/${formData.species_id}/breeds`)
            return response.data
        },
        enabled: !!formData.species_id
    })

    // Fetch tutor autocomplete
    const { data: tutorResults = [] } = useQuery<{ id: number; name: string; cpf: string; clinic_id: number; is_linked: boolean }[]>({
        queryKey: ['tutors-search', tutorSearch],
        queryFn: async () => {
            if (tutorSearch.length < 2) return []
            const response = await api.get(`/api/tutors/autocomplete?q=${encodeURIComponent(tutorSearch)}`)
            return response.data
        },
        enabled: tutorSearch.length >= 2
    })

    const mutation = useMutation({
        mutationFn: async (data: any) => {
            if (animal) {
                return api.put(`/api/animals/${animal.id}`, data)
            }
            return api.post('/api/animals', data)
        },
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['animals'] })
            if (!continueEditingRef.current) {
                onClose()
            } else {
                // Keep modal open and transform to edit mode
                if (onAnimalSaved) {
                    onAnimalSaved(response.data);
                }
                continueEditingRef.current = false;
            }
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar')
        }
    })

    const handleSubmit = (e: React.FormEvent, continueEditing: boolean = false) => {
        e.preventDefault()
        setError('');

        // Validações
        if (!formData.name) {
            setError('Nome do Pet é obrigatório');
            return;
        }
        if (!formData.species_id || formData.species_id === 0) {
            setError('Espécie é obrigatória. Selecione uma opção.');
            return;
        }
        if (!formData.breed_id || formData.breed_id === 0) {
            setError('Raça é obrigatória. Selecione uma opção.');
            return;
        }
        if (!formData.tutor_id || formData.tutor_id === 0) {
            setError('Tutor do Pet é obrigatório. Selecione um tutor.');
            return;
        }

        continueEditingRef.current = continueEditing;

        const data = {
            ...formData,
            weight: formData.weight ? parseFloat(String(formData.weight)) : null,
            breed_id: formData.breed_id || null,
            gender: formData.gender || null,
        }
        mutation.mutate(data)
    }

    // Share Tutor Mutation (Puxar Cadastro)
    const shareTutorMutation = useMutation({
        mutationFn: async (tutorId: number) => {
            return api.post(`/api/tutors/share/${tutorId}`)
        },
        onSuccess: () => {
            // Update selectedTutor to is_linked = true
            if (selectedTutor) {
                setSelectedTutor({ ...selectedTutor, is_linked: true });
            }
            setIsPulling(false);
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao puxar cadastro');
            setIsPulling(false);
        }
    })

    const handlePullTutor = () => {
        if (!selectedTutor) return;
        setIsPulling(true);
        setError('');
        shareTutorMutation.mutate(selectedTutor.id);
    }

    const handleTrocarTutor = () => {
        setSelectedTutor(null);
        setFormData({ ...formData, tutor_id: 0 });
        setTutorSearch('');
    }

    // Load existing tutor when editing
    useEffect(() => {
        if (animal?.tutor_id) {
            // Fetch tutor data
            api.get(`/api/tutors/${animal.tutor_id}`)
                .then(response => {
                    const tutor = response.data;
                    setSelectedTutor({
                        id: tutor.id,
                        name: tutor.name,
                        cpf: tutor.cpf,
                        is_linked: true
                    });
                })
                .catch(err => {
                    console.error('Error loading tutor:', err);
                });
        }
    }, [animal?.tutor_id]);

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">
                        {animal ? 'Editar Animal' : 'Novo Animal'}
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
                            <label className="form-label">Nome do Pet *</label>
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
                                <label className="form-label">Espécie *</label>
                                <select
                                    className="form-select"
                                    value={formData.species_id}
                                    onChange={e => setFormData({
                                        ...formData,
                                        species_id: parseInt(e.target.value),
                                        breed_id: 0
                                    })}
                                    required
                                >
                                    <option value="">Selecione...</option>
                                    {speciesList.map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Raça</label>
                                <select
                                    className="form-select"
                                    value={formData.breed_id || ''}
                                    onChange={e => setFormData({
                                        ...formData,
                                        breed_id: e.target.value ? parseInt(e.target.value) : 0
                                    })}
                                    required
                                >
                                    <option value="">Selecione...</option>
                                    {breeds?.map(b => (
                                        <option key={b.id} value={b.id}>{b.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div className="form-group">
                                <label className="form-label">Sexo</label>
                                <select
                                    className="form-select"
                                    value={formData.gender}
                                    onChange={e => setFormData({ ...formData, gender: e.target.value })}
                                >
                                    <option value="">Selecione...</option>
                                    <option value="M">Macho</option>
                                    <option value="F">Fêmea</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Peso (kg)</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    className="form-input"
                                    value={formData.weight}
                                    onChange={e => setFormData({ ...formData, weight: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Cor</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.color}
                                    onChange={e => setFormData({ ...formData, color: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Tutor Search Field */}
                        <div className="form-group relative">
                            <label className="form-label">Tutor do Pet *</label>

                            {/* Search Input - only visible when no tutor selected */}
                            {!selectedTutor && (
                                <>
                                    <input
                                        id="tutor-search-input"
                                        type="text"
                                        className="form-input"
                                        value={tutorSearch}
                                        onChange={e => {
                                            setTutorSearch(e.target.value);
                                            setShowTutorDropdown(true);
                                            if (!e.target.value) {
                                                setFormData({ ...formData, tutor_id: 0 });
                                                setSelectedTutor(null);
                                            }
                                        }}
                                        onFocus={() => setShowTutorDropdown(true)}
                                        onBlur={() => setTimeout(() => setShowTutorDropdown(false), 200)}
                                        placeholder="Buscar tutor por nome..."
                                        autoComplete="off"
                                    />

                                    {/* Tutor Dropdown */}
                                    {showTutorDropdown && tutorSearch.length >= 2 && tutorResults.length > 0 && (
                                        <div className="fixed z-[9999] w-full bg-white border rounded-lg shadow-xl max-h-48 overflow-y-auto mt-1"
                                            style={{
                                                top: document.getElementById('tutor-search-input')?.getBoundingClientRect().bottom || 0,
                                                left: document.getElementById('tutor-search-input')?.getBoundingClientRect().left || 0,
                                                width: document.getElementById('tutor-search-input')?.getBoundingClientRect().width || 300
                                            }}
                                        >
                                            {tutorResults.map(tutor => (
                                                <button
                                                    key={tutor.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedTutor({
                                                            id: tutor.id,
                                                            name: tutor.name,
                                                            cpf: tutor.cpf,
                                                            is_linked: tutor.is_linked
                                                        });
                                                        setFormData({ ...formData, tutor_id: tutor.id });
                                                        setTutorSearch(tutor.name);
                                                        setShowTutorDropdown(false);
                                                    }}
                                                    className="w-full text-left px-4 py-2 hover:bg-gray-50 focus:outline-none focus:bg-gray-50"
                                                >
                                                    <div className="font-medium text-gray-900">{tutor.name}</div>
                                                    <div className="text-sm text-gray-500">
                                                        CPF: {tutor.cpf || 'Não informado'}
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {showTutorDropdown && tutorSearch.length >= 2 && tutorResults.length === 0 && (
                                        <div className="absolute z-50 w-full bg-white border rounded-lg shadow-lg p-3 text-gray-500 text-sm mt-1">
                                            Nenhum tutor encontrado
                                        </div>
                                    )}

                                </>
                            )}

                            {selectedTutor && (
                                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                    <div className="flex justify-between items-start">
                                        <div className="flex-1">
                                            <div className="font-medium text-blue-900">{selectedTutor.name}</div>
                                            <div className="text-sm text-blue-700">CPF: {selectedTutor.cpf}</div>
                                        </div>
                                    </div>

                                    {/* Action Links */}
                                    <div className="mt-3 flex gap-3 border-t border-blue-200 pt-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowTutorDetailsModal(true)}
                                            className="text-sm text-blue-600 hover:text-blue-800 font-medium underline"
                                        >
                                            📋 Ficha do Tutor
                                        </button>

                                        {!selectedTutor.is_linked && (
                                            <button
                                                type="button"
                                                onClick={handlePullTutor}
                                                disabled={isPulling}
                                                className="text-sm text-yellow-600 hover:text-yellow-800 font-medium underline disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {isPulling ? '⏳ Puxando cadastro...' : '🔗 Puxar Cadastro'}
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={handleTrocarTutor}
                                            className="text-sm text-red-600 hover:text-red-800 font-medium underline"
                                        >
                                            🔄 Trocar Tutor
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Microchip Field */}
                        <div className="form-group">
                            <label className="form-label">Microchip</label>
                            <input
                                type="text"
                                className="form-input"
                                value={formData.microchip}
                                onChange={e => setFormData({ ...formData, microchip: e.target.value })}
                                placeholder="Número do microchip (opcional)"
                            />
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" onClick={onClose} className="btn btn-secondary">
                            Cancelar
                        </button>
                        <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={mutation.isPending}
                            onClick={(e: any) => handleSubmit(e, true)}
                        >
                            {mutation.isPending ? 'Salvando...' : 'Salvar e Continuar'}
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

            {/* Tutor Details Modal - Overlay on top */}
            {showTutorDetailsModal && selectedTutor && (
                <TutorDetailsModal
                    tutorId={selectedTutor.id}
                    onClose={() => setShowTutorDetailsModal(false)}
                />
            )}
        </div>
    )
}

// Species Modal Component
function SpeciesModal({ onClose }: { onClose: () => void }) {
    const [name, setName] = useState('')
    const [nameExists, setNameExists] = useState(false)
    const [error, setError] = useState('')
    const [importMessage, setImportMessage] = useState('')
    const fileInputRef = useRef<HTMLInputElement>(null)

    const queryClient = useQueryClient()

    // Verificar unicidade
    const checkUnique = async (value: string) => {
        if (value.length < 2) return
        try {
            const response = await api.get(`/api/species/check-unique?name=${encodeURIComponent(value)}`)
            setNameExists(response.data.exists)
        } catch {
            setNameExists(false)
        }
    }

    const handleNameChange = (value: string) => {
        setName(value)
        checkUnique(value)
    }

    const mutation = useMutation({
        mutationFn: async () => {
            return api.post('/api/species', { name })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['species'] })
            setName('')
            setNameExists(false)
            setError('')
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar')
        }
    })

    const importMutation = useMutation({
        mutationFn: async (file: File) => {
            const formData = new FormData()
            formData.append('file', file)
            return api.post('/api/species/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 300000 // 5 minutos para arquivos grandes
            })
        },
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['species'] })
            setImportMessage(response.data.message)
            setError('')
        },
        onError: (err: any) => {
            const detail = err.response?.data?.detail || err.message || 'Erro ao importar'
            setError(detail)
            setImportMessage('')
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!name || nameExists) return
        mutation.mutate()
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            importMutation.mutate(file)
        }
    }

    const handleExport = async () => {
        try {
            const response = await api.get('/api/species/export', {
                responseType: 'blob'
            })
            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', 'especies.xlsx')
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.URL.revokeObjectURL(url)
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Erro ao exportar')
        }
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Gerenciar Espécies</h3>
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
                        {importMessage && (
                            <div className="p-3 bg-green-50 text-green-600 text-sm rounded-lg">
                                {importMessage}
                            </div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Nome da Espécie *</label>
                            <input
                                type="text"
                                className={`form-input ${nameExists ? 'border-yellow-500' : ''}`}
                                value={name}
                                onChange={e => handleNameChange(e.target.value)}
                                placeholder="Ex: Canina, Felina, Ave..."
                                required
                            />
                            {nameExists && (
                                <p className="text-xs text-yellow-600 mt-1">Esta espécie já está cadastrada</p>
                            )}
                        </div>

                        <div className="border-t pt-4">
                            <label className="form-label mb-2">Importar / Exportar Excel</label>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".xlsx,.xls"
                                onChange={handleFileChange}
                                className="hidden"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="btn btn-secondary flex-1"
                                    disabled={importMutation.isPending}
                                >
                                    <ArrowUpTrayIcon className="w-5 h-5" />
                                    {importMutation.isPending ? 'Importando...' : 'Importar'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleExport}
                                    className="btn btn-secondary flex-1"
                                >
                                    <ArrowDownTrayIcon className="w-5 h-5" />
                                    Baixar Modelo
                                </button>
                            </div>
                            <p className="text-xs text-gray-500 mt-2">
                                Formato: Coluna A com nomes das espécies (sem cabeçalho)
                            </p>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" onClick={onClose} className="btn btn-secondary">
                            Fechar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={mutation.isPending || !name || nameExists}
                        >
                            {mutation.isPending ? 'Salvando...' : 'Adicionar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

// Breeds Modal Component
function BreedsModal({ speciesList, onClose }: { speciesList: Species[], onClose: () => void }) {
    const [name, setName] = useState('')
    const [speciesId, setSpeciesId] = useState<number | null>(speciesList[0]?.id || null)
    const [speciesSearch, setSpeciesSearch] = useState('')
    const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false)
    const [nameExists, setNameExists] = useState(false)
    const [error, setError] = useState('')
    const [importMessage, setImportMessage] = useState('')
    const fileInputRef = useRef<HTMLInputElement>(null)

    const queryClient = useQueryClient()

    // Filtrar espécies pela busca
    const filteredSpecies = speciesSearch.length >= 2
        ? speciesList.filter(s => s.name.toLowerCase().includes(speciesSearch.toLowerCase()))
        : speciesList

    // Verificar unicidade
    const checkUnique = async (breedName: string, sId: number | null) => {
        if (breedName.length < 2 || !sId) return
        try {
            const response = await api.get(`/api/species/breeds/check-unique?name=${encodeURIComponent(breedName)}&species_id=${sId}`)
            setNameExists(response.data.exists)
        } catch {
            setNameExists(false)
        }
    }

    const handleNameChange = (value: string) => {
        setName(value)
        checkUnique(value, speciesId)
    }

    const handleSpeciesSelect = (species: Species) => {
        setSpeciesId(species.id)
        setSpeciesSearch(species.name)
        setShowSpeciesDropdown(false)
        checkUnique(name, species.id)
    }

    const mutation = useMutation({
        mutationFn: async () => {
            return api.post(`/api/species/${speciesId}/breeds`, { name, species_id: speciesId })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['breeds'] })
            queryClient.invalidateQueries({ queryKey: ['species'] })
            setName('')
            setNameExists(false)
            setError('')
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar')
        }
    })

    const importMutation = useMutation({
        mutationFn: async (file: File) => {
            const formData = new FormData()
            formData.append('file', file)
            return api.post('/api/species/breeds/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 300000 // 5 minutos para arquivos grandes
            })
        },
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['breeds'] })
            queryClient.invalidateQueries({ queryKey: ['species'] })
            setImportMessage(response.data.message)
            setError('')
        },
        onError: (err: any) => {
            const detail = err.response?.data?.detail || err.message || 'Erro ao importar'
            setError(detail)
            setImportMessage('')
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!name || !speciesId || nameExists) return
        mutation.mutate()
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            importMutation.mutate(file)
        }
    }

    const handleExport = async () => {
        try {
            const response = await api.get('/api/species/breeds/export', {
                responseType: 'blob'
            })
            const url = window.URL.createObjectURL(new Blob([response.data]))
            const link = document.createElement('a')
            link.href = url
            link.setAttribute('download', 'racas.xlsx')
            document.body.appendChild(link)
            link.click()
            link.remove()
            window.URL.revokeObjectURL(url)
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Erro ao exportar')
        }
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Gerenciar Raças</h3>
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
                        {importMessage && (
                            <div className="p-3 bg-green-50 text-green-600 text-sm rounded-lg">
                                {importMessage}
                            </div>
                        )}

                        <div className="form-group relative">
                            <label className="form-label">Espécie *</label>
                            <input
                                type="text"
                                className="form-input"
                                value={speciesSearch}
                                onChange={e => {
                                    setSpeciesSearch(e.target.value)
                                    setShowSpeciesDropdown(true)
                                }}
                                onFocus={() => setShowSpeciesDropdown(true)}
                                placeholder="Digite para buscar espécie..."
                                required
                            />
                            {showSpeciesDropdown && filteredSpecies.length > 0 && (
                                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                    {filteredSpecies.map(s => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            className="w-full px-4 py-2 text-left hover:bg-gray-50 first:rounded-t-lg last:rounded-b-lg"
                                            onClick={() => handleSpeciesSelect(s)}
                                        >
                                            {s.name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="form-group">
                            <label className="form-label">Nome da Raça *</label>
                            <input
                                type="text"
                                className={`form-input ${nameExists ? 'border-yellow-500' : ''}`}
                                value={name}
                                onChange={e => handleNameChange(e.target.value)}
                                placeholder="Ex: Labrador, Persa, Calopsita..."
                                required
                            />
                            {nameExists && (
                                <p className="text-xs text-yellow-600 mt-1">Esta raça já está cadastrada nesta espécie</p>
                            )}
                        </div>

                        <div className="border-t pt-4">
                            <label className="form-label mb-2">Importar / Exportar Excel</label>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".xlsx,.xls"
                                onChange={handleFileChange}
                                className="hidden"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="btn btn-secondary flex-1"
                                    disabled={importMutation.isPending}
                                >
                                    <ArrowUpTrayIcon className="w-5 h-5" />
                                    {importMutation.isPending ? 'Importando...' : 'Importar'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleExport}
                                    className="btn btn-secondary flex-1"
                                >
                                    <ArrowDownTrayIcon className="w-5 h-5" />
                                    Baixar Modelo
                                </button>
                            </div>
                            <p className="text-xs text-gray-500 mt-2">
                                Formato: Coluna A = Espécie, Coluna B = Raça (sem cabeçalho)
                            </p>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button type="button" onClick={onClose} className="btn btn-secondary">
                            Fechar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={mutation.isPending || !name || !speciesId || nameExists}
                        >
                            {mutation.isPending ? 'Salvando...' : 'Adicionar'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
