import { useEffect, type ReactNode } from "react";
import { t } from "../../i18n";

interface TitleModalProps {
  title: string;
  eyebrow: string;
  /** Acciones junto al título, como pasar del bestiario al simulador. */
  actions?: ReactNode;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Modal sobre la pantalla de título: se cierra con la X o con Esc, sin desmontar el título. El fondo oscuro lo pone
 * TitleScreen y es común a todos los modales, para que al pasar de uno a otro no se vea el título entre ambos.
 */
export function TitleModal({ title, eyebrow, actions, wide = false, onClose, children }: TitleModalProps) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <section className={`title-modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
      <button className="room-modal-close" aria-label={t.common.close} onClick={onClose}>×</button>
      <header className="title-modal-header">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}
