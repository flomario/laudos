import { useState, useEffect, useCallback } from 'react'
import { XMarkIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline'

interface ImageLightboxProps {
    images: { url: string; name: string }[]
    initialIndex: number
    onClose: () => void
}

export default function ImageLightbox({ images, initialIndex, onClose }: ImageLightboxProps) {
    const [currentIndex, setCurrentIndex] = useState(initialIndex)

    const currentImage = images[currentIndex]
    const hasMultiple = images.length > 1

    const goToPrevious = useCallback(() => {
        setCurrentIndex(prev => (prev === 0 ? images.length - 1 : prev - 1))
    }, [images.length])

    const goToNext = useCallback(() => {
        setCurrentIndex(prev => (prev === images.length - 1 ? 0 : prev + 1))
    }, [images.length])

    // Keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose()
            } else if (e.key === 'ArrowLeft' && hasMultiple) {
                goToPrevious()
            } else if (e.key === 'ArrowRight' && hasMultiple) {
                goToNext()
            }
        }

        document.addEventListener('keydown', handleKeyDown)
        return () => document.removeEventListener('keydown', handleKeyDown)
    }, [onClose, goToPrevious, goToNext, hasMultiple])

    // Prevent scroll on body when lightbox is open
    useEffect(() => {
        document.body.style.overflow = 'hidden'
        return () => {
            document.body.style.overflow = ''
        }
    }, [])

    return (
        <div className="lightbox-overlay">
            {/* Close button */}
            <button
                className="lightbox-close"
                onClick={onClose}
                aria-label="Fechar"
            >
                <XMarkIcon className="w-8 h-8" />
            </button>

            {/* Previous button */}
            {hasMultiple && (
                <button
                    className="lightbox-nav lightbox-nav-prev"
                    onClick={goToPrevious}
                    aria-label="Anterior"
                >
                    <ChevronLeftIcon className="w-10 h-10" />
                </button>
            )}

            {/* Image container */}
            <div className="lightbox-content">
                <img
                    src={currentImage.url}
                    alt={currentImage.name}
                    className="lightbox-image"
                />

                {/* Image counter */}
                {hasMultiple && (
                    <div className="lightbox-counter">
                        {currentIndex + 1} / {images.length}
                    </div>
                )}

                {/* Image name */}
                <div className="lightbox-caption">
                    {currentImage.name}
                </div>
            </div>

            {/* Next button */}
            {hasMultiple && (
                <button
                    className="lightbox-nav lightbox-nav-next"
                    onClick={goToNext}
                    aria-label="Próximo"
                >
                    <ChevronRightIcon className="w-10 h-10" />
                </button>
            )}
        </div>
    )
}
