import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { Truck, X } from 'lucide-react'

const ESTADOS_PAGO = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'pagado', label: 'Pagó todo' },
  { value: 'parcial', label: 'Pagó parcial' },
]

const BADGE = {
  pendiente: { backgroundColor: '#fff3cd', color: '#856404' },
  pagado:    { backgroundColor: '#d1f5d3', color: '#1a6b25' },
  parcial:   { backgroundColor: '#dde8ff', color: '#1a3a8f' },
}

const BADGE_LABEL = { pendiente: 'Pendiente', pagado: 'Pagó todo', parcial: 'Pagó parcial' }

export default function Entregas() {
  const [preparados, setPreparados] = useState([])
  const [historial, setHistorial] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [pedidoSel, setPedidoSel] = useState(null)
  const [estadoPago, setEstadoPago] = useState('pendiente')
  const [montoPagado, setMontoPagado] = useState('')
  const [notas, setNotas] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { fetchAll() }, [])

  async function fetchAll() {
    setLoading(true)

    const [{ data: prep }, { data: hist }] = await Promise.all([
      supabase
        .from('pedidos')
        .select('*')
        .eq('estado', 'preparado')
        .order('fecha', { ascending: false }),
      supabase
        .from('entregas')
        .select('*')
        .order('created_at', { ascending: false }),
    ])

    if (prep) setPreparados(prep)
    if (hist) setHistorial(hist)
    setLoading(false)
  }

  function openModal(pedido) {
    setPedidoSel(pedido)
    setEstadoPago('pendiente')
    setMontoPagado(String(pedido.total))
    setNotas('')
    setError('')
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setPedidoSel(null)
    setError('')
  }

  function handleEstadoPago(val) {
    setEstadoPago(val)
    if (val === 'pagado') setMontoPagado(String(pedidoSel.total))
    if (val === 'pendiente') setMontoPagado('0')
  }

  async function handleGuardar() {
    setError('')
    const pagado = Number(montoPagado)
    if (isNaN(pagado) || pagado < 0) {
      setError('El monto pagado debe ser un número válido.')
      return
    }

    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()

    const { error: errEntrega } = await supabase.from('entregas').insert({
      user_id: user.id,
      cliente_id: pedidoSel.cliente_id,
      cliente_nombre: pedidoSel.cliente_nombre,
      pedido_id: pedidoSel.id,
      fecha: new Date().toISOString(),
      monto_total: pedidoSel.total,
      monto_pagado: pagado,
      estado_pago: estadoPago,
      notas: notas.trim(),
      productos: pedidoSel.productos,
    })

    if (errEntrega) {
      setSaving(false)
      setError(errEntrega.message)
      return
    }

    const { error: errPedido } = await supabase
      .from('pedidos')
      .update({ estado: 'entregado' })
      .eq('id', pedidoSel.id)

    setSaving(false)
    if (errPedido) { setError(errPedido.message); return }

    closeModal()
    fetchAll()
  }

  function resumen(prods) {
    return prods?.map(p => `${p.nombre} x${p.cantidad}`).join(', ') ?? '—'
  }

  function formatFecha(iso) {
    return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  function formatFechaHora(iso) {
    return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div>
      {/* Pedidos preparados */}
      <div style={styles.section}>
        <h2 style={styles.title}>Listos para entregar</h2>

        {loading ? (
          <p style={styles.muted}>Cargando...</p>
        ) : preparados.length === 0 ? (
          <div style={styles.empty}><p>No hay pedidos preparados pendientes de entrega.</p></div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {['Fecha', 'Cliente', 'Productos', 'Total', 'Acción'].map(col => (
                    <th key={col} style={styles.th}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preparados.map(p => (
                  <tr key={p.id} style={styles.tr}>
                    <td style={styles.td}>{formatFecha(p.fecha)}</td>
                    <td style={styles.td}>{p.cliente_nombre}</td>
                    <td style={{ ...styles.td, ...styles.tdResumen }}>{resumen(p.productos)}</td>
                    <td style={styles.td}>${Number(p.total).toLocaleString('es-AR')}</td>
                    <td style={styles.td}>
                      <button style={styles.entregaBtn} onClick={() => openModal(p)}>
                        <Truck size={15} />
                        Registrar Entrega
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Historial */}
      <div style={{ ...styles.section, marginTop: '2rem' }}>
        <h2 style={styles.title}>Historial de entregas</h2>

        {!loading && historial.length === 0 ? (
          <div style={styles.empty}><p>No hay entregas registradas.</p></div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {['Fecha', 'Cliente', 'Productos', 'Total', 'Pagado', 'Estado'].map(col => (
                    <th key={col} style={styles.th}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {historial.map(e => (
                  <tr key={e.id} style={styles.tr}>
                    <td style={styles.td}>{formatFechaHora(e.fecha)}</td>
                    <td style={styles.td}>{e.cliente_nombre}</td>
                    <td style={{ ...styles.td, ...styles.tdResumen }}>{resumen(e.productos)}</td>
                    <td style={styles.td}>${Number(e.monto_total).toLocaleString('es-AR')}</td>
                    <td style={styles.td}>${Number(e.monto_pagado).toLocaleString('es-AR')}</td>
                    <td style={styles.td}>
                      <span style={{ ...styles.badge, ...(BADGE[e.estado_pago] ?? {}) }}>
                        {BADGE_LABEL[e.estado_pago] ?? e.estado_pago}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && pedidoSel && (
        <div style={styles.overlay} onClick={closeModal}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>Registrar Entrega</h3>
              <button style={styles.closeBtn} onClick={closeModal}><X size={20} /></button>
            </div>

            <div style={styles.infoBox}>
              <div><span style={styles.infoLabel}>Cliente</span><span>{pedidoSel.cliente_nombre}</span></div>
              <div><span style={styles.infoLabel}>Productos</span><span>{resumen(pedidoSel.productos)}</span></div>
              <div><span style={styles.infoLabel}>Total</span><strong>${Number(pedidoSel.total).toLocaleString('es-AR')}</strong></div>
            </div>

            <label style={styles.label}>Estado de pago</label>
            <div style={styles.estadoGroup}>
              {ESTADOS_PAGO.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  style={{
                    ...styles.estadoBtn,
                    ...(estadoPago === value ? styles.estadoBtnActive : {}),
                  }}
                  onClick={() => handleEstadoPago(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <label style={styles.label}>Monto pagado</label>
            <input
              style={styles.input}
              type="number"
              min="0"
              step="0.01"
              value={montoPagado}
              onChange={e => setMontoPagado(e.target.value)}
            />

            <label style={styles.label}>Notas (opcional)</label>
            <textarea
              style={{ ...styles.input, resize: 'vertical', fontFamily: 'inherit' }}
              rows={2}
              value={notas}
              onChange={e => setNotas(e.target.value)}
              placeholder="Ej: Faltó el vuelto, entregado a familiar, etc."
            />

            {error && <p style={styles.error}>{error}</p>}

            <div style={styles.formActions}>
              <button style={styles.cancelBtn} onClick={closeModal}>Cancelar</button>
              <button style={styles.saveBtn} onClick={handleGuardar} disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar Entrega'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  section: {},
  title: { fontSize: '1.2rem', color: 'var(--color-text)', marginBottom: '1rem' },
  muted: { color: 'var(--color-text-muted)' },
  empty: {
    textAlign: 'center',
    padding: '2rem',
    color: 'var(--color-text-muted)',
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
  },
  tableWrapper: {
    overflowX: 'auto',
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
  },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left',
    padding: '0.75rem 1rem',
    fontSize: '0.8rem',
    fontWeight: '700',
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    borderBottom: '2px solid var(--color-border)',
  },
  tr: { borderBottom: '1px solid var(--color-border)' },
  td: { padding: '0.75rem 1rem', fontSize: '0.95rem', color: 'var(--color-text)', verticalAlign: 'middle' },
  tdResumen: { maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  entregaBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.4rem 0.8rem',
    backgroundColor: 'var(--color-primary)',
    color: '#fff',
    border: 'none',
    borderRadius: 'var(--radius)',
    fontSize: '0.85rem',
    fontWeight: '600',
  },
  badge: {
    display: 'inline-block',
    padding: '0.2rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.78rem',
    fontWeight: '600',
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
    width: '100%',
    maxWidth: '480px',
    padding: '1.5rem',
    maxHeight: '90vh',
    overflowY: 'auto',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.25rem',
  },
  modalTitle: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-text)' },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    display: 'flex',
    alignItems: 'center',
    padding: '4px',
    borderRadius: '4px',
  },
  infoBox: {
    backgroundColor: 'var(--color-bg)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    padding: '0.75rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.3rem',
    marginBottom: '1rem',
    fontSize: '0.9rem',
    color: 'var(--color-text)',
  },
  infoLabel: {
    fontWeight: '600',
    color: 'var(--color-text-muted)',
    marginRight: '0.5rem',
    fontSize: '0.8rem',
  },
  label: {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: '600',
    color: 'var(--color-text-muted)',
    marginBottom: '0.3rem',
    marginTop: '0.75rem',
  },
  estadoGroup: { display: 'flex', gap: '0.5rem', flexWrap: 'wrap' },
  estadoBtn: {
    padding: '0.45rem 0.9rem',
    border: '2px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    background: 'none',
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
  },
  estadoBtnActive: {
    borderColor: 'var(--color-primary)',
    color: 'var(--color-primary)',
    fontWeight: '700',
    backgroundColor: '#fdf0e0',
  },
  input: {
    padding: '0.6rem 0.8rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    fontSize: '0.95rem',
    backgroundColor: 'var(--color-bg)',
    color: 'var(--color-text)',
    outline: 'none',
    width: '100%',
  },
  error: { color: 'var(--color-danger)', fontSize: '0.875rem', marginTop: '0.5rem' },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '1.25rem',
  },
  cancelBtn: {
    padding: '0.6rem 1.2rem',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    background: 'none',
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
  },
  saveBtn: {
    padding: '0.6rem 1.2rem',
    backgroundColor: 'var(--color-primary)',
    color: '#fff',
    border: 'none',
    borderRadius: 'var(--radius)',
    fontSize: '0.9rem',
    fontWeight: '600',
  },
}
