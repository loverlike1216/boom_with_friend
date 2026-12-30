// A ticket is indivisible. Retain the earliest combination for each attainable size.
export type Ticket<T> = { members: T[]; level: number; target: number }
export function assemble<T>(input: Ticket<T>[], target: number) {
  const bySize = new Map<number, Ticket<T>[]>([[0, []]])
  for (const t of input) {
    if (t.target && t.target !== target) continue
    for (const [n, group] of [...bySize]) {
      const size = n + t.members.length
      if (size <= target && !bySize.has(size)) bySize.set(size, [...group, t])
    }
  }
  return bySize.get(target)
}
export function choose<T>(tickets: Ticket<T>[], flexReady: boolean) {
  for (const t of tickets) {
    if (!t.target) continue
    const size = t.target - t.members.length
    const others = tickets
      .filter((a) => a !== t && (!a.target || a.target === t.target))
      .map((a) => ({ ...a, target: 0, original: a }))
    const group = assemble(others, size) as typeof others | undefined
    if (group) return [t, ...group.map((a) => a.original)]
  }
  const flex = tickets.filter((t) => !t.target)
  for (let n = 8; n >= (flexReady ? 2 : 8); n--) {
    const group = assemble(flex, n)
    if (group) return group
  }
}
