import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { Plus, Trash2, ChevronRight, SkipForward, CheckCircle, Pencil, X } from 'lucide-react'

const EMPTY_ITEM = { producto: null, cantidad: 1 }
const EMPTY_EXTRA_MODAL = { descripcion: '', precio: '', cantidad: 1 }

export default function CargadorPedidosRapido() {
  const [clientes, setClientes] = useState([])
  const [productos, setProductos] = useState([])
  const [loading, setLoading] = useState(true)

  const [paso, setPaso] = useState('inicio') // inicio | cargando | resumen
  const [indice, setIndice] = useState(0)
  const [items, setItems] = useState([])
  const [itemSelect, setItemSelect] = useState(EMPTY_ITEM)
  const [montoExtra, setMontoExtra] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [fecha, setFecha] = useState(() => new Date().toLocaleDateString('en-CA'))

  // Modal producto extra
  const [modalExtra, setModalExtra] = useState(false)
  const [extraForm, setExtraForm] = useState(EMPTY_EXTRA_MODAL)

  // pedidosCargados: [{ cliente, pedidoId, items, total, sinPedido, montoExtra }]
  const [pedidosCargados, setPedidosCargados] = useState([])

  // Edición desde resumen
  const [editandoIdx, setEditandoIdx] = useState(null)
  const [editItems, setEditItems] = useState([])
  const [editItemSelect, setEditItemSelect] = useState(EMPTY_ITEM)
  const [editMontoExtra, setEditMontoExtra] = useState('')
  const [guardandoEdit, setGuardandoEdit] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('clientes').select('id, nombre, telefono, direccion').order('nombre'),
      supabase.from('productos').select('id, nombre, precio, unidad').order('nombre'),
    ]).then(([{ data: c }, { data: p }]) => {
      setClientes(c ?? [])
      setProductos(p ?? [])
      setLoading(false)
    })
  }, [])

  const clienteActual = clientes[indice]
  const totalItems = items.reduce((s, i) => s + i.producto.precio * i.cantidad, 0)
  const total = totalItems + (Number(montoExtra) || 0)
  const progreso = clientes.length > 0 ? Math.round((indice / clientes.length) * 100) : 0

  // ── Producto extra (ad-hoc) ──────────────────────────────────────────────────

  function agregarProductoExtra() {
    if (!extraForm.descripcion.trim() || !extraForm.precio) return
    const precio = Number(extraForm.precio)
    const cantidad = Number(extraForm.cantidad) || 1
    setItems(prev => [...prev, {
      producto: {
        id: `extra-${Date.now()}`,
        nombre: extraForm.descripcion.trim(),
        precio,
        unidad: 'u',
      },
      cantidad,
    }])
    setExtraForm(EMPTY_EXTRA_MODAL)
    setModalExtra(false)
  }

  // ── Items del formulario actual ──────────────────────────────────────────────

  function handleItemSelect(field, value) {
    setItemSelect(prev => ({
      ...prev,
      [field]: field === 'producto' ? productos.find(p => p.id === value) ?? null : Number(value),
    }))
  }

  function addItem() {
    if (!itemSelect.producto) return
    const idx = items.findIndex(i => i.producto.id === itemSelect.producto.id)
    if (idx >= 0) {
      setItems(prev => prev.map((i, n) => n === idx ? { ...i, cantidad: i.cantidad + itemSelect.cantidad } : i))
    } else {
      setItems(prev => [...prev, { ...itemSelect }])
    }
    setItemSelect(EMPTY_ITEM)
  }

  function removeItem(idx) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  // ── Guardar pedido en BD ─────────────────────────────────────────────────────

  async function guardarPedido(cliente, itemsAGuardar, sinPedido, extra) {
    const { data: { user } } = await supabase.auth.getUser()
    const totalItems = itemsAGuardar.reduce((s, i) => s + i.producto.precio * i.cantidad, 0)
    const extraNum = Number(extra) || 0
    const totalPedido = totalItems + extraNum

    const payload = {
      user_id: user.id,
      cliente_id: cliente.id,
      cliente_nombre: cliente.nombre,
      fecha: new Date(fecha + 'T12:00:00').toISOString(),
      productos: sinPedido ? [] : itemsAGuardar.map(i => ({
        id: i.producto.id,
        nombre: i.producto.nombre,
        unidad: i.producto.unidad,
        precio: i.producto.precio,
        cantidad: i.cantidad,
        subtotal: i.producto.precio * i.cantidad,
      })),
      total: sinPedido ? 0 : totalPedido,
      monto_extra: sinPedido ? 0 : extraNum,
      estado: 'pendiente',
    }

    const { data, error } = await supabase.from('pedidos').insert(payload).select('id').single()
    return { pedidoId: data?.id, error, totalPedido }
  }

  // ── Avanzar / Sin pedido ─────────────────────────────────────────────────────

  async function handleGuardarYSiguiente(sinPedido = false) {
    if (!clienteActual) return
    setGuardando(true)

    const itemsAGuardar = sinPedido ? [] : items
    const extra = sinPedido ? 0 : montoExtra
    const { pedidoId, error, totalPedido } = await guardarPedido(clienteActual, itemsAGuardar, sinPedido, extra)

    if (!error) {
      setPedidosCargados(prev => [
        ...prev,
        { cliente: clienteActual, pedidoId, items: itemsAGuardar, total: sinPedido ? 0 : totalPedido, sinPedido, montoExtra: Number(extra) || 0 },
      ])
    }

    setItems([])
    setItemSelect(EMPTY_ITEM)
    setMontoExtra('')
    setGuardando(false)

    const siguiente = indice + 1
    if (siguiente >= clientes.length) {
      setPaso('resumen')
    } else {
      setIndice(siguiente)
    }
  }

  // ── Edición desde resumen ────────────────────────────────────────────────────

  function abrirEdicion(idx) {
    setEditandoIdx(idx)
    setEditItems(pedidosCargados[idx].items.map(i => ({ ...i })))
    setEditItemSelect(EMPTY_ITEM)
    setEditMontoExtra(String(pedidosCargados[idx].montoExtra || ''))
  }

  function cerrarEdicion() {
    setEditandoIdx(null)
  }

  function addEditItem() {
    if (!editItemSelect.producto) return
    const idx = editItems.findIndex(i => i.producto.id === editItemSelect.producto.id)
    if (idx >= 0) {
      setEditItems(prev => prev.map((i, n) => n === idx ? { ...i, cantidad: i.cantidad + editItemSelect.cantidad } : i))
    } else {
      setEditItems(prev => [...prev, { ...editItemSelect }])
    }
    setEditItemSelect(EMPTY_ITEM)
  }

  function removeEditItem(idx) {
    setEditItems(prev => prev.filter((_, i) => i !== idx))
  }

  async function guardarEdicion() {
    const entrada = pedidosCargados[editandoIdx]
    setGuardandoEdit(true)

    const extraNum = Number(editMontoExtra) || 0
    const totalItems = editItems.reduce((s, i) => s + i.producto.precio * i.cantidad, 0)
    const totalNuevo = totalItems + extraNum

    const { error } = await supabase.from('pedidos').update({
      productos: editItems.map(i => ({
        id: i.producto.id,
        nombre: i.producto.nombre,
        unidad: i.producto.unidad,
        precio: i.producto.precio,
        cantidad: i.cantidad,
        subtotal: i.producto.precio * i.cantidad,
      })),
      total: totalNuevo,
      monto_extra: extraNum,
      estado: 'pendiente',
    }).eq('id', entrada.pedidoId)

    if (!error) {
      setPedidosCargados(prev => prev.map((p, i) =>
        i === editandoIdx ? { ...p, items: editItems, total: totalNuevo, sinPedido: editItems.length === 0 && extraNum === 0, montoExtra: extraNum } : p
      ))
    }

    setGuardandoEdit(false)
    cerrarEdicion()
  }

  // ── Iniciar ──────────────────────────────────────────────────────────────────

  function iniciar() {
    setIndice(0)
    setItems([])
    setItemSelect(EMPTY_ITEM)
    setMontoExtra('')
    setPedidosCargados([])
    setEditandoIdx(null)
    setModalExtra(false)
    setPaso('cargando')
  }

  function reiniciar() {
    setPaso('inicio')
  }

  // ── RENDER ───────────────────────────────────────────────────────────────────

  if (loading) return <p style={styles.muted}>Cargando...</p>

  if (clientes.length === 0) return (
    <div style={styles.empty}>
      <p>No hay clientes registrados. Primero agregá clientes en la sección Clientes.</p>
    </div>
  )

  // INICIO
  if (paso === 'inicio') return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Carga Rápida de Pedidos</h2>
      </div>
      <div style={styles.inicioCard}>
        <CheckCircle size={40} color="var(--color-primary)" />
        <h3 style={styles.inicioTitle}>¿Listo para cargar los pedidos del día?</h3>
        <p style={styles.inicioDesc}>
          Se recorrerán <strong>{clientes.length} clientes</strong> uno por uno.<br />
          Podés asignar productos o marcar "Sin pedido" para cada uno.
        </p>
        <div style={styles.fechaRow}>
          <label style={styles.label}>Fecha de los pedidos</label>
          <input type="date" style={styles.dateInput} value={fecha}
            onChange={e => setFecha(e.target.value)} />
        </div>
        <button style={styles.btnPrimary} onClick={iniciar}>
          Comenzar carga <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )

  // RESUMEN
  if (paso === 'resumen') {
    const totalGeneral = pedidosCargados.filter(p => !p.sinPedido).reduce((s, p) => s + p.total, 0)
    const conPedido = pedidosCargados.filter(p => !p.sinPedido).length
    const sinPedidoCount = pedidosCargados.filter(p => p.sinPedido).length

    return (
      <div>
        <div style={styles.header}>
          <h2 style={styles.title}>Resumen de carga</h2>
          <button style={styles.btnSecondary} onClick={reiniciar}>Nueva carga</button>
        </div>

        {/* Tarjetas resumen */}
        <div style={styles.statsRow}>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Con pedido</span>
            <span style={{ ...styles.statVal, color: 'var(--color-primary)' }}>{conPedido}</span>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Sin pedido</span>
            <span style={{ ...styles.statVal, color: 'var(--color-text-muted)' }}>{sinPedidoCount}</span>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Total del día</span>
            <span style={{ ...styles.statVal, color: '#4caf7d' }}>${totalGeneral.toLocaleString('es-AR')}</span>
          </div>
        </div>

        {/* Tabla resumen */}
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                {['Cliente', 'Productos', 'Total', 'Acción'].map(c => (
                  <th key={c} style={styles.th}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pedidosCargados.map((p, idx) => (
                <tr key={idx} style={{ ...styles.tr, opacity: p.sinPedido ? 0.5 : 1 }}>
                  <td style={styles.td}>{p.cliente.nombre}</td>
                  <td style={{ ...styles.td, color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
                    {p.sinPedido
                      ? <em>Sin pedido</em>
                      : p.items.map(i => `${i.producto.nombre} x${i.cantidad}`).join(', ')}
                  </td>
                  <td style={styles.td}>
                    {p.sinPedido ? '—' : `$${p.total.toLocaleString('es-AR')}`}
                  </td>
                  <td style={styles.td}>
                    <button style={styles.editBtn} onClick={() => abrirEdicion(idx)}>
                      <Pencil size={14} /> Modificar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Modal edición */}
        {editandoIdx !== null && (
          <div style={styles.overlay} onClick={cerrarEdicion}>
            <div style={styles.modal} onClick={e => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>
                  Modificar: {pedidosCargados[editandoIdx]?.cliente.nombre}
                </h3>
                <button style={styles.closeBtn} onClick={cerrarEdicion}><X size={20} /></button>
              </div>

              <label style={styles.label}>Agregar producto</label>
              <div style={styles.itemRow}>
                <select style={{ ...styles.input, flex: 2 }}
                  value={editItemSelect.producto?.id ?? ''}
                  onChange={e => setEditItemSelect(prev => ({ ...prev, producto: productos.find(p => p.id === e.target.value) ?? null }))}>
                  <option value="">Producto...</option>
                  {productos.map(p => <option key={p.id} value={p.id}>{p.nombre} (${Number(p.precio).toLocaleString('es-AR')}/{p.unidad})</option>)}
                </select>
                <input style={{ ...styles.input, flex: '0 0 70px' }} type="number" min="1"
                  value={editItemSelect.cantidad}
                  onChange={e => setEditItemSelect(prev => ({ ...prev, cantidad: Number(e.target.value) }))} />
                <button style={styles.addItemBtn} onClick={addEditItem}><Plus size={18} /></button>
              </div>

              {editItems.length > 0 && (
                <div style={styles.itemList}>
                  {editItems.map((item, i) => (
                    <div key={i} style={styles.itemFila}>
                      <span style={styles.itemNombre}>{item.producto.nombre} x{item.cantidad} {item.producto.unidad}</span>
                      <span style={styles.itemSubtotal}>${(item.producto.precio * item.cantidad).toLocaleString('es-AR')}</span>
                      <button style={styles.removeBtn} onClick={() => removeEditItem(i)}><Trash2 size={14} /></button>
                    </div>
                  ))}
                  <div style={styles.montoExtraFila}>
                    <span style={styles.montoExtraLabel}>Monto extra ($)</span>
                    <input style={styles.montoExtraInput} type="number" min="0" step="0.01" placeholder="0"
                      value={editMontoExtra} onChange={e => setEditMontoExtra(e.target.value)} />
                  </div>
                  <div style={styles.itemTotal}>
                    Total: <strong>${(editItems.reduce((s, i) => s + i.producto.precio * i.cantidad, 0) + (Number(editMontoExtra) || 0)).toLocaleString('es-AR')}</strong>
                  </div>
                </div>
              )}

              <div style={styles.modalActions}>
                <button style={styles.btnSecondary} onClick={cerrarEdicion}>Cancelar</button>
                <button style={styles.btnPrimary} onClick={guardarEdicion} disabled={guardandoEdit}>
                  {guardandoEdit ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // CARGANDO
  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Carga Rápida</h2>
        <span style={styles.progresoBadge}>{indice + 1} de {clientes.length}</span>
      </div>

      {/* Barra de progreso */}
      <div style={styles.progresoBar}>
        <div style={{ ...styles.progresoFill, width: `${progreso}%` }} />
      </div>

      <div style={styles.cargaCard}>
        <div style={styles.clienteHeader}>
          <div>
            <p style={styles.clienteNumero}>Cliente {indice + 1} de {clientes.length}</p>
            <h3 style={styles.clienteNombre}>{clienteActual?.nombre}</h3>
            {clienteActual?.direccion && <p style={styles.clienteDir}>{clienteActual.direccion}</p>}
          </div>
          {pedidosCargados.length > 0 && (
            <div style={styles.yaGuardados}>
              <CheckCircle size={14} color="#4caf7d" />
              <span>{pedidosCargados.length} guardado{pedidosCargados.length !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>

        {/* Agregar producto */}
        <label style={styles.label}>Agregar producto</label>
        <div style={styles.itemRow}>
          <select style={{ ...styles.input, flex: 2 }}
            value={itemSelect.producto?.id ?? ''}
            onChange={e => handleItemSelect('producto', e.target.value)}>
            <option value="">Producto...</option>
            {productos.map(p => (
              <option key={p.id} value={p.id}>{p.nombre} (${Number(p.precio).toLocaleString('es-AR')}/{p.unidad})</option>
            ))}
          </select>
          <input style={{ ...styles.input, flex: '0 0 70px' }} type="number" min="1"
            value={itemSelect.cantidad}
            onChange={e => handleItemSelect('cantidad', e.target.value)} />
          <button style={styles.addItemBtn} onClick={addItem}><Plus size={18} /></button>
        </div>

        <button style={styles.btnAgregarOtro} onClick={() => { setExtraForm(EMPTY_EXTRA_MODAL); setModalExtra(true) }}>
          ➕ Agregar otro producto
        </button>

        {/* Lista de items */}
        {items.length > 0 && (
          <div style={styles.itemList}>
            {items.map((item, idx) => (
              <div key={idx} style={styles.itemFila}>
                <span style={styles.itemNombre}>{item.producto.nombre} x{item.cantidad} {item.producto.unidad}</span>
                <span style={styles.itemSubtotal}>${(item.producto.precio * item.cantidad).toLocaleString('es-AR')}</span>
                <button style={styles.removeBtn} onClick={() => removeItem(idx)}><Trash2 size={14} /></button>
              </div>
            ))}
            {/* Monto extra */}
            <div style={styles.montoExtraFila}>
              <span style={styles.montoExtraLabel}>Monto extra ($)</span>
              <input
                style={styles.montoExtraInput}
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={montoExtra}
                onChange={e => setMontoExtra(e.target.value)}
              />
            </div>
            <div style={styles.itemTotal}>
              Total: <strong>${total.toLocaleString('es-AR')}</strong>
              {Number(montoExtra) > 0 && (
                <span style={styles.extraNote}> (incl. ${Number(montoExtra).toLocaleString('es-AR')} extra)</span>
              )}
            </div>
          </div>
        )}

        {/* Modal producto extra */}
        {modalExtra && (
          <div style={styles.overlay} onClick={() => setModalExtra(false)}>
            <div style={styles.modal} onClick={e => e.stopPropagation()}>
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>Agregar producto extra</h3>
                <button style={styles.closeBtn} onClick={() => setModalExtra(false)}><X size={20} /></button>
              </div>
              <label style={styles.label}>Descripción *</label>
              <input style={styles.input} placeholder="Ej: Torta especial"
                value={extraForm.descripcion}
                onChange={e => setExtraForm(f => ({ ...f, descripcion: e.target.value }))}
                autoFocus />
              <label style={styles.label}>Precio unitario *</label>
              <input style={styles.input} type="number" min="0" step="0.01" placeholder="0"
                value={extraForm.precio}
                onChange={e => setExtraForm(f => ({ ...f, precio: e.target.value }))} />
              <label style={styles.label}>Cantidad</label>
              <input style={styles.input} type="number" min="1"
                value={extraForm.cantidad}
                onChange={e => setExtraForm(f => ({ ...f, cantidad: Number(e.target.value) }))} />
              {extraForm.precio && extraForm.cantidad && (
                <p style={styles.extraPreview}>
                  Subtotal: <strong>${(Number(extraForm.precio) * Number(extraForm.cantidad)).toLocaleString('es-AR')}</strong>
                </p>
              )}
              <div style={styles.modalActions}>
                <button style={styles.btnSecondary} onClick={() => setModalExtra(false)}>Cancelar</button>
                <button style={styles.btnPrimary} onClick={agregarProductoExtra}
                  disabled={!extraForm.descripcion.trim() || !extraForm.precio}>
                  Agregar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Acciones */}
        <div style={styles.botonesAccion}>
          <button style={styles.btnSinPedido} onClick={() => handleGuardarYSiguiente(true)} disabled={guardando}>
            <SkipForward size={16} /> Sin pedido
          </button>
          <button style={styles.btnPrimary} onClick={() => handleGuardarYSiguiente(false)} disabled={guardando || items.length === 0}>
            {guardando ? 'Guardando...' : indice + 1 === clientes.length ? 'Finalizar' : 'Siguiente'}
            {!guardando && <ChevronRight size={16} />}
          </button>
        </div>
      </div>

      {/* Mini historial de los ya guardados */}
      {pedidosCargados.length > 0 && (
        <div style={styles.historialBox}>
          <p style={styles.historialTitle}>Ya cargados</p>
          {pedidosCargados.map((p, i) => (
            <div key={i} style={styles.historialFila}>
              <CheckCircle size={13} color="#4caf7d" />
              <span style={styles.historialNombre}>{p.cliente.nombre}</span>
              <span style={styles.historialTotal}>
                {p.sinPedido ? <em style={{ color: 'var(--color-text-muted)' }}>Sin pedido</em> : `$${p.total.toLocaleString('es-AR')}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const styles = {
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' },
  title: { fontSize: '1.4rem', color: 'var(--color-text)' },
  muted: { color: 'var(--color-text-muted)' },
  empty: { textAlign: 'center', padding: '3rem', color: 'var(--color-text-muted)', backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)' },

  inicioCard: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)',
    padding: '3rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', textAlign: 'center',
  },
  inicioTitle: { fontSize: '1.2rem', fontWeight: '700', color: 'var(--color-text)', margin: 0 },
  inicioDesc: { color: 'var(--color-text-muted)', fontSize: '0.95rem', lineHeight: '1.6' },
  fechaRow: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' },

  progresoBadge: {
    fontSize: '0.85rem', fontWeight: '700', color: 'var(--color-primary)',
    backgroundColor: '#fdf0e0', padding: '0.3rem 0.8rem', borderRadius: '999px',
  },
  progresoBar: {
    height: '6px', backgroundColor: 'var(--color-border)', borderRadius: '999px',
    marginBottom: '1.25rem', overflow: 'hidden',
  },
  progresoFill: { height: '100%', backgroundColor: 'var(--color-primary)', borderRadius: '999px', transition: 'width 0.3s' },

  cargaCard: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)',
    padding: '1.5rem', marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem',
  },
  clienteHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' },
  clienteNumero: { fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 4px' },
  clienteNombre: { fontSize: '1.3rem', fontWeight: '700', color: 'var(--color-text)', margin: '0 0 2px' },
  clienteDir: { fontSize: '0.85rem', color: 'var(--color-text-muted)', margin: 0 },
  yaGuardados: { display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', color: '#4caf7d', fontWeight: '600' },

  label: { display: 'block', fontSize: '0.78rem', fontWeight: '600', color: 'var(--color-text-muted)', marginBottom: '0.25rem' },
  input: {
    padding: '0.6rem 0.8rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)',
    fontSize: '0.9rem', backgroundColor: 'var(--color-bg)', color: 'var(--color-text)', outline: 'none', width: '100%',
  },
  dateInput: {
    padding: '0.5rem 0.8rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)',
    fontSize: '0.9rem', backgroundColor: 'var(--color-bg)', color: 'var(--color-text)', outline: 'none',
  },
  itemRow: { display: 'flex', gap: '0.5rem', alignItems: 'center' },
  addItemBtn: {
    flexShrink: 0, padding: '0.6rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: 'var(--radius)', display: 'flex', alignItems: 'center',
  },
  itemList: {
    border: '1px solid var(--color-border)', borderRadius: 'var(--radius)',
    overflow: 'hidden', display: 'flex', flexDirection: 'column',
  },
  itemFila: {
    display: 'flex', alignItems: 'center', gap: '0.5rem',
    padding: '0.5rem 0.75rem', borderBottom: '1px solid var(--color-border)',
  },
  itemNombre: { flex: 1, fontSize: '0.9rem', color: 'var(--color-text)' },
  itemSubtotal: { fontSize: '0.9rem', fontWeight: '600', color: 'var(--color-text)', whiteSpace: 'nowrap' },
  removeBtn: { background: 'none', border: 'none', color: 'var(--color-danger)', display: 'flex', alignItems: 'center', padding: '2px' },
  itemTotal: { padding: '0.5rem 0.75rem', textAlign: 'right', fontSize: '0.95rem', color: 'var(--color-text)', backgroundColor: 'var(--color-bg)' },

  botonesAccion: { display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' },
  btnPrimary: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.65rem 1.25rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: 'var(--radius)', fontSize: '0.95rem', fontWeight: '600',
  },
  btnSecondary: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.65rem 1.25rem', backgroundColor: 'transparent', color: 'var(--color-text)',
    border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '0.95rem', fontWeight: '600',
  },
  btnSinPedido: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.65rem 1.25rem', backgroundColor: 'transparent', color: 'var(--color-text-muted)',
    border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '0.95rem',
  },

  historialBox: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)',
    padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem',
  },
  historialTitle: { fontSize: '0.75rem', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 0.25rem' },
  historialFila: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  historialNombre: { flex: 1, fontSize: '0.88rem', color: 'var(--color-text)' },
  historialTotal: { fontSize: '0.88rem', fontWeight: '600', color: 'var(--color-text)' },

  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' },
  statCard: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)',
    padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.3rem',
  },
  statLabel: { fontSize: '0.72rem', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  statVal: { fontSize: '1.6rem', fontWeight: '700' },

  tableWrapper: { backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', overflowX: 'auto', marginBottom: '1.5rem' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--color-border)' },
  tr: { borderBottom: '1px solid var(--color-border)' },
  td: { padding: '0.75rem 1rem', fontSize: '0.9rem', color: 'var(--color-text)', verticalAlign: 'middle' },
  editBtn: {
    display: 'flex', alignItems: 'center', gap: '0.35rem',
    padding: '0.35rem 0.75rem', border: '1px solid var(--color-border)',
    borderRadius: '4px', background: 'none', color: 'var(--color-text-muted)', fontSize: '0.82rem',
  },

  overlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
    width: '100%', maxWidth: '500px', padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto',
    display: 'flex', flexDirection: 'column', gap: '0.75rem',
  },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: '1rem', fontWeight: '700', color: 'var(--color-text)', margin: 0 },
  closeBtn: { background: 'none', border: 'none', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '4px' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' },

  btnAgregarOtro: {
    background: 'none', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius)',
    color: 'var(--color-primary)', fontSize: '0.85rem', padding: '0.4rem 0.9rem',
    width: '100%', textAlign: 'left',
  },
  montoExtraFila: {
    display: 'flex', alignItems: 'center', gap: '0.75rem',
    padding: '0.5rem 0.75rem', borderBottom: '1px solid var(--color-border)',
    backgroundColor: 'var(--color-bg)',
  },
  montoExtraLabel: { flex: 1, fontSize: '0.85rem', color: 'var(--color-text-muted)', fontStyle: 'italic' },
  montoExtraInput: {
    width: '100px', padding: '0.35rem 0.6rem',
    border: '1px solid var(--color-border)', borderRadius: 'var(--radius)',
    fontSize: '0.9rem', backgroundColor: 'var(--color-surface)',
    color: 'var(--color-text)', outline: 'none', textAlign: 'right',
  },
  extraNote: { fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: '400' },
  extraPreview: { fontSize: '0.9rem', color: 'var(--color-text)', margin: '0.25rem 0' },
}
