import type { CombatState } from "../game/model/types";

type Listener = () => void;

export class GameStore {
  private listeners = new Set<Listener>();

  constructor(private state: CombatState) {}

  getSnapshot = (): CombatState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  replace(nextState: CombatState): void {
    this.state = nextState;
    for (const listener of this.listeners) listener();
  }
}
