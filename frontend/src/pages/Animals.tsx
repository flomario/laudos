import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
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
    is_active: boolean
    created_at: string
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
                    <h1 className="text-2xl font-bold text-gray-900">Animais</h1>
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
                                            <div className="flex items-center gap-2">
                                                <span className="text-xl">🐾</span>
                                                {animal.name}
                                            </div>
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
                                                onClick={() => handleDelete(animal)}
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
                <AnimalModal
                    animal={editingAnimal}
                    speciesList={speciesList || []}
                    onClose={() => setShowModal(false)}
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
        </div>
    )
}

// Modal Component
function AnimalModal({
    animal,
    speciesList,
    onClose
}: {
    animal: Animal | null
    speciesList: Species[]
    onClose: () => void
}) {
    const [formData, setFormData] = useState({
        name: animal?.name || '',
        species_id: animal?.species_id || (speciesList[0]?.id || 1),
        breed_id: animal?.breed_id || null,
        gender: animal?.gender || 'U',
        weight: animal?.weight || '',
        color: animal?.color || '',
    })
    const [error, setError] = useState('')

    const queryClient = useQueryClient()

    const { data: breeds } = useQuery<Breed[]>({
        queryKey: ['breeds', formData.species_id],
        queryFn: async () => {
            const response = await api.get(`/api/species/${formData.species_id}/breeds`)
            return response.data
        },
        enabled: !!formData.species_id
    })

    const mutation = useMutation({
        mutationFn: async (data: any) => {
            if (animal) {
                return api.put(`/api/animals/${animal.id}`, data)
            }
            return api.post('/api/animals', data)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['animals'] })
            onClose()
        },
        onError: (err: any) => {
            setError(err.response?.data?.detail || 'Erro ao salvar')
        }
    })

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        const data = {
            ...formData,
            weight: formData.weight ? parseFloat(String(formData.weight)) : null,
            breed_id: formData.breed_id || null,
        }
        mutation.mutate(data)
    }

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
                                <label className="form-label">Espécie *</label>
                                <select
                                    className="form-select"
                                    value={formData.species_id}
                                    onChange={e => setFormData({
                                        ...formData,
                                        species_id: parseInt(e.target.value),
                                        breed_id: null
                                    })}
                                    required
                                >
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
                                        breed_id: e.target.value ? parseInt(e.target.value) : null
                                    })}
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
                                    <option value="M">Macho</option>
                                    <option value="F">Fêmea</option>
                                    <option value="U">Indefinido</option>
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
