import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { Download, Users, Package, ShoppingCart, Truck, CheckCircle, Loader } from 'lucide-react'

function toLocalISO(date) {
  return date.toLocaleDateString('en-CA')
}

function csvEscape(val) {
  const str = String(val ?? '')
  return `"${str.replace(/"/g, '""')}"`
}

function buildCSV(filas) {
  return '﻿' + filas.map(r => r.map(csvEscape).join(',')).join('\n')
}

function descargar(csv, nombre) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

function Tag({ children, color }) {
  return (
    <span style={{ ...styles.tag, backgroundColor: color + '22', color }}>
      {children}
    </span>
  )
}

export default function Exportar() {
  const [stats, setStats] = useState({ clientes: 0, productos: 0, pedidos: 0, entregas: 0 })
  const [loadingStats, setLoadingStats] = useState(true)
  const [descargando, setDescargando] = useState({})

  const [fechaDesde, setFechaDesde] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() - 29); return toLocalISO(d)
  })
  const [fechaHasta, setFechaHasta] = useState(() => toLocalISO(new Date()))

  useEffect(() => { fetchStats() }, [])

  async function fetchStats() {
    setLoadingStats(true)
    const [c, p, pe, e] = await Promise.all([
      supabase.from('clientes').select('id', { count: 'exact', head: true }),
      supabase.from('productos').select('id', { count: 'exact', head: true }),
      supabase.from('pedidos').select('id', { count: 'exact', head: true }),
      supabase.from('entregas').select('id', { count: 'exact', head: true }),
    ])
    setStats({
      clientes: c.count ?? 0,
      productos: p.count ?? 0,
      pedidos: pe.count ?? 0,
      entregas: e.count ?? 0,
    })
    setLoadingStats(false)
  }

  function setDesc(key, val) {
    setDescargando(prev => ({ ...prev, [key]: val }))
  }

  async function exportarClientes() {
    setDesc('clientes', true)
    const { data } = await supabase.from('clientes').select('*').order('nombre')
    const filas = [
      ['Nombre', 'Teléfono', 'Dirección', 'Notas', 'Fecha registro'],
      ...(data ?? []).map(c => [
        c.nombre, c.telefono, c.direccion, c.notas,
        new Date(c.created_at).toLocaleDateString('es-AR'),
      ]),
    ]
    descargar(buildCSV(filas), `clientes-${toLocalISO(new Date())}.csv`)
    setDesc('clientes', false)
  }

  async function exportarProductos() {
    setDesc('productos', true)
    const { data } = await supabase.from('productos').select('*').order('nombre')
    const filas = [
      ['Nombre', 'Unidad', 'Precio', 'Fecha creación'],
      ...(data ?? []).map(p => [
        p.nombre, p.unidad, p.precio,
        new Date(p.created_at).toLocaleDateString('es-AR'),
      ]),
    ]
    descargar(buildCSV(filas), `productos-${toLocalISO(new Date())}.csv`)
    setDesc('productos', false)
  }

  async function exportarPedidos() {
    setDesc('pedidos', true)
    const { data } = await supabase.from('pedidos').select('*').order('fecha', { ascending: false })
    const filas = [
      ['Fecha', 'Cliente', 'Productos', 'Total', 'Estado'],
      ...(data ?? []).map(p => [
        new Date(p.fecha).toLocaleDateString('es-AR'),
        p.cliente_nombre,
        p.productos?.map(pr => `${pr.nombre} x${pr.cantidad} (${pr.unidad})`).join(' | ') ?? '',
        p.total,
        p.estado,
      ]),
    ]
    descargar(buildCSV(filas), `pedidos-${toLocalISO(new Date())}.csv`)
    setDesc('pedidos', false)
  }

  async function exportarEntregas() {
    setDesc('entregas', true)
    const { data } = await supabase
      .from('entregas')
      .select('*')
      .gte('fecha', fechaDesde)
      .lte('fecha', fechaHasta + 'T23:59:59')
      .order('fecha', { ascending: false })

    const filas = [
      ['Fecha entrega', 'Cliente', 'Productos', 'Monto total', 'Monto pagado', 'Deuda', 'Estado pago', 'Notas'],
      ...(data ?? []).map(e => [
        new Date(e.fecha).toLocaleDateString('es-AR'),
        e.cliente_nombre,
        e.productos?.map(p => `${p.nombre} x${p.cantidad} (${p.unidad})`).join(' | ') ?? '',
        e.monto_total,
        e.monto_pagado,
        Number(e.monto_total) - Number(e.monto_pagado),
        e.estado_pago === 'pagado' ? 'Pagó todo' : e.estado_pago === 'parcial' ? 'Pagó parcial' : 'Pendiente',
        e.notas ?? '',
      ]),
    ]
    descargar(buildCSV(filas), `entregas-${fechaDesde}-${fechaHasta}.csv`)
    setDesc('entregas', false)
  }

  const EXPORTS = [
    {
      key: 'clientes',
      icon: Users,
      label: 'Clientes',
      descripcion: 'Nombre, teléfono, dirección y notas de todos tus clientes.',
      color: '#5b8dee',
      count: stats.clientes,
      countLabel: 'clientes',
      accion: exportarClientes,
    },
    {
      key: 'productos',
      icon: Package,
      label: 'Productos',
      descripcion: 'Catálogo completo: nombre, unidad y precio.',
      color: '#c8a96e',
      count: stats.productos,
      countLabel: 'productos',
      accion: exportarProductos,
    },
    {
      key: 'pedidos',
      icon: ShoppingCart,
      label: 'Pedidos',
      descripcion: 'Todos los pedidos con detalle de productos, total y estado.',
      color: '#9b59b6',
      count: stats.pedidos,
      countLabel: 'pedidos',
      accion: exportarPedidos,
    },
    {
      key: 'entregas',
      icon: Truck,
      label: 'Entregas',
      descripcion: 'Entregas con monto facturado, cobrado, deuda y notas.',
      color: '#4caf7d',
      count: stats.entregas,
      countLabel: 'entregas totales',
      accion: exportarEntregas,
      tieneRango: true,
    },
  ]

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Exportar datos</h2>
        <p style={styles.subtitle}>Descargá tus datos en formato CSV para abrirlos en Excel o Google Sheets.</p>
      </div>

      <div style={styles.grid}>
        {EXPORTS.map(({ key, icon: Icon, label, descripcion, color, count, countLabel, accion, tieneRango }) => (
          <div key={key} style={{ ...styles.card, borderLeft: `4px solid ${color}` }}>
            <div style={styles.cardHeader}>
              <div style={{ ...styles.iconBox, backgroundColor: color + '18' }}>
                <Icon size={22} color={color} />
              </div>
              <div style={styles.cardInfo}>
                <h3 style={styles.cardTitle}>{label}</h3>
                {!loadingStats && (
                  <Tag color={color}>{count} {countLabel}</Tag>
                )}
              </div>
            </div>

            <p style={styles.cardDesc}>{descripcion}</p>

            {/* Columnas incluidas */}
            <div style={styles.columnasList}>
              {key === 'clientes' && ['Nombre', 'Teléfono', 'Dirección', 'Notas', 'Fecha registro'].map(c => (
                <span key={c} style={styles.colTag}>{c}</span>
              ))}
              {key === 'productos' && ['Nombre', 'Unidad', 'Precio', 'Fecha creación'].map(c => (
                <span key={c} style={styles.colTag}>{c}</span>
              ))}
              {key === 'pedidos' && ['Fecha', 'Cliente', 'Productos', 'Total', 'Estado'].map(c => (
                <span key={c} style={styles.colTag}>{c}</span>
              ))}
              {key === 'entregas' && ['Fecha', 'Cliente', 'Productos', 'Total', 'Pagado', 'Deuda', 'Estado pago', 'Notas'].map(c => (
                <span key={c} style={styles.colTag}>{c}</span>
              ))}
            </div>

            {tieneRango && (
              <div style={styles.rangoBox}>
                <span style={styles.rangoLabel}>Rango de fechas:</span>
                <div style={styles.rangoInputs}>
                  <input type="date" style={styles.dateInput} value={fechaDesde}
                    onChange={e => setFechaDesde(e.target.value)} />
                  <span style={styles.rangoSep}>→</span>
                  <input type="date" style={styles.dateInput} value={fechaHasta}
                    onChange={e => setFechaHasta(e.target.value)} />
                </div>
              </div>
            )}

            <button
              style={{ ...styles.btn, backgroundColor: color }}
              onClick={accion}
              disabled={descargando[key]}
            >
              {descargando[key]
                ? <><Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> Descargando...</>
                : <><Download size={15} /> Descargar CSV</>
              }
            </button>
          </div>
        ))}
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

