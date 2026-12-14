export type NodeLabelPreference = {
  longLabels: boolean
  setLongLabels: (long: boolean) => void
}

export function NodeLabelToggle({ longLabels, setLongLabels }: NodeLabelPreference) {
  return (
    <label className="node-label-toggle">
      <input type="checkbox" className="toggle toggle-sm" checked={longLabels} onChange={(e) => setLongLabels(e.target.checked)} />
      Long node labels
    </label>
  )
}
