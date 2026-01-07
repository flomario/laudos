import { useState, useEffect } from 'react'
import { XMarkIcon, TrashIcon, ArrowDownTrayIcon, DocumentIcon, PhotoIcon } from '@heroicons/react/24/outline'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import api from '../services/api'
import RichTextEditor from './RichTextEditor'
import FileUploadZone from './FileUploadZone'
import AttachmentPreviewPanel from './AttachmentPreviewPanel'
import ConfirmDeleteModal from './ConfirmDeleteModal'

interface EditLaudoModalProps {
    laudoId: number
    onClose: () => void
}

interface Laudo {
    id: number
    protocolo: string
    titulo: string
    descricao: string | null
    resultado: string | null
    status: string
    prioridade: string
    exam_type_id: number | null
    animal_id: number | null
    requested_by: number | null
    paciente_nome: string | null
    tutor_nome: string | null
}

interface ExamType {
    id: number
    name: string
    is_active: boolean
    template_content?: string | null
    template_active?: boolean
}

interface Attachment {
    id: number
    laudo_id: number
    filename: string
    original_name: string
    type: string
    mime_type: string
    size: number
    path: string
    thumbnail_path: string | null
    preview_path?: string | null
    storage_disk: string
    external_id: string | null
    file_url?: string
    thumbnail_url?: string
    preview_url?: string
    created_at: string
}

