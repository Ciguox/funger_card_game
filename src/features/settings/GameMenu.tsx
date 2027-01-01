import { useState } from "react";
import { useEscape } from "../../components/useEscape";
import { t } from "../../i18n";
import { SettingsModal } from "./SettingsModal";

interface GameMenuProps {
  /** Sin él (la partida ya terminó) no se ofrece abandonar. */
  onAbandon?: () => void;
  /** Vuelve al título con la partida guardada. Sin él (partida terminada o que no se guarda) no se ofrece. */
  onSaveAndExit?: () => void;
  inCombat: boolean;
}

/** Ajustes durante la partida: se abren con Esc o con su botón, el único modo en pantallas táctiles. */
export function GameMenu({ onAbandon, onSaveAndExit, inCombat }: GameMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useEscape(openMenu);

  function openMenu() {
    setConfirming(false);
    setOpen(true);
  }

  const close = () => setOpen(false);
  return (
    <>
      <button className="game-menu-button" aria-label={t.settings.open} title={t.settings.openHint} aria-haspopup="dialog" onClick={openMenu}>⚙</button>
      {open && (
        <div className="room-modal-backdrop game-menu-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <SettingsModal onClose={close}>
            {onAbandon && (
              <div className="title-settings-field">
                <span>{t.settings.run}</span>
                {confirming ? (
                  <div className="abandon-confirm">
                    <button className="title-settings-button danger" onClick={() => { close(); onAbandon(); }}>{t.settings.confirmAbandon}</button>
                    <button className="title-settings-button" onClick={() => setConfirming(false)}>{t.settings.keepPlaying}</button>
                  </div>
                ) : (
                  <div className="abandon-confirm">
                    {onSaveAndExit && <button className="title-settings-button" onClick={onSaveAndExit}>{t.settings.saveAndExit}</button>}
                    <button className="title-settings-button danger" onClick={() => setConfirming(true)}>{t.settings.abandon}</button>
                  </div>
                )}
                {inCombat && onSaveAndExit && !confirming && <small>{t.settings.combatRestarts}</small>}
                <small>{t.settings.abandonHint}</small>
              </div>
            )}
          </SettingsModal>
        </div>
      )}
    </>
  );
}
