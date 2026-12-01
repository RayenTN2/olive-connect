import { useState } from 'react'

// One window at a time, opened by any page. open: { kind, orchard?, orchardId? }
export function useWindows() {
  const [open, setOpen] = useState(null)
  const [notice, setNotice] = useState(null) // { text, link?, label? }
  return { open, notice, show: (kind, more = {}) => { setNotice(null); setOpen({ kind, ...more }) }, close: () => setOpen(null), setNotice }
}
