import type { Game } from '../../../packages/protocol'
export function worldNotes(storage: Pick<Storage, 'getItem' | 'setItem'>, id: string, g: Game, toggle?: string) {
  const key = 'notes:' + id
  let previous
  try {
    previous = JSON.parse(storage.getItem(key) || 'null')
  } catch {}
  const board = g.matchId + ':' + g.boardId
  const flags = new Set<string>(previous?.board === board ? previous.flags : [])
  if (toggle) {
    if (flags.has(toggle)) flags.delete(toggle)
    else flags.add(toggle)
  }
  for (const [x, y] of g.opened) flags.delete(x + ',' + y)
  storage.setItem(key, JSON.stringify({ board, flags: [...flags] }))
  return flags
}
