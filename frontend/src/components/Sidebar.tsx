import { NavLink } from 'react-router-dom'
import {
    HomeIcon,
    DocumentTextIcon,
    UserGroupIcon,
    HeartIcon,
    UsersIcon,
    BuildingOffice2Icon,
    Cog6ToothIcon
} from '@heroicons/react/24/outline'
import { useAuth } from '../stores/auth'

const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
    { name: 'Laudos', href: '/laudos', icon: DocumentTextIcon },
    { name: 'Animais', href: '/animals', icon: HeartIcon },
    { name: 'Tutores', href: '/tutors', icon: UserGroupIcon },
    { name: 'Usuários', href: '/users', icon: UsersIcon },
    { name: 'Clínicas', href: '/clinics', icon: BuildingOffice2Icon, adminOrSuper: true },
]

export default function Sidebar() {
    const { user } = useAuth()
    const isSuper = user?.user_type === 'super'
    const isAdmin = user?.user_type === 'admin'

    // Filtrar itens do menu baseado nas permissões
    const filteredNavigation = navigation.filter(item =>
        !item.adminOrSuper || isSuper || isAdmin
    )

    return (
        <aside className="sidebar">
            {/* Logo */}
            <div className="flex items-center gap-3 px-6 py-6 border-b border-white/10">
                <div className="w-10 h-10 bg-primary-500 rounded-lg flex items-center justify-center">
                    <span className="text-white font-bold text-xl">L</span>
                </div>
                <div>
                    <h1 className="font-bold text-lg">Laudsis</h1>
                    <p className="text-xs text-gray-400">Laudos Veterinários</p>
                </div>
            </div>

            {/* Navigation */}
            <nav className="px-4 py-6 space-y-1">
                {filteredNavigation.map((item) => (
                    <NavLink
                        key={item.name}
                        to={item.href}
                        className={({ isActive }) =>
                            `nav-item ${isActive ? 'active' : ''}`
                        }
                    >
                        <item.icon className="nav-item-icon" />
                        <span>{item.name}</span>
                    </NavLink>
                ))}
            </nav>

            {/* Footer */}
            <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-white/10">
                <NavLink to="/settings" className="nav-item">
                    <Cog6ToothIcon className="nav-item-icon" />
                    <span>Configurações</span>
                </NavLink>
            </div>
        </aside>
    )
}

