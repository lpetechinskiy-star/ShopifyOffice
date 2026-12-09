/** Horizontal single-series bars with direct value labels (no legend needed). */
export function CountBars({ items, empty = "Нет данных", testId }: { items: { key: string; label: string; value: number }[]; empty?: string; testId?: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (max === 0) return <p className="text-[12.5px] text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-2" data-testid={testId}>
      {items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,10rem)_1fr_2.5rem] items-center gap-3 text-[12.5px]" title={`${i.label}: ${i.value}`}>
          <span className="truncate text-muted-foreground">{i.label}</span>
          <span className="h-2 rounded-r-[4px] bg-muted/60">
            <span className="block h-full rounded-r-[4px] bg-brand" style={{ width: `${(i.value / max) * 100}%`, minWidth: i.value ? 4 : 0 }} />
          </span>
          <span className="text-right font-mono tabular-nums">{i.value}</span>
        </li>
      ))}
    </ul>
  );
}
