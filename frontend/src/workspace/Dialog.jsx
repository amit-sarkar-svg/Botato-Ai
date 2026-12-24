import { useEffect, useRef } from 'react'
import { FiX } from 'react-icons/fi'

export default function Dialog({ title, close, children, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <header>
          <h2>{title}</h2>
          <button className="icon" title="Close dialog" onClick={close}>
            <FiX />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
