'use client';

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import styles from './ComandasClient.module.css';

/** Janela acessível, isolada do layout principal de 50/50. */
export default function ComandasModal({ titulo, onClose, ocupado = false, amplo = false, children }) {
  const tituloId = useId();
  const modalRef = useRef(null);
  const fecharRef = useRef(null);

  useEffect(() => {
    const anterior = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    fecharRef.current?.focus();

    return () => {
      document.body.style.overflow = overflow;
      if (anterior && typeof anterior.focus === 'function') anterior.focus();
    };
  }, []);

  useEffect(() => {
    const aoTeclado = (event) => {
      // SweetAlert2 abre sobre este modal. Escape/Tab pertencem ao diálogo
      // superior enquanto sua confirmação estiver visível.
      if (document.querySelector('.swal2-container')) return;
      if (event.key === 'Escape') {
        if (!ocupado) onClose();
        return;
      }

      if (event.key !== 'Tab' || !modalRef.current) return;
      const elementos = [...modalRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
      )].filter((elemento) => elemento.getClientRects().length);
      if (!elementos.length) return;

      const primeiro = elementos[0];
      const ultimo = elementos[elementos.length - 1];
      if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primeiro.focus();
      }
    };

    document.addEventListener('keydown', aoTeclado);
    return () => document.removeEventListener('keydown', aoTeclado);
  }, [ocupado, onClose]);

  return (
    <div
      className={styles.fundoModal}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !ocupado) onClose();
      }}
    >
      <div
        ref={modalRef}
        className={amplo ? styles.modalAmplo : styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        tabIndex={-1}
      >
        <div className={styles.modalTopo}>
          <h2 id={tituloId}>{titulo}</h2>
          <button
            ref={fecharRef}
            type="button"
            className={styles.botaoIcone}
            onClick={onClose}
            disabled={ocupado}
            aria-label="Fechar janela"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>
        <div className={styles.modalCorpo}>{children}</div>
      </div>
    </div>
  );
}
