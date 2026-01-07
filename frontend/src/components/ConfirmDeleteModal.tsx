import { useEffect, useRef } from 'react'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'

interface ConfirmDeleteModalProps {
    isOpen: boolean
    onConfirm: () => void
    onCancel: () => void
    message?: string
    isLoading?: boolean
}

export default function ConfirmDeleteModal({
    isOpen,
    onConfirm,
    onCancel,
    message = "Excluir permanentemente?",
    isLoading = false
}: ConfirmDeleteModalProps) {
    const deleteButtonRef = useRef<HTMLButtonElement>(null)

    // Focus delete button and handle Enter key
    useEffect(() => {
        if (isOpen && deleteButtonRef.current) {
            deleteButtonRef.current.focus()
        }
    }, [isOpen])

    // Handle keyboard events
    useEffect(() => {
        if (!isOpen) return

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault()
                onCancel()
            } else if (e.key === 'Enter') {
                e.preventDefault()
                onConfirm()
            }
        }

        document.addEventListener('keydown', handleKeyDown)
        return () => document.removeEventListener('keydown', handleKeyDown)
    }, [isOpen, onConfirm, onCancel])

    if (!isOpen) return null

    return (
        <div className="confirm-delete-overlay" onClick={onCancel}>
            <div className="confirm-delete-modal" onClick={e => e.stopPropagation()}>
                <div className="confirm-delete-icon">
                    <ExclamationTriangleIcon className="w-8 h-8 text-red-500" />
                </div>
                <p className="confirm-delete-message">{message}</p>
                <div className="confirm-delete-actions">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="confirm-delete-btn cancel"
                        disabled={isLoading}
                    >
                        Cancelar
                    </button>
                    <button
                        ref={deleteButtonRef}
                        type="button"
                        onClick={onConfirm}
                        className="confirm-delete-btn delete"
                        disabled={isLoading}
                    >
                        {isLoading ? 'Excluindo...' : 'Excluir'}
                    </button>
                </div>
            </div>
        </div>
    )
}
