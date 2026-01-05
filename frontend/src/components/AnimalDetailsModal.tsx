import { XMarkIcon, PrinterIcon, DocumentArrowDownIcon } from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'
import api from '../services/api'

interface AnimalDetailsModalProps {
    animalId: number
    onClose: () => void
}

interface AnimalDetails {
    id: number
    name: string
    species_id: number
    breed_id: number | null
    gender: string
    weight: number | null
    color: string | null
    microchip?: string
    tutor_id: number
    species?: { id: number; name: string }
    breed?: { id: number; name: string }
    tutor?: {
        id: number
        name: string
        cpf: string
        clinics?: { id: number; name: string }[]
    }
}

const genderLabels: Record<string, string> = {
    M: 'Macho',
    F: 'Fêmea',
    '': 'Não informado'
}

export default function AnimalDetailsModal({ animalId, onClose }: AnimalDetailsModalProps) {
    const { data: animal, isLoading } = useQuery<AnimalDetails>({
        queryKey: ['animal-details', animalId],
        queryFn: async () => {
            const response = await api.get(`/api/animals/${animalId}`)
            return response.data
        }
    })

    const handlePrint = () => {
        window.print()
    }

    const handlePDF = () => {
        // Placeholder - implementar geração de PDF futuramente
        alert('Funcionalidade de PDF será implementada em breve')
    }

    if (isLoading) {
        return (
            <div className="modal-backdrop" onClick={onClose}>
                <div className="modal" onClick={e => e.stopPropagation()}>
                    <div className="modal-header">
                        <h3 className="modal-title">Carregando...</h3>
                    </div>
                    <div className="modal-body">
                        <div className="flex justify-center py-8">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    if (!animal) return null

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal max-w-2xl" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">Ficha do Animal</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="modal-body space-y-6">
                    {/* Nome e Ícone */}
                    <div className="text-center pb-4 border-b">
                        <div className="text-5xl mb-2">🐾</div>
                        <h2 className="text-2xl font-bold text-gray-900">{animal.name}</h2>
                    </div>

                    {/* Informações em Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-500">Espécie</label>
                            <p className="text-gray-900">{animal.species?.name || '-'}</p>
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-500">Raça</label>
                            <p className="text-gray-900">{animal.breed?.name || '-'}</p>
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-500">Sexo</label>
                            <p className="text-gray-900">{genderLabels[animal.gender] || '-'}</p>
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-500">Peso</label>
                            <p className="text-gray-900">{animal.weight ? `${animal.weight} kg` : '-'}</p>
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-500">Cor</label>
                            <p className="text-gray-900">{animal.color || '-'}</p>
                        </div>

                        <div className="space-y-1">
                            <label className="text-sm font-medium text-gray-500">Microchip</label>
                            <p className="text-gray-900">{animal.microchip || '-'}</p>
                        </div>
                    </div>

                    {/* Tutor */}
                    <div className="pt-4 border-t">
                        <label className="text-sm font-medium text-gray-500">Tutor</label>
                        <p className="text-lg font-medium text-gray-900">{animal.tutor?.name || '-'}</p>
                        {animal.tutor?.cpf && (
                            <p className="text-sm text-gray-600">CPF: {animal.tutor.cpf}</p>
                        )}
                        {animal.tutor?.clinics && animal.tutor.clinics.length > 0 && (
                            <div className="mt-2">
                                <p className="text-xs font-medium text-gray-500 mb-1">Clínicas vinculadas:</p>
                                <div className="flex flex-wrap gap-1">
                                    {animal.tutor.clinics.map((clinic: any) => (
                                        <span key={clinic.id} className="inline-block px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">
                                            {clinic.name}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="modal-footer">
                    <button onClick={onClose} className="btn btn-secondary">
                        <XMarkIcon className="w-5 h-5" />
                        Fechar
                    </button>
                    <button onClick={handlePDF} className="btn btn-secondary">
                        <DocumentArrowDownIcon className="w-5 h-5" />
                        PDF
                    </button>
                    <button onClick={handlePrint} className="btn btn-primary">
                        <PrinterIcon className="w-5 h-5" />
                        Imprimir
                    </button>
                </div>
            </div>
        </div>
    )
}
