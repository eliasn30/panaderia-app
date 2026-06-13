import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { PackagePlus, Pencil, Trash2, X } from 'lucide-react'

const UNIDADES = ['kg', 'docena', 'par', 'unidad', 'x12']
const EMPTY_FORM = { nombre: '', unidad: 'unidad', precio: '' }

export default function Productos() {
  const [productos, setProductos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchProductos()
  }, [])

  async function fetchProductos() {
    setLoading(true)
    const { data, error } = await supabase
      .from('productos')
      .select('*')
      .order('nombre', { ascending: true })
    if (!error) setProductos(data)
    setLoading(false)
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setModalOpen(true)
  }

  function openEdit(producto) {
    setEditing(producto)
    setForm({
      nombre: producto.nombre,
      unidad: producto.unidad,
      precio: String(producto.precio),
    })
    setError('')
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditing(null)
    setError('')
  }

  function handleChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!form.nombre.trim()) {
      setError('El nombre es obligatorio.')
      return
    }
    if (!form.precio || isNaN(Number(form.precio)) || Number(form.precio) < 0) {
      setError('El precio debe ser un número válido.')
      return
    }

    setSaving(true)
    const payload = {
      nombre: form.nombre.trim(),
      unidad: form.unidad,
      precio: Number(form.precio),
    }

    let err
    if (editing) {
      ;({ error: err } = await supabase
        .from('productos')
        .update(payload)
        .eq('id', editing.id))
    } else {
      const { data: { user } } = await supabase.auth.getUser()
      ;({ error: err } = await supabase
        .from('productos')
        .insert({ ...payload, user_id: user.id }))
    }

    setSaving(false)
    if (err) {
      setError(err.message)
    } else {
      closeModal()
      fetchProductos()
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('¿Eliminar este producto?')) return
    await supabase.from('productos').delete().eq('id', id)
    fetchProductos()
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Productos</h2>
        <button style={styles.addBtn} onClick={openCreate}>
          <PackagePlus size={18} />
          Agregar Producto
        </button>
      </div>

      {loading ? (
        <p style={styles.muted}>Cargando...</p>
      ) : productos.length === 0 ? (
        <div style={styles.empty}>
          <p>No hay productos registrados.</p>
        </div>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                {['Nombre', 'Unidad', 'Precio', 'Acciones'].map(col => (
                  <th key={col} style={styles.th}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {productos.map(p => (
                <tr key={p.id} style={styles.tr}>
                  <td style={styles.td}>{p.nombre}</td>
                  <td style={styles.td}>{p.unidad}</td>
                  <td style={styles.td}>${Number(p.precio).toLocaleString('es-AR')}</td>
                  <td style={styles.td}>
                    <div style={styles.actions}>
                      <button style={styles.editBtn} onClick={() => openEdit(p)} title="Editar">
                        <Pencil size={15} />
                      </button>
                      <button style={styles.deleteBtn} onClick={() => handleDelete(p.id)} title="Eliminar">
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
              <h3 style={styles.modalTitle}>{editing ? 'Editar Producto' : 'Nuevo Producto'}</h3>
              <button style={styles.closeBtn} onClick={closeModal}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <label style={styles.label}>Nombre *</label>
              <input
                style={styles.input}
                name="nombre"
                value={form.nombre}
                onChange={handleChange}
                placeholder="Ej: Pan de campo"
                autoFocus
              />

              <label style={styles.label}>Unidad *</label>
              <select style={styles.input} name="unidad" value={form.unidad} onChange={handleChange}>
                {UNIDADES.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>

              <label style={styles.label}>Precio *</label>
              <input
                style={styles.input}
                name="precio"
                type="number"
                min="0"
                step="0.01"
                value={form.precio}
                onChange={handleChange}
                placeholder="Ej: 1500"
              />

              {error && <p style={styles.error}>{error}</p>}

              <div style={styles.formActions}>
                <button type="button" style={styles.cancelBtn} onClick={closeModal}>
                  Cancelar
                </button>
                <button type="submit" style={styles.saveBtn} disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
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
  muted: {
    color: 'var(--color-text-muted)',
  },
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
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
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
  tr: {
    borderBottom: '1px solid var(--color-border)',
  },
  td: {
    padding: '0.75rem 1rem',
    fontSize: '0.95rem',
    color: 'var(--color-text)',
    verticalAlign: 'middle',
  },
  actions: {
    display: 'flex',
    gap: '0.5rem',
  },
  editBtn: {
    background: 'none',
    border: '1px solid var(--color-border)',
    borderRadius: '4px',
    padding: '4px 8px',
    color: 'var(--color-text-muted)',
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
    maxWidth: '440px',
    padding: '1.5rem',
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
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
  },
  label: {
    fontSize: '0.8rem',
    fontWeight: '600',
    color: 'var(--color-text-muted)',
    marginTop: '0.5rem',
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
  error: {
    color: 'var(--color-danger)',
    fontSize: '0.875rem',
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
