import type { ReactNode } from "react";
import { useEscape } from "../../components/useEscape";
import { t } from "../../i18n";

interface TitleModalProps {
  title: string;
  /** Acciones junto al título, como pasar de la colección al simulador. */
  actions?: ReactNode;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Modal sobre la pantalla de título: se cierra con la X o con Esc, sin desmontar el título. El fondo oscuro lo pone
 * TitleScreen y es común a todos los modales, para que al pasar de uno a otro no se vea el título entre ambos.
 */
export function TitleModal({ title, actions, wide = false, onClose, children }: TitleModalProps) {
  useEscape(onClose);

  return (
    <section className={`title-modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
      <button className="room-modal-close" aria-label={t.common.close} onClick={onClose}>×</button>
      <header className="title-modal-header">
        <h2>{title}</h2>
        {actions}
      </header>
      {children}
    </section>
  );
}
