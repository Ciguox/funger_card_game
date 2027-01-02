/** Tramo morado sobre el final de una barra de vida: el máximo que ha quitado la gangrena. */
export function GangreneFill({ lost, total }: { lost: number; total: number }) {
  return <i className="gangrene-fill" style={{ width: `${total > 0 ? (lost / total) * 100 : 0}%` }} aria-hidden="true" />;
}
