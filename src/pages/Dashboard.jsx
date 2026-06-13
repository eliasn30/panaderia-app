import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../config/supabaseClient'
import Clientes from '../components/Clientes'
import Productos from '../components/Productos'
import Pedidos from '../components/Pedidos'
import Entregas from '../components/Entregas'
import DashboardResumen from '../components/DashboardResumen'
import Facturas from '../components/Facturas'
import ResumenSemanal from '../components/ResumenSemanal'
import Exportar from '../components/Exportar'
import CargadorPedidosRapido from '../components/CargadorPedidosRapido'
import ModoPrepara from '../components/ModoPrepara'
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  Truck,
  FileText,
  BarChart3,
  Download,
  Zap,
  ChefHat,
  LogOut,
  Menu,
  X,
} from 'lucide-react'

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'clientes', label: 'Clientes', icon: Users },
  { key: 'productos', label: 'Productos', icon: Package },
  { key: 'pedidos', label: 'Pedidos', icon: ShoppingCart },
  { key: 'entregas', label: 'Entregas', icon: Truck },
  { key: 'facturas', label: 'Facturas', icon: FileText },
  { key: 'resumen', label: 'Resumen', icon: BarChart3 },
  { key: 'exportar', label: 'Exportar', icon: Download },
  { key: 'cargar-rapido', label: 'Cargar Rápido', icon: Zap },
  { key: 'prepara', label: 'Modo Preparar', icon: ChefHat },
]

function Placeholder({ section }) {
  return (
    <div style={styles.placeholder}>
      <h2 style={styles.placeholderTitle}>{section}</h2>
      <p style={styles.placeholderText}>Sección en construcción.</p>
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [section, setSection] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [user, setUser] = useState(null)

  useState(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data?.user ?? null))
  })

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const activeLabel = NAV_ITEMS.find(i => i.key === section)?.label ?? ''

  return (
    <div style={styles.layout}>
      {/* Sidebar */}
      <aside style={{ ...styles.sidebar, ...(sidebarOpen ? {} : styles.sidebarClosed) }}>
        <div style={styles.sidebarHeader}>
          {sidebarOpen && <span style={styles.logo}>🥐 Panadería</span>}
          <button style={styles.toggleBtn} onClick={() => setSidebarOpen(o => !o)}>
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav style={styles.nav}>
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              style={{
                ...styles.navItem,
                ...(section === key ? styles.navItemActive : {}),
              }}
              onClick={() => setSection(key)}
              title={label}
            >
              <Icon size={20} />
              {sidebarOpen && <span style={styles.navLabel}>{label}</span>}
            </button>
          ))}
        </nav>

        <div style={styles.sidebarFooter}>
          {sidebarOpen && (
            <span style={styles.userEmail}>{user?.email ?? ''}</span>
          )}
          <button style={styles.logoutBtn} onClick={handleLogout} title="Cerrar sesión">
            <LogOut size={20} />
            {sidebarOpen && <span>Salir</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={styles.main}>
        <header style={styles.topbar}>
          <h1 style={styles.topbarTitle}>{activeLabel}</h1>
          <div style={styles.topbarRight}>
            <span style={styles.topbarEmail}>{user?.email ?? ''}</span>
            <button style={styles.logoutBtnTop} onClick={handleLogout}>
              <LogOut size={16} />
              Cerrar sesión
            </button>
          </div>
        </header>

        <main style={styles.content}>
          {section === 'clientes' ? (
            <Clientes user={user} />
          ) : section === 'productos' ? (
            <Productos user={user} />
          ) : section === 'pedidos' ? (
            <Pedidos user={user} />
          ) : section === 'entregas' ? (
            <Entregas user={user} />
          ) : section === 'dashboard' ? (
            <DashboardResumen user={user} />
          ) : section === 'facturas' ? (
            <Facturas user={user} />
          ) : section === 'resumen' ? (
            <ResumenSemanal user={user} />
          ) : section === 'exportar' ? (
            <Exportar user={user} />
          ) : section === 'cargar-rapido' ? (
            <CargadorPedidosRapido user={user} />
          ) : section === 'prepara' ? (
            <ModoPrepara user={user} />
          ) : (
            <Placeholder section={activeLabel} />
          )}
        </main>
      </div>
    </div>
  )
}

const SIDEBAR_WIDTH = '220px'
const SIDEBAR_COLLAPSED = '64px'

const styles = {
  layout: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: 'var(--color-bg)',
  },
  sidebar: {
    width: SIDEBAR_WIDTH,
    minHeight: '100vh',
    backgroundColor: 'var(--color-surface)',
    borderRight: '1px solid var(--color-border)',
    display: 'flex',
    flexDirection: 'column',
    transition: 'width 0.2s',
    overflow: 'hidden',
    flexShrink: 0,
  },
  sidebarClosed: {
    width: SIDEBAR_COLLAPSED,
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '1rem',
    borderBottom: '1px solid var(--color-border)',
    gap: '0.5rem',
  },
  logo: {
    fontWeight: '700',
    fontSize: '1rem',
    color: 'var(--color-text)',
    whiteSpace: 'nowrap',
  },
  toggleBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    display: 'flex',
    alignItems: 'center',
    padding: '4px',
    borderRadius: '4px',
    flexShrink: 0,
  },
  nav: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    padding: '0.75rem 0',
    gap: '2px',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.6rem 1rem',
    border: 'none',
    background: 'none',
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
    borderRadius: '0',
    whiteSpace: 'nowrap',
    width: '100%',
    textAlign: 'left',
    transition: 'background 0.15s, color 0.15s',
  },
  navItemActive: {
    backgroundColor: '#fdf0e0',
    color: 'var(--color-primary)',
    fontWeight: '600',
    borderRight: '3px solid var(--color-primary)',
  },
  navLabel: {
    flex: 1,
  },
  sidebarFooter: {
    padding: '1rem',
    borderTop: '1px solid var(--color-border)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  userEmail: {
    fontSize: '0.75rem',
    color: 'var(--color-text-muted)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  logoutBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    background: 'none',
    border: 'none',
    color: 'var(--color-danger)',
    fontSize: '0.9rem',
    padding: '0.4rem 0',
    whiteSpace: 'nowrap',
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  topbar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1.5rem',
    height: '60px',
    backgroundColor: 'var(--color-surface)',
    borderBottom: '1px solid var(--color-border)',
    boxShadow: 'var(--shadow)',
  },
  topbarTitle: {
    fontSize: '1.2rem',
    fontWeight: '700',
    color: 'var(--color-text)',
  },
  topbarRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
  },
  topbarEmail: {
    fontSize: '0.875rem',
    color: 'var(--color-text-muted)',
  },
  logoutBtnTop: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.4rem 0.8rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    background: 'none',
    color: 'var(--color-danger)',
    fontSize: '0.875rem',
  },
  content: {
    flex: 1,
    padding: '2rem',
  },
  placeholder: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
    padding: '3rem',
    textAlign: 'center',
  },
  placeholderTitle: {
    fontSize: '1.5rem',
    color: 'var(--color-text)',
    marginBottom: '0.5rem',
  },
  placeholderText: {
    color: 'var(--color-text-muted)',
  },
}
