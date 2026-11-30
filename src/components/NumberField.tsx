export function NumberField({ label, value, unit, disabled, onCommit }: {
  label: string; value: number; unit?: string; disabled?: boolean; onCommit: (value: number) => void;
}) {
  const displayed = String(Math.round(value * 100) / 100);
  return <label className="numeric-field">
    <span>{label}</span>
    <input key={displayed} aria-label={label} type="number" step="any" defaultValue={displayed} disabled={disabled}
      onBlur={(event) => {
        const next = event.currentTarget.valueAsNumber;
        event.currentTarget.value = displayed;
        if (Number.isFinite(next) && next !== Number(displayed)) onCommit(next);
      }} onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = displayed;
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }} />
    {unit && <small aria-hidden="true">{unit}</small>}
  </label>;
}
