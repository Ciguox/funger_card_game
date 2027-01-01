import { useEffect, useRef } from "react";

type EscapeHandler = { current: () => void };

/** Ventanas abiertas, de la más antigua a la más reciente. */
const handlers: EscapeHandler[] = [];

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape" && !event.repeat) handlers[handlers.length - 1]?.current();
}

/** Atiende Esc mientras `active`. Si hay varias ventanas abiertas, solo responde la última que se abrió. */
export function useEscape(onEscape: () => void, active = true): void {
  const handler = useRef(onEscape);
  handler.current = onEscape;
  useEffect(() => {
    if (!active) return;
    if (handlers.length === 0) window.addEventListener("keydown", handleKeyDown);
    handlers.push(handler);
    return () => {
      handlers.splice(handlers.indexOf(handler), 1);
      if (handlers.length === 0) window.removeEventListener("keydown", handleKeyDown);
    };
  }, [active]);
}
