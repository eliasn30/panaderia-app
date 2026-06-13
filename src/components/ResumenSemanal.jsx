import { useEffect, useRef, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import { Download, Printer } from 'lucide-react'

function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

function toLocalISO(date) {
  return date.toLocaleDateString('en-CA')
}

function fmtAR(date) {
  return new Date(date + 'T12:00:00').toLocaleDateString('es-AR', {
    weekday: 'short', day: '2-digit', month: '2-digit',
  })
}

function fmt(n) {
  return `$${Number(n).toLocaleString('es-AR')}`
}

export default function ResumenSemanal() {
  const printRef = useRef(null)

  const [fechaInicio, setFechaInicio] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 6)
    return toLocalISO(d)
  })
  const [fechaFin, setFechaFin] = useState(() => toLocalISO(new Date()))

  const [entregas, setEntregas] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (fechaInicio && fechaFin && fechaInicio <= fechaFin) fetchData()
  }, [fechaInicio, fechaFin])

  async function fetchData() {
    setLoading(true)
    const { data } = await supabase
      .from('entregas')
      .select('*')
      .gte('fecha', fechaInicio)
      .lte('fecha', fechaFin + 'T23:59:59')
      .order('fecha', { ascending: true })
    setEntregas(data ?? [])
    setLoading(false)
  }

  // Generar lista de días del rango
  const dias = []
  let cur = new Date(fechaInicio + 'T12:00:00')
  const fin = new Date(fechaFin + 'T12:00:00')
  while (cur <= fin) {
    dias.push(toLocalISO(cur))
    cur = addDays(cur, 1)
  }

  // Agrupar por día
  const porDia = dias.map(dia => {
    const del_dia = entregas.filter(e => e.fecha?.startsWith(dia))
    const facturado = del_dia.reduce((s, e) => s + Number(e.monto_total), 0)
    const cobrado = del_dia.reduce((s, e) => s + Number(e.monto_pagado), 0)
    return { dia, cantidad: del_dia.length, facturado, cobrado, deuda: facturado - cobrado }
  })

  const totalFacturado = porDia.reduce((s, d) => s + d.facturado, 0)
  const totalCobrado   = porDia.reduce((s, d) => s + d.cobrado, 0)
  const totalDeuda     = totalFacturado - totalCobrado
  const totalEntregas  = porDia.reduce((s, d) => s + d.cantidad, 0)

  // Top 5 clientes
  const porCliente = {}
  entregas.forEach(e => {
    const n = e.cliente_nombre ?? 'Sin nombre'
    porCliente[n] = (porCliente[n] ?? 0) + Number(e.monto_total)
  })
  const topClientes = Object.entries(porCliente).sort((a, b) => b[1] - a[1]).slice(0, 5)

  // Gráfico de barras
  const maxBar = Math.max(...porDia.map(d => Math.max(d.facturado, d.cobrado)), 1)

  // Descargar CSV
  function descargarCSV() {
    const filas = [
      ['Resumen Semanal', `${fechaInicio} al ${fechaFin}`],
      [],
      ['RESUMEN GENERAL'],
      ['Total facturado', totalFacturado],
      ['Total cobrado', totalCobrado],
      ['Deuda generada', totalDeuda],
      ['Cantidad de entregas', totalEntregas],
      [],
      ['DETALLE POR DÍA'],
      ['Fecha', 'Entregas', 'Facturado', 'Cobrado', 'Deuda'],
      ...porDia.map(d => [fmtAR(d.dia), d.cantidad, d.facturado, d.cobrado, d.deuda]),
      [],
      ['TOP 5 CLIENTES'],
      ['Cliente', 'Monto total'],
      ...topClientes.map(([nombre, total]) => [nombre, total]),
      [],
      ['DETALLE DE ENTREGAS'],
      ['Fecha', 'Cliente', 'Productos', 'Total', 'Pagado', 'Deuda'],
      ...entregas.map(e => [
        e.fecha?.slice(0, 10),
        e.cliente_nombre,
        e.productos?.map(p => `${p.nombre} x${p.cantidad}`).join(' | ') ?? '',
        e.monto_total,
        e.monto_pagado,
        Number(e.monto_total) - Number(e.monto_pagado),
      ]),
    ]

    const csv = filas.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `resumen-${fechaInicio}-${fechaFin}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function imprimir() {
    window.print()
  }

  return (
    <div ref={printRef}>
      {/* Controles */}
      <div style={styles.topBar}>
        <h2 style={styles.title}>Resumen Semanal</h2>
        <div style={styles.controls}>
          <div style={styles.rangoGroup}>
            <label style={styles.rangoLabel}>Desde</label>
            <input type="date" style={styles.dateInput} value={fechaInicio}
              onChange={e => setFechaInicio(e.target.value)} />
            <label style={styles.rangoLabel}>Hasta</label>
            <input type="date" style={styles.dateInput} value={fechaFin}
              onChange={e => setFechaFin(e.target.value)} />
          </div>
          <button style={styles.btnSecondary} onClick={imprimir}>
            <Printer size={15} /> Imprimir
          </button>
          <button style={styles.btnPrimary} onClick={descargarCSV}>
            <Download size={15} /> Descargar Excel
          </button>
        </div>
      </div>

      {loading ? (
        <p style={styles.muted}>Cargando...</p>
      ) : (
        <>
          {/* Tarjetas */}
          <div style={styles.tarjetasGrid}>
            {[
              { label: 'Total facturado', valor: fmt(totalFacturado), color: 'var(--color-primary)' },
              { label: 'Total cobrado', valor: fmt(totalCobrado), color: '#4caf7d' },
              { label: 'Deuda generada', valor: fmt(totalDeuda), color: totalDeuda > 0 ? 'var(--color-danger)' : '#4caf7d' },
              { label: 'Entregas', valor: totalEntregas, color: '#5b8dee' },
            ].map(t => (
              <div key={t.label} style={{ ...styles.tarjeta, borderTop: `4px solid ${t.color}` }}>
                <span style={styles.tarjetaLabel}>{t.label}</span>
                <span style={{ ...styles.tarjetaValor, color: t.color }}>{t.valor}</span>
              </div>
            ))}
          </div>

          {/* Gráfico + Top clientes */}
          <div style={styles.row}>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Facturado vs Cobrado por día</h3>
              <div style={styles.leyenda}>
                <span><span style={{ ...styles.dot, backgroundColor: 'var(--color-primary)' }} /> Facturado</span>
                <span><span style={{ ...styles.dot, backgroundColor: '#4caf7d' }} /> Cobrado</span>
              </div>
              {totalFacturado === 0 ? (
                <p style={styles.muted}>Sin datos en este período.</p>
              ) : (
                <div style={styles.barrasContainer}>
                  {porDia.map(d => (
                    <div key={d.dia} style={styles.barraGrupo}>
                      <div style={styles.barrasPair}>
                        <div style={{ ...styles.barra, height: `${(d.facturado / maxBar) * 120}px`, backgroundColor: 'var(--color-primary)' }}
                          title={`Facturado: ${fmt(d.facturado)}`} />
                        <div style={{ ...styles.barra, height: `${(d.cobrado / maxBar) * 120}px`, backgroundColor: '#4caf7d' }}
                          title={`Cobrado: ${fmt(d.cobrado)}`} />
                      </div>
                      <span style={styles.barraLabel}>{fmtAR(d.dia).split(' ').slice(0, 2).join(' ')}</span>
                    </div>
                  ))}
                </div>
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

          {/* Tabla por día */}
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Detalle por día</h3>
            {totalEntregas === 0 ? (
              <p style={styles.muted}>No hay entregas en este período.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      {['Fecha', 'Entregas', 'Facturado', 'Cobrado', 'Deuda'].map(c => (
                        <th key={c} style={styles.th}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {porDia.map(d => (
                      <tr key={d.dia} style={{ ...styles.tr, opacity: d.cantidad === 0 ? 0.4 : 1 }}>
                        <td style={styles.td}>{fmtAR(d.dia)}</td>
                        <td style={styles.td}>{d.cantidad}</td>
                        <td style={styles.td}>{fmt(d.facturado)}</td>
                        <td style={styles.td}>{fmt(d.cobrado)}</td>
                        <td style={{ ...styles.td, color: d.deuda > 0 ? 'var(--color-danger)' : '#4caf7d', fontWeight: '600' }}>
                          {fmt(d.deuda)}
                        </td>
                      </tr>
                    ))}
                    {/* Fila totales */}
                    <tr style={{ ...styles.tr, borderTop: '2px solid var(--color-border)', fontWeight: '700' }}>
                      <td style={{ ...styles.td, fontWeight: '700' }}>TOTAL</td>
                      <td style={{ ...styles.td, fontWeight: '700' }}>{totalEntregas}</td>
                      <td style={{ ...styles.td, fontWeight: '700', color: 'var(--color-primary)' }}>{fmt(totalFacturado)}</td>
                      <td style={{ ...styles.td, fontWeight: '700', color: '#4caf7d' }}>{fmt(totalCobrado)}</td>
                      <td style={{ ...styles.td, fontWeight: '700', color: totalDeuda > 0 ? 'var(--color-danger)' : '#4caf7d' }}>{fmt(totalDeuda)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

const styles = {
  topBar: {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between',
    alignItems: 'center', gap: '1rem', marginBottom: '1.5rem',
  },
  title: { fontSize: '1.4rem', color: 'var(--color-text)' },
  controls: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  rangoGroup: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  rangoLabel: { fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: '600' },
  dateInput: {
    padding: '0.45rem 0.7rem', border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)', fontSize: '0.85rem',
    backgroundColor: 'var(--color-bg)', color: 'var(--color-text)', outline: 'none',
  },
  btnPrimary: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.5rem 1rem', backgroundColor: 'var(--color-primary)',
    color: '#fff', border: 'none', borderRadius: 'var(--radius)',
    fontSize: '0.85rem', fontWeight: '600',
  },
  btnSecondary: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.5rem 1rem', backgroundColor: 'transparent',
    color: 'var(--color-text)', border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)', fontSize: '0.85rem', fontWeight: '600',
  },
  muted: { color: 'var(--color-text-muted)', fontSize: '0.9rem' },
  tarjetasGrid: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
    gap: '1rem', marginBottom: '1.5rem',
  },
  tarjeta: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)', padding: '1.1rem 1.25rem',
    display: 'flex', flexDirection: 'column', gap: '0.3rem',
  },
  tarjetaLabel: {
    fontSize: '0.72rem', fontWeight: '700', color: 'var(--color-text-muted)',
    textTransform: 'uppercase', letterSpacing: '0.05em',
  },
  tarjetaValor: { fontSize: '1.6rem', fontWeight: '700' },
  row: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '1.5rem', marginBottom: '1.5rem',
  },
  card: {
    backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)', padding: '1.25rem 1.5rem', marginBottom: '1.5rem',
  },
  cardTitle: { fontSize: '0.95rem', fontWeight: '700', color: 'var(--color-text)', marginBottom: '1rem' },
  leyenda: { display: 'flex', gap: '1rem', fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '0.75rem' },
  dot: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', marginRight: '4px' },
  barrasContainer: {
    display: 'flex', alignItems: 'flex-end', gap: '4px',
    height: '140px', paddingBottom: '24px',
  },
  barraGrupo: {
    flex: 1, display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end',
  },
  barrasPair: { display: 'flex', gap: '2px', alignItems: 'flex-end', width: '100%', justifyContent: 'center' },
  barra: { width: '10px', borderRadius: '3px 3px 0 0', minHeight: '2px', transition: 'height 0.3s' },
  barraLabel: { fontSize: '0.6rem', color: 'var(--color-text-muted)', textAlign: 'center', whiteSpace: 'nowrap' },
  topList: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  topItem: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '0.45rem 0.75rem', backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius)',
  },
  topLeft: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  topRank: {
    width: '20px', height: '20px', borderRadius: '50%',
    backgroundColor: 'var(--color-primary)', color: '#fff',
    fontSize: '0.7rem', fontWeight: '700',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  topNombre: { fontSize: '0.88rem', color: 'var(--color-text)' },
  topTotal: { fontSize: '0.88rem', fontWeight: '700', color: 'var(--color-text)' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left', padding: '0.6rem 0.75rem',
    fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-text-muted)',
    textTransform: 'uppercase', letterSpacing: '0.05em',
    borderBottom: '2px solid var(--color-border)',
  },
  tr: { borderBottom: '1px solid var(--color-border)' },
  td: { padding: '0.65rem 0.75rem', fontSize: '0.9rem', color: 'var(--color-text)' },
}
