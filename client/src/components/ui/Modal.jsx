import { useEffect } from 'react';

export default function Modal({ title, onClose, wide = false, children }) {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-back"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className={`modal ${wide ? 'wide' : ''}`}>
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>
  );
}
