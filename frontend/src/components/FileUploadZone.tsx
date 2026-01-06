import { useState, useRef, useCallback } from 'react'
import { CloudArrowUpIcon, XMarkIcon, DocumentIcon, PhotoIcon } from '@heroicons/react/24/outline'

interface AttachmentFile {
    file: File
    preview?: string
    type: 'image' | 'pdf' | 'dicom' | 'other'
}

interface FileUploadZoneProps {
    files: AttachmentFile[]
    onFilesChange: (files: AttachmentFile[]) => void
    maxFiles?: number
    disabled?: boolean
}

const ACCEPTED_TYPES = {
    'image/jpeg': 'image',
    'image/jpg': 'image',
    'image/png': 'image',
    'application/pdf': 'pdf',
    'application/dicom': 'dicom',
} as const

const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf', '.dcm']

export default function FileUploadZone({
    files,
    onFilesChange,
    maxFiles = 10,
    disabled = false
}: FileUploadZoneProps) {
    const [isDragOver, setIsDragOver] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const getFileType = (file: File): AttachmentFile['type'] => {
        const mimeType = file.type as keyof typeof ACCEPTED_TYPES
        if (ACCEPTED_TYPES[mimeType]) {
            return ACCEPTED_TYPES[mimeType]
        }
        // Check extension for DICOM files
        if (file.name.toLowerCase().endsWith('.dcm')) {
            return 'dicom'
        }
        return 'other'
    }

    const createPreview = (file: File): Promise<string | undefined> => {
        return new Promise((resolve) => {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader()
                reader.onload = (e) => resolve(e.target?.result as string)
                reader.readAsDataURL(file)
            } else {
                resolve(undefined)
            }
        })
    }

    const processFiles = useCallback(async (newFiles: FileList | File[]) => {
        const filesArray = Array.from(newFiles)
        const validFiles: AttachmentFile[] = []

        for (const file of filesArray) {
            const extension = '.' + file.name.split('.').pop()?.toLowerCase()
            const isValidExtension = ACCEPTED_EXTENSIONS.includes(extension)

            if (!isValidExtension) {
                alert(`Arquivo "${file.name}" não é suportado. Tipos aceitos: JPG, PNG, PDF, DCM`)
                continue
            }

            if (files.length + validFiles.length >= maxFiles) {
                alert(`Máximo de ${maxFiles} arquivos permitidos`)
                break
            }

            const type = getFileType(file)
            const preview = await createPreview(file)

            validFiles.push({ file, preview, type })
        }

        if (validFiles.length > 0) {
            onFilesChange([...files, ...validFiles])
        }
    }, [files, maxFiles, onFilesChange])

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault()
        if (!disabled) {
            setIsDragOver(true)
        }
    }

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault()
        setIsDragOver(false)
    }

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault()
        setIsDragOver(false)

        if (disabled) return

        const droppedFiles = e.dataTransfer.files
        await processFiles(droppedFiles)
    }

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            await processFiles(e.target.files)
        }
        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    const handleRemoveFile = (index: number) => {
        const newFiles = files.filter((_, i) => i !== index)
        onFilesChange(newFiles)
    }

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return bytes + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    }

    const getFileIcon = (type: AttachmentFile['type']) => {
        switch (type) {
            case 'image':
                return <PhotoIcon className="w-8 h-8 text-green-500" />
            case 'pdf':
                return <DocumentIcon className="w-8 h-8 text-red-500" />
            case 'dicom':
                return <DocumentIcon className="w-8 h-8 text-blue-500" />
            default:
                return <DocumentIcon className="w-8 h-8 text-gray-500" />
        }
    }

    return (
        <div className="space-y-4">
            {/* Drop Zone */}
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !disabled && fileInputRef.current?.click()}
                className={`
                    border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all
                    ${isDragOver
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-300 hover:border-gray-400 bg-gray-50'
                    }
                    ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
            >
                <CloudArrowUpIcon className={`w-12 h-12 mx-auto mb-3 ${isDragOver ? 'text-primary-500' : 'text-gray-400'}`} />
                <p className="text-gray-700 font-medium">
                    {isDragOver ? 'Solte os arquivos aqui' : 'Arraste arquivos ou clique para selecionar'}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                    JPG, PNG, PDF ou DICOM (até {maxFiles} arquivos)
                </p>
            </div>

            {/* Hidden Input */}
            <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.pdf,.dcm"
                onChange={handleFileSelect}
                className="hidden"
                disabled={disabled}
            />

            {/* File List */}
            {files.length > 0 && (
                <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-700">
                        Arquivos selecionados ({files.length}/{maxFiles})
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                        {files.map((attachment, index) => (
                            <div
                                key={index}
                                className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg"
                            >
                                {/* Preview ou Ícone */}
                                <div className="flex-shrink-0">
                                    {attachment.preview ? (
                                        <img
                                            src={attachment.preview}
                                            alt={attachment.file.name}
                                            className="w-12 h-12 object-cover rounded"
                                        />
                                    ) : (
                                        getFileIcon(attachment.type)
                                    )}
                                </div>

                                {/* Info */}
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-gray-900 truncate">
                                        {attachment.file.name}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        {formatFileSize(attachment.file.size)}
                                        {attachment.type === 'dicom' && (
                                            <span className="ml-2 text-blue-600 font-medium">DICOM</span>
                                        )}
                                    </p>
                                </div>

                                {/* Remove Button */}
                                {!disabled && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            handleRemoveFile(index)
                                        }}
                                        className="flex-shrink-0 p-1 text-gray-400 hover:text-red-500 transition-colors"
                                        title="Remover arquivo"
                                    >
                                        <XMarkIcon className="w-5 h-5" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
