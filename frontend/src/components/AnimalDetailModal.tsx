import { XMarkIcon } from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'
import api from '../services/api'

interface AnimalDetailModalProps {
    animalId: number
    onClose: () => void
}

interface AnimalDetail {
    id: number
    name: string
    gender: string
    birth_date?: string
    weight?: number
    color?: string
    microchip?: string
    notes?: string
    is_active: boolean
    species?: { id: number; name: string }
    breed?: { id: number; name: string }
    tutor?: {
        id: number
        name: string
        cpf?: string
        phone?: string
        email?: string
        clinics?: { id: number; name: string }[]
    }
    clinic?: { id: number; name: string }
    created_at: string
    updated_at: string
}

export default function AnimalDetailModal({ animalId, onClose }: AnimalDetailModalProps) {
    // Buscar detalhes do animal
    const { data: animal, isLoading } = useQuery<AnimalDetail>({
        queryKey: ['animal-detail', animalId],
        queryFn: async () => {
            const response = await api.get(`/api/animals/${animalId}`)
            return response.data
        }
    })

    // Calcular idade
    const calculateAge = (birthDate?: string) => {
        if (!birthDate) return null
        const birth = new Date(birthDate)
        const now = new Date()
        const years = now.getFullYear() - birth.getFullYear()
        const months = now.getMonth() - birth.getMonth()

        if (years > 0) {
            return `${years} ano${years > 1 ? 's' : ''}${months > 0 ? ` e ${months} mes${months > 1 ? 'es' : ''}` : ''}`
        }
        return `${months} mes${months > 1 ? 'es' : ''}`
    }

    return (
        <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 60 }}>
            <div className="modal max-w-2xl" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="modal-header">
                    <h3 className="modal-title">Ficha do Animal</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="modal-body max-h-[70vh] overflow-y-auto">
                    {isLoading ? (
                        <div className="text-center py-8 text-gray-500">Carregando...</div>
                    ) : animal ? (
                        <div className="space-y-6">
                            {/* Dados do Animal */}
                            <div>
                                <h4 className="font-medium text-gray-900 mb-3 border-b pb-2">Dados do Animal</h4>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-gray-500">Nome:</span>
                                        <span className="ml-2 font-medium">{animal.name}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Espécie:</span>
                                        <span className="ml-2">{animal.species?.name || '-'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Raça:</span>
                                        <span className="ml-2">{animal.breed?.name || '-'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Sexo:</span>
                                        <span className="ml-2">{animal.gender === 'M' ? 'Macho' : animal.gender === 'F' ? 'Fêmea' : '-'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Idade:</span>
                                        <span className="ml-2">{calculateAge(animal.birth_date) || '-'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Peso:</span>
                                        <span className="ml-2">{animal.weight ? `${animal.weight} kg` : '-'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Cor:</span>
                                        <span className="ml-2">{animal.color || '-'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Microchip:</span>
                                        <span className="ml-2">{animal.microchip || '-'}</span>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-gray-500">Status:</span>
                                        <span className={`ml-2 ${animal.is_active ? 'text-green-600' : 'text-red-600'}`}>
                                            {animal.is_active ? 'Ativo' : 'Inativo'}
                                        </span>
                                    </div>
                                    {animal.notes && (
                                        <div className="col-span-2">
                                            <span className="text-gray-500">Observações:</span>
                                            <p className="mt-1 text-gray-700">{animal.notes}</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Dados do Tutor */}
                            {animal.tutor && (
                                <div>
                                    <h4 className="font-medium text-gray-900 mb-3 border-b pb-2">Dados do Tutor</h4>
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <span className="text-gray-500">Nome:</span>
                                            <span className="ml-2 font-medium">{animal.tutor.name}</span>
                                        </div>
                                        <div>
                                            <span className="text-gray-500">CPF:</span>
                                            <span className="ml-2">{animal.tutor.cpf || '-'}</span>
                                        </div>
                                        {animal.tutor.phone && (
                                            <div>
                                                <span className="text-gray-500">Telefone:</span>
                                                <span className="ml-2">{animal.tutor.phone}</span>
                                            </div>
                                        )}
                                        {animal.tutor.email && (
                                            <div>
                                                <span className="text-gray-500">Email:</span>
                                                <span className="ml-2">{animal.tutor.email}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Clínicas Vinculadas */}
                            {animal.tutor?.clinics && animal.tutor.clinics.length > 0 && (
                                <div>
                                    <h4 className="font-medium text-gray-900 mb-3 border-b pb-2">Clínicas Vinculadas</h4>
                                    <div className="space-y-2">
                                        {animal.tutor.clinics.map(clinic => (
                                            <div key={clinic.id} className="text-sm bg-gray-50 rounded px-3 py-2">
                                                {clinic.name}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Clínica de Origem */}
                            {animal.clinic && (
                                <div>
                                    <h4 className="font-medium text-gray-900 mb-3 border-b pb-2">Clínica de Origem</h4>
                                    <div className="text-sm bg-gray-50 rounded px-3 py-2">
                                        {animal.clinic.name}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-gray-500">Animal não encontrado</div>
                    )}
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-primary"
                    >
                        Fechar
                    </button>
                </div>
            </div>
        </div>
    )
}