// Helper para formatar tamanho de arquivo
function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function EditLaudoModal({ laudoId, onClose }: EditLaudoModalProps) {
    const queryClient = useQueryClient()

    // Estados do formulário
    const [descricao, setDescricao] = useState('')
    const [resultado, setResultado] = useState('')
    const [prioridade, setPrioridade] = useState('media')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [attachmentFiles, setAttachmentFiles] = useState<{ file: File; preview?: string; type: 'image' | 'pdf' | 'dicom' | 'other' }[]>([])
    const [attachmentToDelete, setAttachmentToDelete] = useState<number | null>(null)

    // Buscar dados do laudo
    const { data: laudo, isLoading: isLoadingLaudo } = useQuery<Laudo>({
        queryKey: ['laudo', laudoId],
        queryFn: async () => {
            const response = await api.get(`/api/laudos/${laudoId}`)
            return response.data
        }
    })

    // Buscar tipos de exame
    const { data: examTypes } = useQuery<ExamType[]>({
        queryKey: ['exam-types'],
        queryFn: async () => {
            const response = await api.get('/api/exam-types?include_inactive=true')
            return response.data
        }
    })

    // Buscar anexos existentes
    const { data: attachmentsData, refetch: refetchAttachments } = useQuery<{ items: Attachment[]; total: number }>({
        queryKey: ['laudo-attachments', laudoId],
        queryFn: async () => {
            const response = await api.get(`/api/attachments/laudo/${laudoId}`)
            return response.data
        }
    })

    // Mutation para deletar anexo
    const deleteAttachmentMutation = useMutation({
        mutationFn: async (attachmentId: number) => {
            await api.delete(`/api/attachments/${attachmentId}`)
        },
        onSuccess: () => {
            refetchAttachments()
        }
    })

    // Preencher formulário quando laudo carregar
    useEffect(() => {
        if (laudo) {
            setDescricao(laudo.descricao || '')
            setResultado(laudo.resultado || '')
            setPrioridade(laudo.prioridade)
        }
    }, [laudo])

    // Mutation para atualizar laudo
    const updateMutation = useMutation({
        mutationFn: async (data: any) => {
            const response = await api.put(`/api/laudos/${laudoId}`, data)
            return response.data
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['laudos'] })
            queryClient.invalidateQueries({ queryKey: ['laudos-kanban'] })
            queryClient.invalidateQueries({ queryKey: ['laudo', laudoId] })
        }
    })

    const handleSubmit = async (action: 'save' | 'close') => {
        setIsSubmitting(true)
        try {
            const data = {
                descricao,
                resultado,
                prioridade
            }

            await updateMutation.mutateAsync(data)

            // Upload arquivos anexados
            if (attachmentFiles.length > 0) {
                const formData = new FormData()
                attachmentFiles.forEach(attachment => {
                    formData.append('files', attachment.file)
                })

                try {
                    await api.post(`/api/attachments/laudo/${laudoId}`, formData, {
                        headers: {
                            'Content-Type': 'multipart/form-data'
                        },
                        timeout: 120000 // 2 minutos para uploads grandes
                    })
                    // Limpar arquivos após upload bem-sucedido
                    setAttachmentFiles([])
                    // Recarregar anexos existentes
                    queryClient.invalidateQueries({ queryKey: ['laudo-attachments', laudoId] })
                } catch (uploadError) {
                    console.error('Erro ao enviar anexos:', uploadError)
                    alert('Laudo salvo, mas houve erro ao enviar alguns anexos.')
                }
            }

            if (action === 'close') {
                onClose()
            }
        } catch (error) {
            console.error('Erro ao salvar laudo:', error)
            alert('Erro ao salvar laudo')
        } finally {
            setIsSubmitting(false)
        }
    }

    if (isLoadingLaudo) {
        return (
            <div className="modal-backdrop">
                <div className="modal max-w-2xl">
                    <div className="modal-body flex justify-center items-center py-12">
                        <div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full"></div>
                        <span className="ml-3 text-gray-600">Carregando laudo...</span>
                    </div>
                </div>
            </div>
        )
    }

    // Check if we have saved image attachments for preview panel
    const savedAttachments = attachmentsData?.items || []
    const hasImageAttachments = savedAttachments.length > 0 &&
        savedAttachments.some((att: Attachment) => att.mime_type?.startsWith('image/') || att.mime_type === 'application/dicom' || att.type === 'dicom' || att.type === 'image')

    return (
        <div className="modal-backdrop">
            <div className={`dual-modal-container ${hasImageAttachments ? 'with-preview' : ''}`}>
                {/* Main Modal */}
                <div className="modal max-w-2xl flex-shrink-0" onClick={e => e.stopPropagation()}>
                    {/* Header */}
                    <div className="modal-header">
                        <h3 className="modal-title">
                            Editar Laudo - {laudo?.protocolo}
                        </h3>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <XMarkIcon className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="modal-body space-y-6 max-h-[70vh] overflow-y-auto">
                        {/* Info do Paciente (read-only) */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <span className="text-xs text-gray-500">Paciente</span>
                                    <p className="font-medium text-gray-900">{laudo?.paciente_nome || 'Não informado'}</p>
                                </div>
                                <div>
                                    <span className="text-xs text-gray-500">Tutor</span>
                                    <p className="font-medium text-gray-900">{laudo?.tutor_nome || 'Não informado'}</p>
                                </div>
                            </div>
                        </div>

                        {/* Tipo de Exame e Prioridade */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="form-group">
                                <label className="form-label">Tipo de Exame</label>
                                <div className="form-input bg-gray-50 text-gray-700">
                                    {examTypes?.find(et => et.id === laudo?.exam_type_id)?.name || 'Não informado'}
                                </div>
                                <p className="text-xs text-gray-400 mt-1">Não pode ser alterado</p>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Prioridade</label>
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
                                templates={examTypes?.filter(et => et.template_active && et.template_content).map(et => ({
                                    name: et.name,
                                    content: et.template_content || ''
                                })) || []}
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
                                templates={examTypes?.filter(et => et.template_active && et.template_content).map(et => ({
                                    name: et.name,
                                    content: et.template_content || ''
                                })) || []}
                            />
                        </div>

                        {/* Área de Anexos */}
                        <div className="form-group">
                            <label className="form-label">Anexos</label>
                            <FileUploadZone
                                files={attachmentFiles}
                                onFilesChange={setAttachmentFiles}
                                maxFiles={10}
                                disabled={isSubmitting}
                            />
                            <p className="text-xs text-gray-500 mt-2">
                                Os arquivos serão enviados ao salvar o laudo.
                            </p>

                            {/* Lista de Anexos Salvos */}
                            {attachmentsData && attachmentsData.items.length > 0 && (
                                <div className="mt-4">
                                    <p className="text-sm font-medium text-gray-700 mb-2">
                                        Anexos Salvos ({attachmentsData.total})
                                    </p>
                                    <div className="space-y-2">
                                        {attachmentsData.items.map(attachment => (
                                            <div
                                                key={attachment.id}
                                                className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg"
                                            >
                                                {/* Ícone */}
                                                <div className="flex-shrink-0">
                                                    {attachment.type === 'image' ? (
                                                        <PhotoIcon className="w-8 h-8 text-green-500" />
                                                    ) : attachment.type === 'dicom' ? (
                                                        <DocumentIcon className="w-8 h-8 text-blue-500" />
                                                    ) : (
                                                        <DocumentIcon className="w-8 h-8 text-red-500" />
                                                    )}
                                                </div>

                                                {/* Info */}
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium text-gray-900 truncate">
                                                        {attachment.original_name}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {formatFileSize(attachment.size)}
                                                        {attachment.type === 'dicom' && (
                                                            <span className="ml-2 text-blue-600 font-medium">DICOM</span>
                                                        )}
                                                        {attachment.storage_disk === 'google' && (
                                                            <span className="ml-2 text-green-600">Drive</span>
                                                        )}
                                                    </p>
                                                </div>

                                                {/* Actions */}
                                                <div className="flex gap-1">
                                                    <a
                                                        href={`/api/attachments/${attachment.id}/download`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Download"
                                                    >
                                                        <ArrowDownTrayIcon className="w-5 h-5" />
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => setAttachmentToDelete(attachment.id)}
                                                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title="Excluir"
                                                        disabled={deleteAttachmentMutation.isPending}
                                                    >
                                                        <TrashIcon className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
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
                            onClick={() => handleSubmit('save')}
                            className="btn btn-secondary"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Salvando...' : 'Salvar e Continuar'}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSubmit('close')}
                            className="btn btn-primary"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Salvando...' : 'Salvar'}
                        </button>
                    </div>
                </div>

                {/* Preview Panel - only show when there are saved image attachments */}
                {hasImageAttachments && (
                    <AttachmentPreviewPanel attachments={savedAttachments} />
                )}
            </div>

            {/* Confirm Delete Modal */}
            <ConfirmDeleteModal
                isOpen={attachmentToDelete !== null}
                onConfirm={() => {
                    if (attachmentToDelete) {
                        deleteAttachmentMutation.mutate(attachmentToDelete)
                    }
                    setAttachmentToDelete(null)
                }}
                onCancel={() => setAttachmentToDelete(null)}
                isLoading={deleteAttachmentMutation.isPending}
            />
        </div>
    )
}
