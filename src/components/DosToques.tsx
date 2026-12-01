import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Botón que pide un segundo toque para confirmar (en vez de un diálogo). */
export default function DosToques({ children, confirmar, onConfirm, className, disabled }: {
  children: ReactNode; confirmar: string; onConfirm: () => void | Promise<void>; className?: string; disabled?: boolean
}) {
  const [armado, setArmado] = useState(false)
  const t = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(t.current), [])
  return (
    <button type="button" className={className} disabled={disabled}
      onClick={async () => {
        if (!armado) { setArmado(true); t.current = window.setTimeout(() => setArmado(false), 3000); return }
        window.clearTimeout(t.current); setArmado(false); await onConfirm()
      }}>
      {armado ? confirmar : children}
    </button>
  )
}