const styles = {
  header: { marginBottom: '1.5rem' },
  title: { fontSize: '1.4rem', color: 'var(--color-text)', marginBottom: '0.25rem' },
  subtitle: { fontSize: '0.9rem', color: 'var(--color-text-muted)' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '1.25rem',
  },
  card: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
    padding: '1.25rem 1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  cardHeader: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  iconBox: {
    width: '44px', height: '44px', borderRadius: 'var(--radius)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  cardInfo: { display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  cardTitle: { fontSize: '1rem', fontWeight: '700', color: 'var(--color-text)', margin: 0 },
  cardDesc: { fontSize: '0.85rem', color: 'var(--color-text-muted)', margin: 0 },
  columnasList: { display: 'flex', flexWrap: 'wrap', gap: '0.35rem' },
  colTag: {
    fontSize: '0.72rem', padding: '2px 7px',
    backgroundColor: 'var(--color-bg)',
    border: '1px solid var(--color-border)',
    borderRadius: '4px', color: 'var(--color-text-muted)',
  },
  tag: {
    display: 'inline-block', fontSize: '0.72rem', fontWeight: '700',
    padding: '2px 8px', borderRadius: '999px',
  },
  rangoBox: { display: 'flex', flexDirection: 'column', gap: '0.4rem' },
  rangoLabel: { fontSize: '0.78rem', fontWeight: '600', color: 'var(--color-text-muted)' },
  rangoInputs: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  rangoSep: { color: 'var(--color-text-muted)', fontSize: '0.9rem' },
  dateInput: {
    padding: '0.4rem 0.6rem', border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)', fontSize: '0.85rem',
    backgroundColor: 'var(--color-bg)', color: 'var(--color-text)', outline: 'none', flex: 1,
  },
  btn: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
    padding: '0.6rem 1rem', color: '#fff', border: 'none',
    borderRadius: 'var(--radius)', fontSize: '0.9rem', fontWeight: '600',
    marginTop: 'auto',
  },
}
