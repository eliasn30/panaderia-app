import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { ShoppingCartIcon, Plus, Trash2, X, CheckCircle } from 'lucide-react'

const EMPTY_ITEM = { producto: null, cantidad: 1 }

export default function Pedidos() {
  const [pedidos, setPedidos] = useState([])
  const [clientes, setClientes] = useState([])
  const [productos, setProductos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)

  const [clienteId, setClienteId] = useState('')
  const [fecha, setFecha] = useState('')
  const [items, setItems] = useState([])
  const [itemSelect, setItemSelect] = useState(EMPTY_ITEM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchAll()
  }, [])

  async function fetchAll() {
    setLoading(true)

    const [{ data: pedidosData }, { data: clientesData }, { data: productosData }] =
      await Promise.all([
        supabase
          .from('pedidos')
          .select('*')
          .order('fecha', { ascending: false }),
        supabase.from('clientes').select('id, nombre').order('nombre'),
        supabase.from('productos').select('id, nombre, precio, unidad').order('nombre'),
      ])

    if (pedidosData) setPedidos(pedidosData)
    if (clientesData) setClientes(clientesData)
    if (productosData) setProductos(productosData)
    setLoading(false)
  }

  function todayLocal() {
    const d = new Date()
    return d.toLocaleDateString('en-CA')
  }

  function openModal() {
    setClienteId('')
    setFecha(todayLocal())
    setItems([])
    setItemSelect(EMPTY_ITEM)
    setError('')
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setError('')
  }

  function handleItemSelectChange(field, value) {
    setItemSelect(prev => ({
      ...prev,
      [field]: field === 'producto'
        ? productos.find(p => p.id === value) ?? null
        : Number(value),
    }))
  }

  function addItem() {
    if (!itemSelect.producto) return
    const existing = items.findIndex(i => i.producto.id === itemSelect.producto.id)
    if (existing >= 0) {
      setItems(prev =>
        prev.map((i, idx) =>
          idx === existing ? { ...i, cantidad: i.cantidad + itemSelect.cantidad } : i
        )
      )
    } else {
      setItems(prev => [...prev, { ...itemSelect }])
    }
    setItemSelect(EMPTY_ITEM)
  }

  function removeItem(idx) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  const total = items.reduce((sum, i) => sum + i.producto.precio * i.cantidad, 0)

  async function handleGuardar() {
    setError('')
    if (!clienteId) { setError('Seleccioná un cliente.'); return }
    if (items.length === 0) { setError('Agregá al menos un producto.'); return }

    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    const cliente = clientes.find(c => c.id === clienteId)

    const { error: err } = await supabase.from('pedidos').insert({
      user_id: user.id,
      cliente_id: clienteId,
      cliente_nombre: cliente?.nombre ?? '',
      fecha: new Date(fecha + 'T12:00:00').toISOString(),
      productos: items.map(i => ({
        id: i.producto.id,
        nombre: i.producto.nombre,
        unidad: i.producto.unidad,
        precio: i.producto.precio,
        cantidad: i.cantidad,
        subtotal: i.producto.precio * i.cantidad,
      })),
      total,
      estado: 'pendiente',
    })

    setSaving(false)
    if (err) { setError(err.message); return }
    closeModal()
    fetchAll()
  }

  async function handleMarcarPreparado(id) {
    await supabase.from('pedidos').update({ estado: 'preparado' }).eq('id', id)
    fetchAll()
  }

  async function handleEliminar(id) {
    if (!window.confirm('¿Eliminar este pedido?')) return
    await supabase.from('pedidos').delete().eq('id', id)
    fetchAll()
  }

  function resumenProductos(prods) {
    return prods.map(p => `${p.nombre} x${p.cantidad}`).join(', ')
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Pedidos</h2>
        <button style={styles.addBtn} onClick={openModal}>
          <ShoppingCartIcon size={18} />
          Nuevo Pedido
        </button>
      </div>

      {loading ? (
        <p style={styles.muted}>Cargando...</p>
      ) : pedidos.length === 0 ? (
        <div style={styles.empty}>
          <p>No hay pedidos registrados.</p>
        </div>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                {['Fecha', 'Cliente', 'Productos', 'Total', 'Estado', 'Acciones'].map(col => (
                  <th key={col} style={styles.th}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pedidos.map(p => (
                <tr key={p.id} style={styles.tr}>
                  <td style={styles.td}>{new Date(p.fecha).toLocaleDateString('es-AR')}</td>
                  <td style={styles.td}>{p.cliente_nombre}</td>
                  <td style={{ ...styles.td, ...styles.tdResumen }}>{resumenProductos(p.productos)}</td>
                  <td style={styles.td}>${Number(p.total).toLocaleString('es-AR')}</td>
                  <td style={styles.td}>
                    <span style={{ ...styles.badge, ...(p.estado === 'preparado' ? styles.badgeOk : styles.badgePending) }}>
                      {p.estado === 'preparado' ? 'Preparado' : 'Pendiente'}
                    </span>
                  </td>
                  <td style={styles.td}>
                    <div style={styles.rowActions}>
                      {p.estado !== 'preparado' && (
                        <button style={styles.prepBtn} onClick={() => handleMarcarPreparado(p.id)} title="Marcar como preparado">
                          <CheckCircle size={15} />
                        </button>
                      )}
                      <button style={styles.deleteBtn} onClick={() => handleEliminar(p.id)} title="Eliminar">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div style={styles.overlay} onClick={closeModal}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>Nuevo Pedido</h3>
              <button style={styles.closeBtn} onClick={closeModal}><X size={20} /></button>
            </div>

            {/* Fecha */}
            <label style={styles.label}>Fecha *</label>
            <input
              style={{ ...styles.input, marginBottom: '0.75rem' }}
              type="date"
              value={fecha}
              onChange={e => setFecha(e.target.value)}
            />

            {/* Cliente */}
            <label style={styles.label}>Cliente *</label>
            <select style={styles.input} value={clienteId} onChange={e => setClienteId(e.target.value)}>
              <option value="">Seleccioná un cliente...</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>

            {/* Agregar producto */}
            <label style={{ ...styles.label, marginTop: '1rem' }}>Agregar producto</label>
            <div style={styles.itemRow}>
              <select
                style={{ ...styles.input, flex: 2 }}
                value={itemSelect.producto?.id ?? ''}
                onChange={e => handleItemSelectChange('producto', e.target.value)}
              >
                <option value="">Producto...</option>
                {productos.map(p => (
                  <option key={p.id} value={p.id}>{p.nombre} (${Number(p.precio).toLocaleString('es-AR')}/{p.unidad})</option>
                ))}
              </select>
              <input
                style={{ ...styles.input, flex: '0 0 70px' }}
                type="number"
                min="1"
                value={itemSelect.cantidad}
                onChange={e => handleItemSelectChange('cantidad', e.target.value)}
              />
              <button style={styles.addItemBtn} onClick={addItem} title="Agregar">
                <Plus size={18} />
              </button>
            </div>

            {/* Lista de items */}
            {items.length > 0 && (
              <div style={styles.itemList}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      {['Producto', 'Cant.', 'Subtotal', ''].map(col => (
                        <th key={col} style={{ ...styles.th, padding: '0.5rem 0.75rem' }}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx} style={styles.tr}>
                        <td style={{ ...styles.td, padding: '0.5rem 0.75rem' }}>{item.producto.nombre}</td>
                        <td style={{ ...styles.td, padding: '0.5rem 0.75rem' }}>{item.cantidad} {item.producto.unidad}</td>
                        <td style={{ ...styles.td, padding: '0.5rem 0.75rem' }}>
                          ${(item.producto.precio * item.cantidad).toLocaleString('es-AR')}
                        </td>
                        <td style={{ ...styles.td, padding: '0.5rem 0.75rem' }}>
                          <button style={styles.removeBtn} onClick={() => removeItem(idx)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={styles.totalRow}>
                  <strong>Total: ${total.toLocaleString('es-AR')}</strong>
                </div>
              </div>
            )}

            {error && <p style={styles.error}>{error}</p>}

            <div style={styles.formActions}>
              <button style={styles.cancelBtn} onClick={closeModal}>Cancelar</button>
              <button style={styles.saveBtn} onClick={handleGuardar} disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar Pedido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1.5rem',
  },
  title: {
    fontSize: '1.4rem',
    color: 'var(--color-text)',
  },
  addBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.6rem 1.2rem',
    backgroundColor: 'var(--color-primary)',
    color: '#fff',
    border: 'none',
    borderRadius: 'var(--radius)',
    fontSize: '0.9rem',
    fontWeight: '600',
  },
  muted: { color: 'var(--color-text-muted)' },
  empty: {
    textAlign: 'center',
    padding: '3rem',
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
  tdResumen: { maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  badge: {
    display: 'inline-block',
    padding: '0.2rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.78rem',
    fontWeight: '600',
  },
  badgePending: { backgroundColor: '#fff3cd', color: '#856404' },
  badgeOk: { backgroundColor: '#d1f5d3', color: '#1a6b25' },
  rowActions: { display: 'flex', gap: '0.5rem' },
  prepBtn: {
    background: 'none',
    border: '1px solid var(--color-border)',
    borderRadius: '4px',
    padding: '4px 8px',
    color: '#1a6b25',
    display: 'flex',
    alignItems: 'center',
  },
  deleteBtn: {
    background: 'none',
    border: '1px solid var(--color-border)',
    borderRadius: '4px',
    padding: '4px 8px',
    color: 'var(--color-danger)',
    display: 'flex',
    alignItems: 'center',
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
    maxWidth: '560px',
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
  modalTitle: {
    fontSize: '1.1rem',
    fontWeight: '700',
    color: 'var(--color-text)',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    display: 'flex',
    alignItems: 'center',
    padding: '4px',
    borderRadius: '4px',
  },
  label: {
    display: 'block',
    fontSize: '0.8rem',
    fontWeight: '600',
    color: 'var(--color-text-muted)',
    marginBottom: '0.3rem',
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
  itemRow: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
    marginBottom: '0.75rem',
  },
  addItemBtn: {
    flexShrink: 0,
    padding: '0.6rem',
    backgroundColor: 'var(--color-primary)',
    color: '#fff',
    border: 'none',
    borderRadius: 'var(--radius)',
    display: 'flex',
    alignItems: 'center',
  },
  itemList: {
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)',
    overflow: 'hidden',
    marginBottom: '0.75rem',
  },
  totalRow: {
    textAlign: 'right',
    padding: '0.6rem 0.75rem',
    borderTop: '2px solid var(--color-border)',
    fontSize: '1rem',
    color: 'var(--color-text)',
  },
  removeBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-danger)',
    display: 'flex',
    alignItems: 'center',
    padding: '2px',
  },
  error: {
    color: 'var(--color-danger)',
    fontSize: '0.875rem',
    marginBottom: '0.5rem',
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    marginTop: '1rem',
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
