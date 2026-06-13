import { useEffect, useState } from 'react'
import { supabase } from '../config/supabaseClient'

function Tarjeta({ label, valor, color }) {
  return (
    <div style={{ ...styles.tarjeta, borderTop: `4px solid ${color}` }}>
      <span style={styles.tarjetaLabel}>{label}</span>
      <span style={{ ...styles.tarjetaValor, color }}>{valor}</span>
    </div>
  )
}

function Barras({ datos }) {
  const max = Math.max(...datos.map(d => Math.max(d.facturado, d.cobrado)), 1)
  return (
    <div style={styles.barrasContainer}>
      {datos.map((d, i) => (
        <div key={i} style={styles.barraGrupo}>
          <div style={styles.barrasPair}>
            <div
              style={{
                ...styles.barra,
                height: `${(d.facturado / max) * 120}px`,
                backgroundColor: 'var(--color-primary)',
              }}
              title={`Facturado: $${d.facturado.toLocaleString('es-AR')}`}
            />
            <div
              style={{
                ...styles.barra,
                height: `${(d.cobrado / max) * 120}px`,
                backgroundColor: '#4caf7d',
              }}
              title={`Cobrado: $${d.cobrado.toLocaleString('es-AR')}`}
            />
          </div>
          <span style={styles.barraLabel}>{d.dia}</span>
        </div>
      ))}
    </div>
  )
}

