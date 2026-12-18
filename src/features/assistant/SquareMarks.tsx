import './assistant.css'

/** Markierungen pro Feld im Hilfsmodus: Pin-Icon (gefesselt) und Ring für hängende Figuren. */
export function SquareMarks({ pin, hang }: { pin?: 'own' | 'opp'; hang?: 'own' | 'opp' }) {
  return (
    <>
      {hang && <div className={`as-hang as-hang-${hang}`} />}
      {pin && (
        <span className={`as-pin as-pin-${pin}`} aria-label="gefesselt">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14.6 2.6a1 1 0 0 1 1.4 0l5.4 5.4a1 1 0 0 1 0 1.4l-1.2 1.2a1 1 0 0 1-1.1.2l-1.5-.6-3.3 3.3.5 3.9a1 1 0 0 1-.3.8l-1 1a1 1 0 0 1-1.4 0l-3.2-3.2-4.6 4.6a1 1 0 0 1-1.4-1.4l4.6-4.6-3.2-3.2a1 1 0 0 1 0-1.4l1-1a1 1 0 0 1 .8-.3l3.9.5 3.3-3.3-.6-1.5a1 1 0 0 1 .2-1.1z" />
          </svg>
        </span>
      )}
    </>
  )
}
