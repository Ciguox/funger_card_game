import { useState } from "react";
import { t } from "../../i18n";
import { resetProgress } from "../../persistence/store";

/** Borra todo el progreso guardado, con confirmación. Solo en los ajustes del título. */
export function ResetProgress() {
  const [step, setStep] = useState<"idle" | "confirming" | "done">("idle");
  return (
    <div className="title-settings-field title-settings-reset">
      <span>{t.settings.progress}</span>
      {step === "confirming" ? (
        <div className="abandon-confirm">
          <button className="title-settings-button danger" onClick={() => { resetProgress(); setStep("done"); }}>{t.settings.confirmReset}</button>
          <button className="title-settings-button" onClick={() => setStep("idle")}>{t.settings.cancelReset}</button>
        </div>
      ) : <button className="title-settings-button danger" disabled={step === "done"} onClick={() => setStep("confirming")}>{t.settings.reset}</button>}
      <small role="status">{step === "done" ? t.settings.resetDone : t.settings.resetHint}</small>
    </div>
  );
}
