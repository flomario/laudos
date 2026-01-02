import { useQuery } from '@tanstack/react-query'
import api from '../services/api'
import {
    DocumentTextIcon,
    ClockIcon,
    CheckCircleIcon,
    ExclamationTriangleIcon
} from '@heroicons/react/24/outline'

interface Stats {
    total: number
    pendente: number
    em_andamento: number
    concluido: number
    alta_prioridade: number
}

export default function Dashboard() {
    const { data: stats, isLoading } = useQuery<Stats>({
        queryKey: ['laudos-stats'],
        queryFn: async () => {
            const response = await api.get('/api/laudos/stats')
            return response.data
        }
    })

    const statCards = [
        {
            name: 'Total de Laudos',
            value: stats?.total || 0,
            icon: DocumentTextIcon,
            color: 'bg-blue-500',
            bgColor: 'bg-blue-50',
            textColor: 'text-blue-600',
        },
        {
            name: 'Pendentes',
            value: stats?.pendente || 0,
            icon: ClockIcon,
            color: 'bg-yellow-500',
            bgColor: 'bg-yellow-50',
            textColor: 'text-yellow-600',
        },
        {
            name: 'Em Andamento',
            value: stats?.em_andamento || 0,
            icon: ExclamationTriangleIcon,
            color: 'bg-orange-500',
            bgColor: 'bg-orange-50',
            textColor: 'text-orange-600',
        },
        {
            name: 'Concluídos',
            value: stats?.concluido || 0,
            icon: CheckCircleIcon,
            color: 'bg-green-500',
            bgColor: 'bg-green-50',
            textColor: 'text-green-600',
        },
    ]

    return (
        <div>
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                <p className="text-gray-500">Bem-vindo ao sistema de laudos veterinários</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {statCards.map((stat) => (
                    <div key={stat.name} className="card">
                        <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                                <stat.icon className={`w-6 h-6 ${stat.textColor}`} />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">{stat.name}</p>
                                <p className="text-2xl font-bold text-gray-900">
                                    {isLoading ? (
                                        <span className="skeleton w-12 h-7 inline-block" />
                                    ) : (
                                        stat.value
                                    )}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Alta Prioridade Alert */}
            {stats && stats.alta_prioridade > 0 && (
                <div className="mb-8 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-4">
                    <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                        <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                        <p className="font-medium text-red-800">
                            {stats.alta_prioridade} laudo(s) com alta prioridade pendente(s)
                        </p>
                        <p className="text-sm text-red-600">
                            Verifique a fila de laudos para atendê-los
                        </p>
                    </div>
                    <a href="/laudos" className="ml-auto btn btn-danger btn-sm">
                        Ver Laudos
                    </a>
                </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card">
                    <h2 className="card-title mb-4">Ações Rápidas</h2>
                    <div className="grid grid-cols-2 gap-3">
                        <a href="/laudos?new=true" className="btn btn-primary">
                            <DocumentTextIcon className="w-5 h-5" />
                            Novo Laudo
                        </a>
                        <a href="/animals?new=true" className="btn btn-secondary">
                            Novo Animal
                        </a>
                        <a href="/tutors?new=true" className="btn btn-secondary">
                            Novo Tutor
                        </a>
                        <a href="/laudos" className="btn btn-secondary">
                            Ver Kanban
                        </a>
                    </div>
                </div>

                <div className="card">
                    <h2 className="card-title mb-4">Últimos Laudos</h2>
                    <p className="text-gray-500 text-sm">
                        Carregando últimos laudos...
                    </p>
                </div>
            </div>
        </div>
    )
}
