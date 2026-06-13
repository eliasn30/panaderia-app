import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { UserPlus, Pencil, Trash2, X } from 'lucide-react'

const EMPTY_FORM = { nombre: '', telefono: '', direccion: '', notas: '', orden_reparto: '' }

export default function Clientes() {
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { fetchClientes() }, [])

  async function fetchClientes() {
    setLoading(true)
    const { data, error } = await supabase
      .from('clientes')
      .select('*')
      .order('orden_reparto', { ascending: true, nullsFirst: false })
    if (!error) setClientes(data)
    setLoading(false)
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setModalOpen(true)
  }

  function openEdit(cliente) {
    setEditing(cliente)
    setForm({
      nombre: cliente.nombre ?? '',
      telefono: cliente.telefono ?? '',
      direccion: cliente.direccion ?? '',
      notas: cliente.notas ?? '',
      orden_reparto: cliente.orden_reparto != null ? String(cliente.orden_reparto) : '',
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
    if (!form.nombre.trim()) { setError('El nombre es obligatorio.'); return }

    const orden = form.orden_reparto !== '' ? Number(form.orden_reparto) : null

    setSaving(true)
    let err
    if (editing) {
      ;({ error: err } = await supabase.from('clientes').update({
        nombre: form.nombre.trim(),
        telefono: form.telefono.trim(),
        direccion: form.direccion.trim(),
        notas: form.notas.trim(),
        orden_reparto: orden,
      }).eq('id', editing.id))
    } else {
      const { data: { user } } = await supabase.auth.getUser()
      ;({ error: err } = await supabase.from('clientes').insert({
        nombre: form.nombre.trim(),
        telefono: form.telefono.trim(),
        direccion: form.direccion.trim(),
        notas: form.notas.trim(),
        orden_reparto: orden,
        user_id: user.id,
      }))
    }

    setSaving(false)
    if (err) { setError(err.message); return }
    closeModal()
    fetchClientes()
  }

  async function handleDelete(id) {
    if (!window.confirm('¿Eliminar este cliente?')) return
    await supabase.from('clientes').delete().eq('id', id)
    fetchClientes()
  }

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Clientes</h2>
        <button style={styles.addBtn} onClick={openCreate}>
          <UserPlus size={18} />
          Agregar Cliente
        </button>
      </div>

      {loading ? (
        <p style={styles.muted}>Cargando...</p>
      ) : clientes.length === 0 ? (
        <div style={styles.empty}><p>No hay clientes registrados.</p></div>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                {['#', 'Nombre', 'Teléfono', 'Dirección', 'Notas', 'Acciones'].map(col => (
                  <th key={col} style={styles.th}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {clientes.map(c => (
                <tr key={c.id} style={styles.tr}>
                  <td style={{ ...styles.td, ...styles.tdOrden }}>
                    {c.orden_reparto != null ? (
                      <span style={styles.ordenBadge}>{c.orden_reparto}</span>
                    ) : '—'}
                  </td>
                  <td style={styles.td}>{c.nombre}</td>
                  <td style={styles.td}>{c.telefono || '—'}</td>
                  <td style={styles.td}>{c.direccion || '—'}</td>
                  <td style={styles.td}>{c.notas || '—'}</td>
                  <td style={styles.td}>
                    <div style={styles.rowActions}>
                      <button style={styles.editBtn} onClick={() => openEdit(c)} title="Editar">
                        <Pencil size={15} />
                      </button>
                      <button style={styles.deleteBtn} onClick={() => handleDelete(c.id)} title="Eliminar">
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
              <h3 style={styles.modalTitle}>{editing ? 'Editar Cliente' : 'Nuevo Cliente'}</h3>
              <button style={styles.closeBtn} onClick={closeModal}><X size={20} /></button>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <label style={styles.label}>Nombre *</label>
              <input style={styles.input} name="nombre" value={form.nombre}
                onChange={handleChange} placeholder="Ej: María García" autoFocus />

              <label style={styles.label}>Teléfono</label>
              <input style={styles.input} name="telefono" value={form.telefono}
                onChange={handleChange} placeholder="Ej: +54 9 11 1234-5678" />

              <label style={styles.label}>Dirección</label>
              <input style={styles.input} name="direccion" value={form.direccion}
                onChange={handleChange} placeholder="Ej: Av. Siempre Viva 742" />

              <label style={styles.label}>Orden de reparto</label>
              <input style={styles.input} name="orden_reparto" type="number" min="1"
                value={form.orden_reparto}
                onChange={handleChange} placeholder="Ej: 1, 2, 3... (opcional)" />

              <label style={styles.label}>Notas</label>
              <textarea style={{ ...styles.input, ...styles.textarea }} name="notas"
                value={form.notas} onChange={handleChange}
                placeholder="Preferencias, alergias, etc." rows={3} />

              {error && <p style={styles.error}>{error}</p>}

              <div style={styles.actions}>
                <button type="button" style={styles.cancelBtn} onClick={closeModal}>Cancelar</button>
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
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' },
  title: { fontSize: '1.4rem', color: 'var(--color-text)' },
  addBtn: {
    display: 'flex', alignItems: 'center', gap: '0.5rem',
    padding: '0.6rem 1.2rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: 'var(--radius)', fontSize: '0.9rem', fontWeight: '600',
  },
  muted: { color: 'var(--color-text-muted)' },
  empty: {
    textAlign: 'center', padding: '3rem', color: 'var(--color-text-muted)',
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)',
  },
  tableWrapper: { overflowX: 'auto', backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left', padding: '0.75rem 1rem', fontSize: '0.8rem', fontWeight: '700',
    color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em',
    borderBottom: '2px solid var(--color-border)',
  },
  tr: { borderBottom: '1px solid var(--color-border)' },
  td: { padding: '0.75rem 1rem', fontSize: '0.95rem', color: 'var(--color-text)', verticalAlign: 'middle' },
  tdOrden: { textAlign: 'center' },
  ordenBadge: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: '26px', height: '26px', borderRadius: '50%',
    backgroundColor: 'var(--color-primary)', color: '#fff',
    fontSize: '0.78rem', fontWeight: '700',
  },
  rowActions: { display: 'flex', gap: '0.5rem' },
  editBtn: {
    background: 'none', border: '1px solid var(--color-border)', borderRadius: '4px',
    padding: '4px 8px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
  },
  deleteBtn: {
    background: 'none', border: '1px solid var(--color-border)', borderRadius: '4px',
    padding: '4px 8px', color: 'var(--color-danger)', display: 'flex', alignItems: 'center',
  },
  overlay: {
    position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
  },
  modal: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.18)', width: '100%', maxWidth: '480px', padding: '1.5rem',
  },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' },
  modalTitle: { fontSize: '1.1rem', fontWeight: '700', color: 'var(--color-text)' },
  closeBtn: {
    background: 'none', border: 'none', color: 'var(--color-text-muted)',
    display: 'flex', alignItems: 'center', padding: '4px', borderRadius: '4px',
  },
  form: { display: 'flex', flexDirection: 'column', gap: '0.4rem' },
  label: { fontSize: '0.8rem', fontWeight: '600', color: 'var(--color-text-muted)', marginTop: '0.5rem' },
  input: {
    padding: '0.6rem 0.8rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)',
    fontSize: '0.95rem', backgroundColor: 'var(--color-bg)', color: 'var(--color-text)', outline: 'none', width: '100%',
  },
  textarea: { resize: 'vertical', fontFamily: 'inherit' },
  error: { color: 'var(--color-danger)', fontSize: '0.875rem' },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' },
  cancelBtn: {
    padding: '0.6rem 1.2rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)',
    background: 'none', color: 'var(--color-text-muted)', fontSize: '0.9rem',
  },
  saveBtn: {
    padding: '0.6rem 1.2rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: 'var(--radius)', fontSize: '0.9rem', fontWeight: '600',
  },
}
