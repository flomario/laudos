import { useState } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../services/api'
import RichTextEditor from './RichTextEditor'

interface ExamType {
    id: number
    name: string
    template_content: string | null
    template_active: boolean
}

interface TemplateEditorModalProps {
    examType: ExamType
    onClose: () => void
}

export default function TemplateEditorModal({ examType, onClose }: TemplateEditorModalProps) {
    const queryClient = useQueryClient()
    const [content, setContent] = useState(examType.template_content || '')
    const [isActive, setIsActive] = useState(examType.template_active)

    // Mutation para salvar
    const saveMutation = useMutation({
        mutationFn: async () => {
            return api.put(`/api/exam-types/${examType.id}`, {
                template_content: content,
                template_active: isActive
            })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['exam-types-for-templates'] })
            queryClient.invalidateQueries({ queryKey: ['exam-types'] })
            onClose()
        },
        onError: (error: any) => {
            alert('Erro ao salvar template: ' + (error.response?.data?.detail || error.message))
        }
    })

    const handleSave = () => {
        saveMutation.mutate()
    }

    return (
        <div className="modal-backdrop template-editor-backdrop" onClick={(e) => e.stopPropagation()}>
            <div className="modal max-w-2xl" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="modal-header">
                    <h2 className="text-lg font-semibold text-gray-900">
                        Template: {examType.name}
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
                    {/* Checkbox para ativar template */}
                    <div className="mb-4">
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isActive}
                                onChange={(e) => setIsActive(e.target.checked)}
                                className="w-5 h-5 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                            />
                            <span className="font-medium text-gray-900">
                                Template ativo
                            </span>
                            <span className="text-sm text-gray-500">
                                (aparecerá no dropdown ao criar laudos)
                            </span>
                        </label>
                    </div>

                    {/* Editor */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Conteúdo do Template
                        </label>
                        <RichTextEditor
                            value={content}
                            onChange={setContent}
                            placeholder="Digite o conteúdo padrão para este tipo de exame..."
                            minHeight="250px"
                        />
                    </div>
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-secondary"
                        disabled={saveMutation.isPending}
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        className="btn btn-primary"
                        disabled={saveMutation.isPending}
                    >
                        {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                </div>
            </div>
        </div>
    )
}
