import { useQuery } from '@tanstack/react-query'
import { XMarkIcon } from '@heroicons/react/24/outline'
import api from '../services/api'

interface ClinicLink {
    clinic_id: number
    clinic_name: string
    is_original: boolean
}

interface TutorObservation {
    id: number
    content: string
    created_at: string
}

interface TutorDetails {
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
    clinic_links: ClinicLink[]
    observations: TutorObservation[]
    created_at: string
    updated_at: string
}

interface TutorDetailsModalProps {
    tutorId: number
    onClose: () => void
}

export default function TutorDetailsModal({ tutorId, onClose }: TutorDetailsModalProps) {
    const { data: tutor, isLoading, error } = useQuery<TutorDetails>({
        queryKey: ['tutor-details', tutorId],
        queryFn: async () => {
            const res = await api.get(`/api/tutors/${tutorId}/details`)
            return res.data
        }
    })

    const handlePrint = () => {
        window.print()
    }

    const handleSavePDF = () => {
        // Simple approach: use browser's print to PDF
        alert('Use o botão Imprimir e selecione "Salvar como PDF" no diálogo de impressão')
        handlePrint()
    }

    if (isLoading) {
        return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-8">
                    <p>Carregando...</p>
                </div>
            </div>
        )
    }

    if (error || !tutor) {
        return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
                <div className="bg-white rounded-lg p-8" onClick={e => e.stopPropagation()}>
                    <p className="text-red-600">Erro ao carregar dados do tutor</p>
                    <button onClick={onClose} className="btn btn-secondary mt-4">Fechar</button>
                </div>
            </div>
        )
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full m-4 max-h-[90vh] overflow-y-auto print:max-h-none print:shadow-none" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between print:hidden">
                    <h2 className="text-2xl font-bold text-gray-900">Ficha do Tutor - {tutor.name}</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Print-only header */}
                <div className="hidden print:block border-b pb-4 mb-4">
                    <h1 className="text-3xl font-bold text-center">Ficha do Tutor</h1>
                    <p className="text-center text-gray-600 mt-2">{tutor.name}</p>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Dados Pessoais */}
                    <section>
                        <h3 className="text-lg font-semibold text-gray-900 mb-3 border-b pb-2">Dados Pessoais</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-gray-500">Nome</label>
                                <p className="text-gray-900">{tutor.name}</p>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-500">CPF</label>
                                <p className="text-gray-900">{tutor.cpf || '-'}</p>
                            </div>
                            {tutor.document_number && (
                                <>
                                    <div>
                                        <label className="text-sm font-medium text-gray-500">RG</label>
                                        <p className="text-gray-900">{tutor.document_number}</p>
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium text-gray-500">Órgão Emissor</label>
                                        <p className="text-gray-900">{tutor.document_issuer || '-'} / {tutor.document_uf || '-'}</p>
                                    </div>
                                </>
                            )}
                        </div>
                    </section>

                    {/* Contato */}
                    <section>
                        <h3 className="text-lg font-semibold text-gray-900 mb-3 border-b pb-2">Contato</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-gray-500">Telefone Principal</label>
                                <p className="text-gray-900">{tutor.phone}</p>
                            </div>
                            {tutor.phone2 && (
                                <div>
                                    <label className="text-sm font-medium text-gray-500">Telefone Secundário</label>
                                    <p className="text-gray-900">{tutor.phone2}</p>
                                </div>
                            )}
                            {tutor.email && (
                                <div className="col-span-2">
                                    <label className="text-sm font-medium text-gray-500">E-mail</label>
                                    <p className="text-gray-900">{tutor.email}</p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Endereço */}
                    {tutor.address && (
                        <section>
                            <h3 className="text-lg font-semibold text-gray-900 mb-3 border-b pb-2">Endereço</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="text-sm font-medium text-gray-500">Logradouro</label>
                                    <p className="text-gray-900">{tutor.address}{tutor.number ? `, ${tutor.number}` : ''}</p>
                                </div>
                                {tutor.complement && (
                                    <div>
                                        <label className="text-sm font-medium text-gray-500">Complemento</label>
                                        <p className="text-gray-900">{tutor.complement}</p>
                                    </div>
                                )}
                                <div>
                                    <label className="text-sm font-medium text-gray-500">Bairro</label>
                                    <p className="text-gray-900">{tutor.neighborhood || '-'}</p>
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-gray-500">Cidade/UF</label>
                                    <p className="text-gray-900">{tutor.city || '-'} / {tutor.state || '-'}</p>
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-gray-500">CEP</label>
                                    <p className="text-gray-900">{tutor.cep || '-'}</p>
                                </div>
                            </div>
                        </section>
                    )}

                    {/* Clínicas Vinculadas */}
                    <section>
                        <h3 className="text-lg font-semibold text-gray-900 mb-3 border-b pb-2">Clínicas Vinculadas</h3>
                        <div className="space-y-2">
                            {tutor.clinic_links.map((link) => (
                                <div key={link.clinic_id} className="flex items-center gap-2">
                                    <span className="text-gray-900">{link.clinic_name}</span>
                                    {link.is_original && (
                                        <span className="text-xs bg-primary-100 text-primary-800 px-2 py-1 rounded">Original</span>
                                    )}
                                </div>
                            ))}
                            {tutor.clinic_links.length === 0 && (
                                <p className="text-gray-500">Nenhuma clínica vinculada</p>
                            )}
                        </div>
                    </section>

                    {/* Observações */}
                    {tutor.observations.length > 0 && (
                        <section>
                            <h3 className="text-lg font-semibold text-gray-900 mb-3 border-b pb-2">Observações</h3>
                            <div className="space-y-3">
                                {tutor.observations.map((obs) => (
                                    <div key={obs.id} className="bg-gray-50 p-3 rounded">
                                        <p className="text-gray-900">{obs.content}</p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {new Date(obs.created_at).toLocaleDateString('pt-BR')}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="border-t px-6 py-4 flex gap-2 justify-end print:hidden">
                    <button onClick={handleSavePDF} className="btn btn-secondary">
                        Salvar PDF
                    </button>
                    <button onClick={handlePrint} className="btn btn-secondary">
                        Imprimir
                    </button>
                    <button onClick={onClose} className="btn btn-primary">
                        Fechar
                    </button>
                </div>
            </div>
        </div>
    )
}
