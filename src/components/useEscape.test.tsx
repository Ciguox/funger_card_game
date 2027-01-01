import { fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useEscape } from "./useEscape";

const pressEscape = (init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key: "Escape", ...init });

describe("useEscape", () => {
  it("solo responde la última ventana abierta; al cerrarse, la anterior", () => {
    const base = vi.fn();
    const top = vi.fn();
    renderHook(() => useEscape(base));
    const { rerender } = renderHook(({ open }) => useEscape(top, open), { initialProps: { open: false } });
    pressEscape();
    expect([base.mock.calls.length, top.mock.calls.length]).toEqual([1, 0]);
    rerender({ open: true });
    pressEscape();
    expect([base.mock.calls.length, top.mock.calls.length]).toEqual([1, 1]);
    rerender({ open: false });
    pressEscape();
    expect([base.mock.calls.length, top.mock.calls.length]).toEqual([2, 1]);
  });

  it("ignora otras teclas y la repetición al mantener pulsado", () => {
    const onEscape = vi.fn();
    renderHook(() => useEscape(onEscape));
    fireEvent.keyDown(window, { key: "Enter" });
    pressEscape({ repeat: true });
    expect(onEscape).not.toHaveBeenCalled();
  });
});