export default function DashboardResumen() {
  const [loading, setLoading] = useState(true)
  const [tarjetas, setTarjetas] = useState({ facturado: 0, cobrado: 0, deuda: 0, pedidos: 0 })
  const [grafico, setGrafico] = useState([])
  const [topClientes, setTopClientes] = useState([])
  const [ultimasEntregas, setUltimasEntregas] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    setLoading(true)
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]

    const hace7 = new Date(today)
    hace7.setDate(today.getDate() - 6)
    const hace7Str = hace7.toISOString().split('T')[0]

    const [{ data: entregas }, { data: pedidosHoy }] = await Promise.all([
      supabase
        .from('entregas')
        .select('monto_total, monto_pagado, cliente_nombre, fecha')
        .gte('fecha', hace7Str)
        .order('fecha', { ascending: false }),
      supabase
        .from('pedidos')
        .select('id')
        .eq('estado', 'entregado')
        .gte('fecha', todayStr),
    ])

    const lista = entregas ?? []

    const totalFacturado = lista.reduce((s, e) => s + Number(e.monto_total), 0)
    const totalCobrado = lista.reduce((s, e) => s + Number(e.monto_pagado), 0)

    setTarjetas({
      facturado: totalFacturado,
      cobrado: totalCobrado,
      deuda: totalFacturado - totalCobrado,
      pedidos: pedidosHoy?.length ?? 0,
    })

    // Gráfico últimos 7 días
    const dias = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today)
      d.setDate(today.getDate() - (6 - i))
      return d.toISOString().split('T')[0]
    })

    const graficoData = dias.map(dia => {
      const del_dia = lista.filter(e => e.fecha?.startsWith(dia))
      return {
        dia: new Date(dia + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric' }),
        facturado: del_dia.reduce((s, e) => s + Number(e.monto_total), 0),
        cobrado: del_dia.reduce((s, e) => s + Number(e.monto_pagado), 0),
      }
    })
    setGrafico(graficoData)

    // Top 5 clientes
    const porCliente = {}
    lista.forEach(e => {
      const n = e.cliente_nombre ?? 'Sin nombre'
      porCliente[n] = (porCliente[n] ?? 0) + Number(e.monto_total)
    })
    const top = Object.entries(porCliente)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
    setTopClientes(top)

    // Últimas 5 entregas
    setUltimasEntregas(lista.slice(0, 5))

    setLoading(false)
  }

  function fmt(n) {
    return `$${Number(n).toLocaleString('es-AR')}`
  }

  function fmtFecha(iso) {
    return new Date(iso).toLocaleString('es-AR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    })
  }

  if (loading) return <p style={{ color: 'var(--color-text-muted)' }}>Cargando resumen...</p>

  return (
    <div style={styles.container}>

      {/* Tarjetas */}
      <div style={styles.tarjetasGrid}>
        <Tarjeta label="Total facturado (7 días)" valor={fmt(tarjetas.facturado)} color="var(--color-primary)" />
        <Tarjeta label="Total cobrado (7 días)" valor={fmt(tarjetas.cobrado)} color="#4caf7d" />
        <Tarjeta label="Deuda pendiente" valor={fmt(tarjetas.deuda)} color="#d94f4f" />
        <Tarjeta label="Entregas de hoy" valor={tarjetas.pedidos} color="#5b8dee" />
      </div>

      {/* Gráfico y Top clientes */}
      <div style={styles.row}>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Facturado vs Cobrado — últimos 7 días</h3>
          <div style={styles.leyenda}>
            <span><span style={{ ...styles.dot, backgroundColor: 'var(--color-primary)' }} /> Facturado</span>
            <span><span style={{ ...styles.dot, backgroundColor: '#4caf7d' }} /> Cobrado</span>
          </div>
          {grafico.every(d => d.facturado === 0 && d.cobrado === 0) ? (
            <p style={styles.muted}>Sin datos en los últimos 7 días.</p>
          ) : (
            <Barras datos={grafico} />
          )}
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Top 5 clientes</h3>
          {topClientes.length === 0 ? (
            <p style={styles.muted}>Sin datos.</p>
          ) : (
            <div style={styles.topList}>
              {topClientes.map(([nombre, total], i) => (
                <div key={nombre} style={styles.topItem}>
                  <div style={styles.topLeft}>
                    <span style={styles.topRank}>{i + 1}</span>
                    <span style={styles.topNombre}>{nombre}</span>
                  </div>
                  <span style={styles.topTotal}>{fmt(total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Últimas entregas */}
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Últimas entregas registradas</h3>
        {ultimasEntregas.length === 0 ? (
          <p style={styles.muted}>No hay entregas registradas en los últimos 7 días.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {['Fecha', 'Cliente', 'Facturado', 'Cobrado'].map(c => (
                    <th key={c} style={styles.th}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ultimasEntregas.map((e, i) => (
                  <tr key={i} style={styles.tr}>
                    <td style={styles.td}>{fmtFecha(e.fecha)}</td>
                    <td style={styles.td}>{e.cliente_nombre}</td>
                    <td style={styles.td}>{fmt(e.monto_total)}</td>
                    <td style={styles.td}>{fmt(e.monto_pagado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  )
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', gap: '1.5rem' },
  tarjetasGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '1rem',
  },
  tarjeta: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
    padding: '1.25rem 1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem',
  },
  tarjetaLabel: {
    fontSize: '0.78rem',
    fontWeight: '600',
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  tarjetaValor: {
    fontSize: '1.8rem',
    fontWeight: '700',
  },
  row: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '1.5rem',
  },
  card: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
    padding: '1.25rem 1.5rem',
  },
  cardTitle: {
    fontSize: '0.95rem',
    fontWeight: '700',
    color: 'var(--color-text)',
    marginBottom: '1rem',
  },
  leyenda: {
    display: 'flex',
    gap: '1rem',
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    marginBottom: '0.75rem',
  },
  dot: {
    display: 'inline-block',
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    marginRight: '4px',
  },
  barrasContainer: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '6px',
    height: '140px',
    paddingBottom: '24px',
    position: 'relative',
  },
  barraGrupo: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barrasPair: {
    display: 'flex',
    gap: '2px',
    alignItems: 'flex-end',
    width: '100%',
    justifyContent: 'center',
  },
  barra: {
    width: '12px',
    borderRadius: '3px 3px 0 0',
    minHeight: '2px',
    transition: 'height 0.3s',
  },
  barraLabel: {
    fontSize: '0.65rem',
    color: 'var(--color-text-muted)',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  muted: { color: 'var(--color-text-muted)', fontSize: '0.9rem' },
  topList: { display: 'flex', flexDirection: 'column', gap: '0.6rem' },
  topItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.5rem 0.75rem',
    backgroundColor: 'var(--color-bg)',
    borderRadius: 'var(--radius)',
  },
  topLeft: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  topRank: {
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary)',
    color: '#fff',
    fontSize: '0.75rem',
    fontWeight: '700',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNombre: { fontSize: '0.9rem', color: 'var(--color-text)' },
  topTotal: { fontSize: '0.9rem', fontWeight: '700', color: 'var(--color-text)' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left',
    padding: '0.6rem 0.75rem',
    fontSize: '0.78rem',
    fontWeight: '700',
    color: 'var(--color-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    borderBottom: '2px solid var(--color-border)',
  },
  tr: { borderBottom: '1px solid var(--color-border)' },
  td: { padding: '0.65rem 0.75rem', fontSize: '0.9rem', color: 'var(--color-text)' },
}
