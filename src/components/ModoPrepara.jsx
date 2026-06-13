import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../config/supabaseClient'
import { ChevronLeft, ChevronRight, CheckCircle2, Circle, Package, MapPin, Hash, RefreshCw } from 'lucide-react'

function toLocalDate(date) {
  return date.toLocaleDateString('en-CA')
}

export default function ModoPrepara() {
  const [pedidos, setPedidos] = useState([])
  const [loading, setLoading] = useState(true)
  const [current, setCurrent] = useState(0)
  const [marking, setMarking] = useState(false)
  const [fin, setFin] = useState(false)

  const fetchPedidos = useCallback(async () => {
    setLoading(true)
    setFin(false)

    const hoy = toLocalDate(new Date())
    const inicio = `${hoy}T00:00:00`
    const cierre = `${hoy}T23:59:59`

    const [{ data: pedData }, { data: clientData }] = await Promise.all([
      supabase
        .from('pedidos')
        .select('*')
        .gte('fecha', inicio)
        .lte('fecha', cierre)
        .neq('estado', 'entregado'),
      supabase.from('clientes').select('id, direccion, orden_reparto'),
    ])

    const clientMap = {}
    for (const c of clientData ?? []) clientMap[c.id] = c

    const merged = (pedData ?? []).map(p => ({
      ...p,
      direccion: clientMap[p.cliente_id]?.direccion ?? '',
      orden_reparto: clientMap[p.cliente_id]?.orden_reparto ?? null,
    }))

    merged.sort((a, b) => {
      const oa = a.orden_reparto
      const ob = b.orden_reparto
      if (oa == null && ob == null) return 0
      if (oa == null) return 1
      if (ob == null) return -1
      return oa - ob
    })

    setPedidos(merged)
    setCurrent(0)
    setLoading(false)
  }, [])

  useEffect(() => { fetchPedidos() }, [fetchPedidos])

  // keyboard navigation
  useEffect(() => {
    function onKey(e) {
      if (fin) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') goNext()
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') goPrev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function marcarPreparado() {
    const pedido = pedidos[current]
    if (!pedido || pedido.estado === 'preparado') { goNext(); return }
    setMarking(true)
    await supabase.from('pedidos').update({ estado: 'preparado' }).eq('id', pedido.id)
    setPedidos(prev => prev.map((p, i) => i === current ? { ...p, estado: 'preparado' } : p))
    setMarking(false)
    if (current < pedidos.length - 1) {
      setCurrent(c => c + 1)
    } else {
      setFin(true)
    }
  }

  function goNext() {
    if (current < pedidos.length - 1) setCurrent(c => c + 1)
    else setFin(true)
  }

  function goPrev() {
    setFin(false)
    setCurrent(c => Math.max(0, c - 1))
  }

  const preparados = pedidos.filter(p => p.estado === 'preparado').length
  const total = pedidos.length

  if (loading) {
    return (
      <div style={styles.centered}>
        <RefreshCw size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--color-primary)' }} />
        <p style={styles.loadingText}>Cargando pedidos del día...</p>
        <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  if (total === 0) {
    return (
      <div style={styles.centered}>
        <Package size={48} style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }} />
        <h2 style={styles.emptyTitle}>No hay pedidos para hoy</h2>
        <p style={styles.emptyText}>Cargá pedidos desde la sección Pedidos o Cargar Rápido.</p>
        <button style={styles.refreshBtn} onClick={fetchPedidos}>
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>
    )
  }

  /* ── Pantalla de fin ── */
  if (fin) {
    return (
      <div style={styles.centered}>
        <div style={styles.finCard}>
          <div style={styles.finIcon}>🎉</div>
          <h2 style={styles.finTitle}>¡Listo!</h2>
          <p style={styles.finSub}>Revisaste todos los pedidos del día</p>

          <div style={styles.statsRow}>
            <div style={styles.statBox}>
              <span style={{ ...styles.statNum, color: '#4caf7d' }}>{preparados}</span>
              <span style={styles.statLabel}>Preparados</span>
            </div>
            <div style={styles.statDivider} />
            <div style={styles.statBox}>
              <span style={{ ...styles.statNum, color: 'var(--color-text-muted)' }}>{total - preparados}</span>
              <span style={styles.statLabel}>Pendientes</span>
            </div>
            <div style={styles.statDivider} />
            <div style={styles.statBox}>
              <span style={{ ...styles.statNum, color: 'var(--color-primary)' }}>{total}</span>
              <span style={styles.statLabel}>Total</span>
            </div>
          </div>

          {/* Resumen tabla */}
          <div style={styles.resumenTable}>
            {pedidos.map((p, i) => (
              <div key={p.id} style={styles.resumenRow}>
                <div style={styles.resumenLeft}>
                  {p.estado === 'preparado'
                    ? <CheckCircle2 size={18} color="#4caf7d" />
                    : <Circle size={18} color="var(--color-text-muted)" />}
                  {p.orden_reparto != null && (
                    <span style={styles.ordenSmall}>{p.orden_reparto}</span>
                  )}
                  <span style={styles.resumenNombre}>{p.cliente_nombre}</span>
                </div>
                <span style={styles.resumenTotal}>${Number(p.total ?? 0).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div style={styles.finActions}>
            <button style={styles.backBtn} onClick={goPrev}>
              <ChevronLeft size={18} /> Volver
            </button>
            <button style={styles.refreshBtn} onClick={fetchPedidos}>
              <RefreshCw size={16} /> Recargar
            </button>
          </div>
        </div>
      </div>
    )
  }

  /* ── Pantalla principal ── */
  const pedido = pedidos[current]
  const yaPreparado = pedido.estado === 'preparado'
  const productos = Array.isArray(pedido.productos) ? pedido.productos : []
  const montoExtra = Number(pedido.monto_extra ?? 0)

  return (
    <div style={styles.root}>
      {/* Barra de progreso */}
      <div style={styles.progressBar}>
        <div
          style={{ ...styles.progressFill, width: `${total > 0 ? (preparados / total) * 100 : 0}%` }}
        />
      </div>

      {/* Header con contador */}
      <div style={styles.topRow}>
        <span style={styles.counter}>
          <span style={styles.counterCurrent}>{current + 1}</span>
          <span style={styles.counterSep}> / </span>
          <span style={styles.counterTotal}>{total}</span>
        </span>
        <span style={styles.preparadosBadge}>
          <CheckCircle2 size={14} color="#4caf7d" />
          {preparados} preparados
        </span>
        <button style={styles.refreshBtnSm} onClick={fetchPedidos} title="Recargar">
          <RefreshCw size={15} />
        </button>
      </div>

      {/* Tarjeta del pedido */}
      <div style={{ ...styles.card, ...(yaPreparado ? styles.cardDone : {}) }}>
        {yaPreparado && (
          <div style={styles.doneBanner}>
            <CheckCircle2 size={18} color="#4caf7d" /> Ya marcado como preparado
          </div>
        )}

        {/* Nombre y orden */}
        <div style={styles.clienteHeader}>
          {pedido.orden_reparto != null && (
            <div style={styles.ordenBig}>
              <Hash size={16} />
              {pedido.orden_reparto}
            </div>
          )}
          <div>
            <h1 style={styles.clienteNombre}>{pedido.cliente_nombre}</h1>
            {pedido.direccion && (
              <div style={styles.direccion}>
                <MapPin size={14} style={{ flexShrink: 0 }} />
                {pedido.direccion}
              </div>
            )}
          </div>
        </div>

        {/* Productos */}
        <div style={styles.productosList}>
          {productos.length === 0 ? (
            <p style={styles.sinProductos}>Sin productos</p>
          ) : (
            productos.map((pr, i) => (
              <div key={i} style={styles.productoRow}>
                <span style={styles.productoCantidad}>{pr.cantidad}</span>
                <span style={styles.productoUnidad}>{pr.unidad ?? ''}</span>
                <span style={styles.productoNombre}>{pr.nombre}</span>
                <span style={styles.productoSubtotal}>
                  ${Number((pr.precio ?? 0) * (pr.cantidad ?? 1)).toFixed(2)}
                </span>
              </div>
            ))
          )}
          {montoExtra > 0 && (
            <div style={{ ...styles.productoRow, ...styles.extraRow }}>
              <span style={styles.productoCantidad}>+</span>
              <span style={styles.productoUnidad} />
              <span style={styles.productoNombre}>Monto extra</span>
              <span style={styles.productoSubtotal}>${montoExtra.toFixed(2)}</span>
            </div>
          )}
        </div>

        {/* Total */}
        <div style={styles.totalRow}>
          <span style={styles.totalLabel}>Total</span>
          <span style={styles.totalMonto}>${Number(pedido.total ?? 0).toFixed(2)}</span>
        </div>
      </div>

      {/* Botones de acción */}
      <div style={styles.actions}>
        <button
          style={{ ...styles.navBtn, ...(current === 0 ? styles.navBtnDisabled : {}) }}
          onClick={goPrev}
          disabled={current === 0}
        >
          <ChevronLeft size={22} />
          Anterior
        </button>

        {!yaPreparado ? (
          <button style={styles.prepBtn} onClick={marcarPreparado} disabled={marking}>
            {marking ? (
              <RefreshCw size={22} style={{ animation: 'spin 0.7s linear infinite' }} />
            ) : (
              <CheckCircle2 size={22} />
            )}
            {marking ? 'Guardando...' : 'Preparado'}
          </button>
        ) : (
          <button style={styles.nextBigBtn} onClick={goNext}>
            {current < total - 1 ? (
              <><ChevronRight size={22} /> Siguiente</>
            ) : (
              <>Ver resumen</>
            )}
          </button>
        )}

        <button
          style={styles.navBtn}
          onClick={goNext}
        >
          Siguiente
          <ChevronRight size={22} />
        </button>
      </div>

      {/* Mini dots */}
      <div style={styles.dots}>
        {pedidos.map((p, i) => (
          <button
            key={p.id}
            style={{
              ...styles.dot,
              ...(i === current ? styles.dotActive : {}),
              ...(p.estado === 'preparado' ? styles.dotDone : {}),
            }}
            onClick={() => { setFin(false); setCurrent(i) }}
            title={p.cliente_nombre}
          />
        ))}
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

const styles = {
  root: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    minHeight: 'calc(100vh - 60px - 4rem)', paddingBottom: '2rem',
    position: 'relative',
  },
  centered: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    minHeight: 'calc(100vh - 60px - 4rem)', gap: '1rem', textAlign: 'center',
  },
  loadingText: { color: 'var(--color-text-muted)', marginTop: '0.5rem' },
  emptyTitle: { fontSize: '1.4rem', color: 'var(--color-text)' },
  emptyText: { color: 'var(--color-text-muted)', maxWidth: '340px' },

  /* progress */
  progressBar: {
    width: '100%', height: '5px',
    backgroundColor: 'var(--color-border)', borderRadius: '3px',
    marginBottom: '1.25rem', overflow: 'hidden',
  },
  progressFill: {
    height: '100%', backgroundColor: '#4caf7d',
    borderRadius: '3px', transition: 'width 0.4s ease',
  },

  /* top row */
  topRow: {
    display: 'flex', alignItems: 'center', gap: '1rem',
    marginBottom: '1rem', width: '100%', maxWidth: '600px',
  },
  counter: { fontSize: '0.95rem', marginRight: 'auto' },
  counterCurrent: { fontSize: '1.3rem', fontWeight: '800', color: 'var(--color-primary)' },
  counterSep: { color: 'var(--color-text-muted)', fontSize: '1rem' },
  counterTotal: { color: 'var(--color-text-muted)', fontSize: '1rem' },
  preparadosBadge: {
    display: 'flex', alignItems: 'center', gap: '0.35rem',
    fontSize: '0.82rem', color: '#4caf7d', fontWeight: '600',
    backgroundColor: '#4caf7d18', padding: '3px 10px', borderRadius: '999px',
  },
  refreshBtnSm: {
    background: 'none', border: '1px solid var(--color-border)', borderRadius: '6px',
    padding: '4px 8px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
  },

  /* card */
  card: {
    width: '100%', maxWidth: '600px',
    backgroundColor: 'var(--color-surface)', borderRadius: '16px',
    boxShadow: '0 4px 24px rgba(0,0,0,0.10)', padding: '2rem',
    display: 'flex', flexDirection: 'column', gap: '1.25rem',
    border: '2px solid transparent', transition: 'border-color 0.3s',
  },
  cardDone: { borderColor: '#4caf7d' },
  doneBanner: {
    display: 'flex', alignItems: 'center', gap: '0.5rem',
    backgroundColor: '#4caf7d18', color: '#4caf7d',
    padding: '0.5rem 0.75rem', borderRadius: '8px',
    fontSize: '0.85rem', fontWeight: '600',
  },

  /* cliente */
  clienteHeader: { display: 'flex', alignItems: 'flex-start', gap: '1rem' },
  ordenBig: {
    display: 'flex', alignItems: 'center', gap: '3px',
    minWidth: '52px', height: '52px', borderRadius: '12px',
    backgroundColor: 'var(--color-primary)', color: '#fff',
    fontSize: '1.4rem', fontWeight: '800',
    justifyContent: 'center', flexShrink: 0,
  },
  clienteNombre: {
    fontSize: '1.8rem', fontWeight: '800', color: 'var(--color-text)',
    lineHeight: 1.1, margin: 0,
  },
  direccion: {
    display: 'flex', alignItems: 'center', gap: '0.35rem',
    fontSize: '0.9rem', color: 'var(--color-text-muted)', marginTop: '0.35rem',
  },

  /* productos */
  productosList: {
    display: 'flex', flexDirection: 'column', gap: '0.5rem',
    backgroundColor: 'var(--color-bg)', borderRadius: '10px', padding: '1rem',
  },
  sinProductos: { color: 'var(--color-text-muted)', textAlign: 'center', fontSize: '0.9rem' },
  productoRow: {
    display: 'grid',
    gridTemplateColumns: '2.5rem 3rem 1fr auto',
    alignItems: 'center', gap: '0.5rem',
    fontSize: '1rem', color: 'var(--color-text)',
    paddingBottom: '0.4rem',
    borderBottom: '1px solid var(--color-border)',
  },
  extraRow: {
    borderBottom: 'none', borderTop: '2px dashed var(--color-border)',
    paddingTop: '0.4rem', color: 'var(--color-text-muted)',
  },
  productoCantidad: {
    fontWeight: '800', fontSize: '1.15rem', color: 'var(--color-primary)', textAlign: 'right',
  },
  productoUnidad: {
    fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  productoNombre: { fontWeight: '500' },
  productoSubtotal: { fontWeight: '700', color: 'var(--color-text)', textAlign: 'right' },

  /* total */
  totalRow: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: '0.25rem',
  },
  totalLabel: { fontSize: '1rem', fontWeight: '600', color: 'var(--color-text-muted)' },
  totalMonto: { fontSize: '2rem', fontWeight: '900', color: 'var(--color-primary)' },

  /* acciones */
  actions: {
    display: 'flex', gap: '0.75rem', marginTop: '1.25rem',
    width: '100%', maxWidth: '600px', alignItems: 'center',
  },
  navBtn: {
    display: 'flex', alignItems: 'center', gap: '0.35rem',
    padding: '0.7rem 1.1rem', border: '1px solid var(--color-border)',
    borderRadius: '10px', background: 'none', color: 'var(--color-text)',
    fontSize: '0.95rem', fontWeight: '600', whiteSpace: 'nowrap',
  },
  navBtnDisabled: { opacity: 0.35, pointerEvents: 'none' },
  prepBtn: {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    padding: '0.85rem 1.5rem', backgroundColor: '#4caf7d', color: '#fff',
    border: 'none', borderRadius: '12px', fontSize: '1.1rem', fontWeight: '800',
    boxShadow: '0 4px 14px rgba(76,175,125,0.35)', transition: 'transform 0.1s',
  },
  nextBigBtn: {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    padding: '0.85rem 1.5rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: '12px', fontSize: '1.1rem', fontWeight: '800',
  },

  /* dots */
  dots: {
    display: 'flex', gap: '0.4rem', marginTop: '1.25rem', flexWrap: 'wrap',
    justifyContent: 'center', maxWidth: '600px',
  },
  dot: {
    width: '10px', height: '10px', borderRadius: '50%',
    border: '2px solid var(--color-border)', background: 'var(--color-bg)',
    padding: 0, transition: 'all 0.2s',
  },
  dotActive: { borderColor: 'var(--color-primary)', backgroundColor: 'var(--color-primary)' },
  dotDone: { borderColor: '#4caf7d', backgroundColor: '#4caf7d' },

  /* fin */
  finCard: {
    backgroundColor: 'var(--color-surface)', borderRadius: '20px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.12)', padding: '2.5rem',
    maxWidth: '520px', width: '100%', display: 'flex', flexDirection: 'column',
    gap: '1.25rem', alignItems: 'center',
  },
  finIcon: { fontSize: '3.5rem', lineHeight: 1 },
  finTitle: { fontSize: '2rem', fontWeight: '900', color: 'var(--color-text)', margin: 0 },
  finSub: { color: 'var(--color-text-muted)', margin: 0 },
  statsRow: {
    display: 'flex', gap: '0', width: '100%',
    backgroundColor: 'var(--color-bg)', borderRadius: '12px', overflow: 'hidden',
  },
  statBox: {
    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
    padding: '1rem 0.5rem', gap: '0.25rem',
  },
  statNum: { fontSize: '1.9rem', fontWeight: '900' },
  statLabel: { fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  statDivider: { width: '1px', backgroundColor: 'var(--color-border)', margin: '0.75rem 0' },
  resumenTable: {
    width: '100%', display: 'flex', flexDirection: 'column',
    gap: '0.4rem', maxHeight: '260px', overflowY: 'auto',
  },
  resumenRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0.5rem 0.75rem', borderRadius: '8px', backgroundColor: 'var(--color-bg)',
  },
  resumenLeft: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  ordenSmall: {
    fontSize: '0.72rem', fontWeight: '800', backgroundColor: 'var(--color-primary)',
    color: '#fff', borderRadius: '4px', padding: '1px 5px',
  },
  resumenNombre: { fontSize: '0.9rem', fontWeight: '500', color: 'var(--color-text)' },
  resumenTotal: { fontSize: '0.9rem', fontWeight: '700', color: 'var(--color-primary)' },
  finActions: { display: 'flex', gap: '0.75rem', width: '100%' },
  backBtn: {
    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
    padding: '0.65rem 1rem', border: '1px solid var(--color-border)',
    borderRadius: '10px', background: 'none', color: 'var(--color-text)',
    fontSize: '0.9rem', fontWeight: '600',
  },
  refreshBtn: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.65rem 1.25rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: '10px', fontSize: '0.9rem', fontWeight: '600',
  },
}
