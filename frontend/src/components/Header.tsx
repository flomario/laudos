import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../stores/auth'
import api from '../services/api'
import {
    BellIcon,
    ArrowRightOnRectangleIcon,
    DocumentTextIcon,
    UserIcon
} from '@heroicons/react/24/outline'
import { HeartIcon } from '@heroicons/react/24/solid'

interface SearchResults {
    laudos: Array<{
        id: number
        protocolo: string
        titulo: string
        animal_name: string | null
        tutor_name: string | null
        status: string | null
    }>
    animais: Array<{
        id: number
        name: string
        species: string | null
        tutor_name: string | null
    }>
    tutores: Array<{
        id: number
        name: string
        cpf: string | null
        phone: string | null
        email: string | null
    }>
}

export default function Header() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    const [searchTerm, setSearchTerm] = useState('')
    const [results, setResults] = useState<SearchResults | null>(null)
    const [isLoading, setIsLoading] = useState(false)
    const [showDropdown, setShowDropdown] = useState(false)
    const dropdownRef = useRef<HTMLDivElement>(null)

    // Debounced search
    useEffect(() => {
        if (searchTerm.length < 2) {
            setResults(null)
            setShowDropdown(false)
            return
        }

        const timer = setTimeout(async () => {
            setIsLoading(true)
            try {
                const response = await api.get(`/api/search?q=${encodeURIComponent(searchTerm)}`)
                setResults(response.data)
                setShowDropdown(true)
            } catch (error) {
                console.error('Erro na busca:', error)
                setResults(null)
            } finally {
                setIsLoading(false)
            }
        }, 300)

        return () => clearTimeout(timer)
    }, [searchTerm])

    // Click outside to close
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowDropdown(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const handleResultClick = (type: 'laudo' | 'animal' | 'tutor', _id: number) => {
        setShowDropdown(false)
        setSearchTerm('')

        switch (type) {
            case 'laudo':
                navigate('/laudos')
                break
            case 'animal':
                navigate('/animals')
                break
            case 'tutor':
                navigate('/tutors')
                break
        }
    }

    const hasResults = results && (
        results.laudos.length > 0 ||
        results.animais.length > 0 ||
        results.tutores.length > 0
    )

    return (
        <header className="header flex items-center justify-between px-6">
            {/* Search */}
            <div className="flex items-center flex-1 max-w-xl" ref={dropdownRef}>
                <div className="relative w-full">
                    <input
                        type="text"
                        placeholder="Buscar laudos, animais, tutores..."
                        className="form-input"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        onFocus={() => results && setShowDropdown(true)}
                    />

                    {/* Dropdown de resultados */}
                    {showDropdown && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 max-h-96 overflow-y-auto z-50">
                            {isLoading ? (
                                <div className="p-4 text-center text-gray-500">
                                    <div className="loading-spinner w-5 h-5 mx-auto mb-2"></div>
                                    Buscando...
                                </div>
                            ) : !hasResults ? (
                                <div className="p-4 text-center text-gray-500">
                                    Nenhum resultado encontrado
                                </div>
                            ) : (
                                <>
                                    {/* Laudos */}
                                    {results.laudos.length > 0 && (
                                        <div>
                                            <div className="px-3 py-2 bg-gray-50 text-xs font-semibold text-gray-500 uppercase flex items-center gap-2">
                                                <DocumentTextIcon className="w-4 h-4" />
                                                Laudos
                                            </div>
                                            {results.laudos.map(laudo => (
                                                <button
                                                    key={`laudo-${laudo.id}`}
                                                    onClick={() => handleResultClick('laudo', laudo.id)}
                                                    className="w-full px-3 py-2 text-left hover:bg-primary-50 flex items-center gap-3 border-b border-gray-100"
                                                >
                                                    <div className="flex-1">
                                                        <div className="font-medium text-gray-900 text-sm">
                                                            {laudo.protocolo}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {laudo.animal_name} • {laudo.tutor_name}
                                                        </div>
                                                    </div>
                                                    <span className={`text-xs px-2 py-0.5 rounded-full ${laudo.status === 'concluido' ? 'bg-green-100 text-green-700' :
                                                        laudo.status === 'em_andamento' ? 'bg-yellow-100 text-yellow-700' :
                                                            'bg-gray-100 text-gray-700'
                                                        }`}>
                                                        {laudo.status === 'concluido' ? 'Concluído' :
                                                            laudo.status === 'em_andamento' ? 'Em Andamento' : 'Pendente'}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {/* Animais */}
                                    {results.animais.length > 0 && (
                                        <div>
                                            <div className="px-3 py-2 bg-gray-50 text-xs font-semibold text-gray-500 uppercase flex items-center gap-2">
                                                <HeartIcon className="w-4 h-4" />
                                                Animais
                                            </div>
                                            {results.animais.map(animal => (
                                                <button
                                                    key={`animal-${animal.id}`}
                                                    onClick={() => handleResultClick('animal', animal.id)}
                                                    className="w-full px-3 py-2 text-left hover:bg-primary-50 flex items-center gap-3 border-b border-gray-100"
                                                >
                                                    <div className="flex-1">
                                                        <div className="font-medium text-gray-900 text-sm">
                                                            {animal.name}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {animal.species} • Tutor: {animal.tutor_name || 'Não informado'}
                                                        </div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {/* Tutores */}
                                    {results.tutores.length > 0 && (
                                        <div>
                                            <div className="px-3 py-2 bg-gray-50 text-xs font-semibold text-gray-500 uppercase flex items-center gap-2">
                                                <UserIcon className="w-4 h-4" />
                                                Tutores
                                            </div>
                                            {results.tutores.map(tutor => (
                                                <button
                                                    key={`tutor-${tutor.id}`}
                                                    onClick={() => handleResultClick('tutor', tutor.id)}
                                                    className="w-full px-3 py-2 text-left hover:bg-primary-50 flex items-center gap-3 border-b border-gray-100"
                                                >
                                                    <div className="flex-1">
                                                        <div className="font-medium text-gray-900 text-sm">
                                                            {tutor.name}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {tutor.cpf || tutor.phone || tutor.email}
                                                        </div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Right side */}
            <div className="flex items-center gap-4">
                {/* Notifications */}
                <button className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
                    <BellIcon className="w-6 h-6" />
                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                </button>

                {/* User menu */}
                <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
                    <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">{user?.name}</p>
                        <p className="text-xs text-gray-500 capitalize">{user?.user_type}</p>
                    </div>
                    <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                        <span className="text-primary-600 font-semibold">
                            {user?.name?.charAt(0).toUpperCase()}
                        </span>
                    </div>
                    <button
                        onClick={logout}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        title="Sair"
                    >
                        <ArrowRightOnRectangleIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </header>
    )
}
