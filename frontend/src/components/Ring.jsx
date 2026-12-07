/** A ring split into parts ({ value, color }) of a total, with a figure in its middle. The text next to it says the same in words */
export default function Ring({ parts, total, children }) {
  const shown = parts.filter(({ value }) => value > 0)
  const ends = shown.map((_, index) => shown.slice(0, index + 1).reduce((sum, { value }) => sum + value, 0) / (total || 1) * 360)
  const stops = shown.map(({ color }, index) => `${color} ${index ? ends[index - 1] : 0}deg ${ends[index]}deg`)
  const ground = `conic-gradient(${[...stops, `var(--wash) ${ends.at(-1) ?? 0}deg 360deg`].join(', ')})`
  return (
    <span className="ring" aria-hidden="true" style={{ '--ring': ground }}>
      <span className="ring-hole">{children}</span>
    </span>
  )
}
