/** I grafici disegnati dal codice R, come immagini `data:`. */
export function Plots({ plots }: { plots: string[] }) {
  if (plots.length === 0) return null;
  return (
    <div class="plots">
      {plots.map((src, i) => <img key={i} src={src} alt={`Grafico ${i + 1} di ${plots.length}`} />)}
    </div>
  );
}
