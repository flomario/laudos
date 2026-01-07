import { useState } from 'react'
import { XMarkIcon, DocumentTextIcon } from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'
import api from '../services/api'
import TemplateEditorModal from './TemplateEditorModal'

interface ExamType {
    id: number
    name: string
    description: string | null
    is_active: boolean
    template_content: string | null
    template_active: boolean
}

interface TemplatesModalProps {
    isOpen: boolean
    onClose: () => void
}

export default function TemplatesModal({ isOpen, onClose }: TemplatesModalProps) {
    const [selectedExamType, setSelectedExamType] = useState<ExamType | null>(null)

    // Buscar tipos de exame ativos
    const { data: examTypes, isLoading, refetch } = useQuery<ExamType[]>({
        queryKey: ['exam-types-for-templates'],
        queryFn: async () => {
            const response = await api.get('/api/exam-types?include_inactive=false')
            return response.data
        },
        enabled: isOpen
    })

    const handleExamTypeClick = (examType: ExamType) => {
        setSelectedExamType(examType)
    }

    const handleEditorClose = () => {
        setSelectedExamType(null)
        refetch() // Recarregar lista após editar
    }

    if (!isOpen) return null

    return (
        <>
            <div className="modal-backdrop" onClick={(e) => e.stopPropagation()}>
                <div className="modal max-w-lg" onClick={(e) => e.stopPropagation()}>
                    {/* Header */}
                    <div className="modal-header">
                        <h2 className="text-lg font-semibold text-gray-900">
                            Templates de Laudo
                        </h2>
                        <button
                            onClick={onClose}
                            className="p-1 rounded-full hover:bg-gray-100 transition-colors"
                        >
                            <XMarkIcon className="w-5 h-5 text-gray-500" />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="modal-body">
                        <p className="text-sm text-gray-500 mb-4">
                            Selecione um tipo de exame para editar seu template:
                        </p>

                        {isLoading ? (
                            <div className="space-y-2">
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className="skeleton h-14 w-full rounded-lg" />
                                ))}
                            </div>
                        ) : examTypes && examTypes.length > 0 ? (
                            <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                {examTypes.map((examType) => (
                                    <button
                                        key={examType.id}
                                        onClick={() => handleExamTypeClick(examType)}
                                        className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 hover:border-primary-300 transition-all text-left"
                                    >
                                        <div className={`p-2 rounded-lg ${examType.template_active ? 'bg-green-100' : 'bg-gray-100'}`}>
                                            <DocumentTextIcon className={`w-5 h-5 ${examType.template_active ? 'text-green-600' : 'text-gray-400'}`} />
                                        </div>
                                        <div className="flex-1">
                                            <div className="font-medium text-gray-900">
                                                {examType.name}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                                {examType.template_active ? (
                                                    <span className="text-green-600">Template ativo</span>
                                                ) : examType.template_content ? (
                                                    <span className="text-gray-500">Template desativado</span>
                                                ) : (
                                                    <span className="text-gray-400">Sem template</span>
                                                )}
                                            </div>
                                        </div>
                                        <span className="text-gray-400">→</span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500">
                                Nenhum tipo de exame cadastrado
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="modal-footer">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary"
                        >
                            Fechar
                        </button>
                    </div>
                </div>
            </div>

            {/* Editor Modal (abre por cima) */}
            {selectedExamType && (
                <TemplateEditorModal
                    examType={selectedExamType}
                    onClose={handleEditorClose}
                />
            )}
        </>
    )
}
