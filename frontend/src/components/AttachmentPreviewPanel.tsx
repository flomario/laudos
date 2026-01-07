import { useState } from 'react'
import { PhotoIcon } from '@heroicons/react/24/outline'
import ImageLightbox from './ImageLightbox'

interface Attachment {
    id: number
    original_name: string
    mime_type: string
    thumbnail_url?: string
    preview_url?: string
    file_url?: string
}

interface AttachmentPreviewPanelProps {
    attachments: Attachment[]
    title?: string
}

export default function AttachmentPreviewPanel({ attachments, title = "Preview das Imagens" }: AttachmentPreviewPanelProps) {
    const [lightboxOpen, setLightboxOpen] = useState(false)
    const [lightboxIndex, setLightboxIndex] = useState(0)

    // Filter only images (not PDFs) - check both mime_type and type fields
    const imageAttachments = attachments.filter(att =>
        att.mime_type?.startsWith('image/') ||
        att.mime_type === 'application/dicom' ||
        (att as any).type === 'dicom' ||
        (att as any).type === 'image'
    )

    if (imageAttachments.length === 0) {
        return null
    }

    // Prepare images for lightbox
    const lightboxImages = imageAttachments.map(att => ({
        url: att.preview_url || att.file_url || '',
        name: att.original_name
    }))

    const handleImageClick = (index: number) => {
        setLightboxIndex(index)
        setLightboxOpen(true)
    }

    return (
        <>
            <div className="preview-panel">
                {/* Header */}
                <div className="preview-panel-header">
                    <h3 className="preview-panel-title">{title}</h3>
                    <span className="preview-panel-count">{imageAttachments.length}</span>
                </div>

                {/* Preview list */}
                <div className="preview-panel-body">
                    {imageAttachments.map((attachment, index) => (
                        <div
                            key={attachment.id}
                            className="preview-item"
                            onClick={() => handleImageClick(index)}
                        >
                            {/* Use thumbnail_url, fallback to preview_url, then file_url */}
                            {(attachment.thumbnail_url || attachment.preview_url || attachment.file_url) ? (
                                <img
                                    src={attachment.thumbnail_url || attachment.preview_url || attachment.file_url}
                                    alt={attachment.original_name}
                                    className="preview-item-image"
                                    loading="lazy"
                                />
                            ) : (
                                <div className="preview-item-placeholder">
                                    <PhotoIcon className="w-8 h-8 text-gray-400" />
                                </div>
                            )}
                            <span className="preview-item-name">
                                {attachment.original_name}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Lightbox */}
            {lightboxOpen && (
                <ImageLightbox
                    images={lightboxImages}
                    initialIndex={lightboxIndex}
                    onClose={() => setLightboxOpen(false)}
                />
            )}
        </>
    )
}
