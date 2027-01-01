import type { ReactNode } from "react";
import { t } from "../../i18n";
import { updateSettings, useSettings, type AnimationSpeed } from "../../persistence/settings";
import { TitleModal } from "../title/TitleModal";

const SPEEDS: AnimationSpeed[] = ["normal", "fast", "off"];

interface SettingsModalProps {
  onClose: () => void;
  /** Apartado propio de cada pantalla: la semilla en el título y el abandono durante la partida. */
  children?: ReactNode;
  /** Apartado final, tras los ajustes comunes. */
  footer?: ReactNode;
}

export function SettingsModal({ onClose, children, footer }: SettingsModalProps) {
  const settings = useSettings();
  return (
    <TitleModal title={t.settings.title} onClose={onClose}>
      <fieldset>
        <legend>{t.settings.animationSpeed}</legend>
        <div className="title-settings-options">
          {SPEEDS.map((speed) => (
            <label key={speed} className={settings.animationSpeed === speed ? "selected" : ""}>
              <input type="radio" name="animation-speed" checked={settings.animationSpeed === speed} onChange={() => updateSettings({ animationSpeed: speed })} />
              {t.settings.speeds[speed]}
            </label>
          ))}
        </div>
      </fieldset>
      {children}
      <div className="title-settings-toggle">
        <span id="dev-mode-label"><strong>{t.settings.devMode}</strong><small>{t.settings.devModeHint}</small></span>
        <button
          className="toggle-switch"
          role="switch"
          aria-checked={settings.devMode}
          aria-labelledby="dev-mode-label"
          onClick={() => updateSettings({ devMode: !settings.devMode })}
        >
          <span aria-hidden="true" />
        </button>
      </div>
      {footer}
    </TitleModal>
  );
}
