import { useEffect, useRef, useState } from 'react'

const still = () => typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A number that counts up to its value once, then follows it. format(n) writes it; the final text is what screen readers get */
export default function CountUp({ value, format = String, duration = 900 }) {
  const [shown, setShown] = useState(() => (still() ? value : 0))
  const from = useRef(0)

  useEffect(() => {
    if (still()) { from.current = value; return undefined }
    const start = performance.now()
    const begin = from.current
    let frame
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      setShown(begin + (value - begin) * eased)
      if (t < 1) frame = requestAnimationFrame(tick)
      else from.current = value
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])

  return (
    <>
      <span aria-hidden="true">{format(Math.round(shown))}</span>
      <span className="visually-hidden">{format(value)}</span>
    </>
  )
}
