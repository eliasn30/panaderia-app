import { useEffect, useRef, useState } from 'react'
import { supabase } from '../config/supabaseClient'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { Download, Printer, FileText } from 'lucide-react'

function pad(n) {
  return String(n).padStart(3, '0')
}

export default function Facturas() {
  const facturaRef = useRef(null)

  const [clientes, setClientes] = useState([])
  const [clienteId, setClienteId] = useState('')
  const [clienteSel, setClienteSel] = useState(null)
  const [entregas, setEntregas] = useState([])
  const [loadingEntregas, setLoadingEntregas] = useState(false)
  const [nroDoc, setNroDoc] = useState(1)
  const [generando, setGenerando] = useState(false)

  const [panaderia, setPanaderia] = useState({
    nombre: 'Mi Panadería',
    telefono: '',
    direccion: '',
  })

  useEffect(() => {
    supabase.from('clientes').select('id, nombre, telefono, direccion').order('nombre')
      .then(({ data }) => { if (data) setClientes(data) })

    supabase.from('entregas').select('id', { count: 'exact', head: true })
      .then(({ count }) => setNroDoc((count ?? 0) + 1))
  }, [])

  async function handleClienteChange(id) {
    setClienteId(id)
    const found = clientes.find(c => c.id === id) ?? null
    setClienteSel(found)
    setEntregas([])
    if (!id) return

    setLoadingEntregas(true)
    const { data } = await supabase
      .from('entregas')
      .select('*')
      .eq('cliente_id', id)
      .order('fecha', { ascending: true })
    if (data) setEntregas(data)
    setLoadingEntregas(false)
  }

  const totalFacturado = entregas.reduce((s, e) => s + Number(e.monto_total), 0)
  const totalCobrado   = entregas.reduce((s, e) => s + Number(e.monto_pagado), 0)
  const totalDeuda     = totalFacturado - totalCobrado

  function fmt(n) {
    return `$${Number(n).toLocaleString('es-AR')}`
  }

  function fmtFecha(iso) {
    return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  function resumen(prods) {
    return prods?.map(p => `${p.nombre} x${p.cantidad}`).join(', ') ?? '—'
  }

  async function generarPDF(descargar = true) {
    if (!facturaRef.current) return
    setGenerando(true)
    await new Promise(r => setTimeout(r, 120))
    const canvas = await html2canvas(facturaRef.current, { scale: 2, useCORS: true })
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const pdfW = pdf.internal.pageSize.getWidth()
    const pdfH = (canvas.height * pdfW) / canvas.width
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH)
    const nombre = `EC-${pad(nroDoc)}-${clienteSel?.nombre?.replace(/\s+/g, '_') ?? 'cliente'}.pdf`
    if (descargar) {
      pdf.save(nombre)
    } else {
      const blob = pdf.output('blob')
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank')?.print()
    }
    setGenerando(false)
  }

  const fechaEmision = new Date().toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })

  const hayEntregas = entregas.length > 0

  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>Estado de Cuenta</h2>
      </div>

      {/* Configuración */}
      <div style={styles.config}>
        <div>
          <h3 style={styles.configTitle}>Datos de tu panadería</h3>
          <div style={styles.configGrid}>
            <div>
              <label style={styles.label}>Nombre</label>
              <input style={styles.input} value={panaderia.nombre}
                onChange={e => setPanaderia(p => ({ ...p, nombre: e.target.value }))} />
            </div>
            <div>
              <label style={styles.label}>Teléfono</label>
              <input style={styles.input} value={panaderia.telefono} placeholder="+54 9 11 1234-5678"
                onChange={e => setPanaderia(p => ({ ...p, telefono: e.target.value }))} />
            </div>
            <div>
              <label style={styles.label}>Dirección</label>
              <input style={styles.input} value={panaderia.direccion} placeholder="Av. Corrientes 1234"
                onChange={e => setPanaderia(p => ({ ...p, direccion: e.target.value }))} />
            </div>
          </div>
        </div>

        <div style={{ marginTop: '1rem' }}>
          <h3 style={styles.configTitle}>Cliente</h3>
          <select style={styles.input} value={clienteId} onChange={e => handleClienteChange(e.target.value)}>
            <option value="">Seleccioná un cliente...</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
      </div>

      {/* Resumen y acciones */}
      {clienteId && (
        <div style={styles.resumenBox}>
          {loadingEntregas ? (
            <p style={styles.muted}>Cargando entregas...</p>
          ) : entregas.length === 0 ? (
            <p style={styles.muted}>Este cliente no tiene entregas registradas.</p>
          ) : (
            <>
              <div style={styles.tarjetasRow}>
                <div style={styles.tarjeta}>
                  <span style={styles.tarjetaLabel}>Total facturado</span>
                  <span style={{ ...styles.tarjetaValor, color: 'var(--color-primary)' }}>{fmt(totalFacturado)}</span>
                </div>
                <div style={styles.tarjeta}>
                  <span style={styles.tarjetaLabel}>Total cobrado</span>
                  <span style={{ ...styles.tarjetaValor, color: '#4caf7d' }}>{fmt(totalCobrado)}</span>
                </div>
                <div style={styles.tarjeta}>
                  <span style={styles.tarjetaLabel}>Deuda total</span>
                  <span style={{ ...styles.tarjetaValor, color: totalDeuda > 0 ? 'var(--color-danger)' : '#4caf7d' }}>
                    {fmt(totalDeuda)}
                  </span>
                </div>
              </div>

              <div style={styles.acciones}>
                <button style={styles.btnPrimary} onClick={() => generarPDF(true)} disabled={generando}>
                  <Download size={16} /> {generando ? 'Generando...' : 'Descargar PDF'}
                </button>
                <button style={styles.btnSecondary} onClick={() => generarPDF(false)} disabled={generando}>
                  <Printer size={16} /> Imprimir
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Documento renderizable */}
      {hayEntregas && (
        <div style={styles.previewWrapper}>
          <div style={styles.previewLabel}><FileText size={14} /> Vista previa</div>

          <div ref={facturaRef} style={styles.doc}>

            {/* Encabezado */}
            <div style={styles.docHeader}>
              <div>
                <h1 style={styles.docTitlePanaderia}>{panaderia.nombre}</h1>
                {panaderia.telefono && <p style={styles.docSubtext}>Tel: {panaderia.telefono}</p>}
                {panaderia.direccion && <p style={styles.docSubtext}>{panaderia.direccion}</p>}
              </div>
              <div style={styles.docNumBox}>
                <div style={styles.docTipoLabel}>ESTADO DE CUENTA</div>
                <div style={styles.docNum}>EC-{pad(nroDoc)}</div>
                <div style={styles.docFecha}>Emitido: {fechaEmision}</div>
              </div>
            </div>

            <hr style={styles.hr} />

            {/* Datos cliente */}
            <div style={styles.clienteBox}>
              <p style={styles.clienteLabel}>CLIENTE</p>
              <p style={styles.clienteNombre}>{clienteSel?.nombre}</p>
              {clienteSel?.telefono && <p style={styles.clienteDetalle}>Tel: {clienteSel.telefono}</p>}
              {clienteSel?.direccion && <p style={styles.clienteDetalle}>{clienteSel.direccion}</p>}
            </div>

            {/* Tabla única de entregas */}
            <table style={styles.tabla}>
              <thead>
                <tr style={styles.tablaHead}>
                  <th style={styles.tablaTh}>Fecha</th>
                  <th style={styles.tablaTh}>Productos</th>
                  <th style={{ ...styles.tablaTh, textAlign: 'right' }}>Total</th>
                  <th style={{ ...styles.tablaTh, textAlign: 'right' }}>Pagado</th>
                  <th style={{ ...styles.tablaTh, textAlign: 'right' }}>Deuda</th>
                </tr>
              </thead>
              <tbody>
                {entregas.map((e, i) => {
                  const deuda = Number(e.monto_total) - Number(e.monto_pagado)
                  return (
                    <tr key={e.id} style={{ ...styles.tablaTr, backgroundColor: i % 2 === 0 ? '#fff' : '#fdf9f4' }}>
                      <td style={styles.tablaTd}>{fmtFecha(e.fecha)}</td>
                      <td style={{ ...styles.tablaTd, maxWidth: '200px' }}>{resumen(e.productos)}</td>
                      <td style={{ ...styles.tablaTd, textAlign: 'right' }}>{fmt(e.monto_total)}</td>
                      <td style={{ ...styles.tablaTd, textAlign: 'right' }}>{fmt(e.monto_pagado)}</td>
                      <td style={{ ...styles.tablaTd, textAlign: 'right', color: deuda > 0 ? '#c0392b' : '#27ae60', fontWeight: '600' }}>
                        {fmt(deuda)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Totales */}
            <div style={styles.totalesBox}>
              <table style={styles.totalesTabla}>
                <tbody>
                  <tr>
                    <td style={styles.totalLabel}>Total facturado</td>
                    <td style={styles.totalVal}>{fmt(totalFacturado)}</td>
                  </tr>
                  <tr>
                    <td style={styles.totalLabel}>Total cobrado</td>
                    <td style={styles.totalVal}>{fmt(totalCobrado)}</td>
                  </tr>
                  <tr style={styles.totalDeudaRow}>
                    <td style={styles.totalDeudaLabel}>DEUDA TOTAL</td>
                    <td style={{ ...styles.totalDeudaVal, color: totalDeuda > 0 ? '#c0392b' : '#27ae60' }}>
                      {fmt(totalDeuda)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={styles.pie}>
              <p>Documento generado el {fechaEmision} · {panaderia.nombre}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' },
  title: { fontSize: '1.4rem', color: 'var(--color-text)' },
  config: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)',
    boxShadow: 'var(--shadow)',
    padding: '1.25rem 1.5rem',
    marginBottom: '1.25rem',
  },
  configTitle: {
    fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-text-muted)',
    textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem',
  },
  configGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' },
  label: { display: 'block', fontSize: '0.78rem', fontWeight: '600', color: 'var(--color-text-muted)', marginBottom: '0.25rem' },
  input: {
    padding: '0.55rem 0.8rem', border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius)', fontSize: '0.9rem',
    backgroundColor: 'var(--color-bg)', color: 'var(--color-text)', outline: 'none', width: '100%',
  },
  resumenBox: {
    backgroundColor: 'var(--color-surface)',
    borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)',
    padding: '1.25rem 1.5rem', marginBottom: '1.5rem',
    display: 'flex', flexDirection: 'column', gap: '1rem',
  },
  muted: { color: 'var(--color-text-muted)', fontSize: '0.9rem' },
  tarjetasRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' },
  tarjeta: {
    backgroundColor: 'var(--color-bg)', borderRadius: 'var(--radius)',
    padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem',
  },
  tarjetaLabel: { fontSize: '0.72rem', fontWeight: '700', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  tarjetaValor: { fontSize: '1.4rem', fontWeight: '700' },
  acciones: { display: 'flex', gap: '0.75rem', flexWrap: 'wrap' },
  btnPrimary: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.6rem 1.2rem', backgroundColor: 'var(--color-primary)', color: '#fff',
    border: 'none', borderRadius: 'var(--radius)', fontSize: '0.9rem', fontWeight: '600',
  },
  btnSecondary: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.6rem 1.2rem', backgroundColor: 'transparent', color: 'var(--color-text)',
    border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', fontSize: '0.9rem', fontWeight: '600',
  },
  previewWrapper: { border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', overflow: 'hidden' },
  previewLabel: {
    display: 'flex', alignItems: 'center', gap: '0.4rem',
    padding: '0.5rem 1rem', backgroundColor: 'var(--color-bg)',
    borderBottom: '1px solid var(--color-border)',
    fontSize: '0.78rem', color: 'var(--color-text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em',
  },

  /* Documento */
  doc: {
    backgroundColor: '#fff', color: '#111',
    padding: '40px 48px', fontFamily: 'Arial, sans-serif', fontSize: '13px', lineHeight: '1.5',
  },
  docHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' },
  docTitlePanaderia: { fontSize: '22px', fontWeight: '700', color: '#111', margin: '0 0 4px' },
  docSubtext: { margin: '2px 0', color: '#555', fontSize: '12px' },
  docNumBox: { textAlign: 'right' },
  docTipoLabel: { fontSize: '18px', fontWeight: '700', color: '#c8a96e', letterSpacing: '1px' },
  docNum: { fontSize: '14px', fontWeight: '700', color: '#111' },
  docFecha: { fontSize: '11px', color: '#777', marginTop: '4px' },
  hr: { border: 'none', borderTop: '2px solid #e0c99a', margin: '16px 0' },
  clienteBox: { marginBottom: '24px' },
  clienteLabel: { fontSize: '10px', fontWeight: '700', color: '#999', letterSpacing: '1px', margin: '0 0 4px' },
  clienteNombre: { fontSize: '15px', fontWeight: '700', color: '#111', margin: '0 0 2px' },
  clienteDetalle: { fontSize: '12px', color: '#555', margin: '1px 0' },
  tabla: { width: '100%', borderCollapse: 'collapse', marginBottom: '24px' },
  tablaHead: { backgroundColor: '#c8a96e' },
  tablaHeadAlt: { backgroundColor: '#7a6652' },
  seccionTitulo: {
    fontSize: '11px', fontWeight: '700', color: '#7a6652',
    letterSpacing: '1px', textTransform: 'uppercase',
    borderBottom: '2px solid #e0c99a', paddingBottom: '4px',
    marginBottom: '0', marginTop: '8px',
  },
  tablaTh: { padding: '8px 10px', textAlign: 'left', fontSize: '11px', fontWeight: '700', color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' },
  tablaTr: { borderBottom: '1px solid #eee' },
  tablaTd: { padding: '7px 10px', fontSize: '12px', color: '#222', verticalAlign: 'top' },
  totalesBox: { display: 'flex', justifyContent: 'flex-end', marginBottom: '32px' },
  totalesTabla: { borderCollapse: 'collapse', minWidth: '260px' },
  totalLabel: { padding: '5px 16px 5px 0', fontSize: '12px', color: '#555', textAlign: 'left' },
  totalVal: { padding: '5px 0', fontSize: '13px', fontWeight: '600', color: '#111', textAlign: 'right' },
  totalDeudaRow: { borderTop: '2px solid #c8a96e', marginTop: '4px' },
  totalDeudaLabel: { padding: '8px 16px 8px 0', fontSize: '13px', fontWeight: '700', color: '#111', textAlign: 'left' },
  totalDeudaVal: { padding: '8px 0', fontSize: '18px', fontWeight: '700', textAlign: 'right' },
  pie: { textAlign: 'center', color: '#aaa', fontSize: '11px', borderTop: '1px solid #eee', paddingTop: '16px' },
}
