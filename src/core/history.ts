// Each stack keeps its top intact. Older entries can describe their difference
// from the next newer entry, so evicting the oldest never breaks the chain.
type Entry = string | { prefix: number, suffix: number, middle: string }

function compact(older: string, newer: string): Entry {
  const block = 4096
  const length = Math.min(older.length, newer.length)
  // Avoid flattening large image ropes purely for compression.
  if (length < block * 2 || Math.max(older.length, newer.length) > 4 * 1024 * 1024) return older
  let prefix = 0, suffix = 0
  while (prefix + block <= length &&
    older.slice(prefix, prefix + block) === newer.slice(prefix, prefix + block)) prefix += block
  while (prefix + suffix + block <= length &&
    older.slice(older.length - suffix - block, older.length - suffix) ===
    newer.slice(newer.length - suffix - block, newer.length - suffix)) suffix += block
  const size = older.length - prefix - suffix
  if (size > 65536 || size > older.length / 2) return older
  // A slice alone can retain the entire parent in V8. Round-trip only the
  // small fragment, preserving even UTF-16 pairs split at a block boundary.
  const middle: string = JSON.parse(JSON.stringify(older.slice(prefix, older.length - suffix)))
  return {prefix, suffix, middle}
}

function push(stack: Entry[], value: string) {
  const top = stack.at(-1)
  if (typeof top === 'string') stack[stack.length - 1] = compact(top, value)
  stack.push(value)
}

function pop(stack: Entry[]) {
  const value = stack.pop() as string | undefined
  const next = stack.at(-1)
  if (value !== undefined && next && typeof next !== 'string') {
    stack[stack.length - 1] = value.slice(0, next.prefix) + next.middle + value.slice(value.length - next.suffix)
  }
  return value
}

// A gesture contributes at most one snapshot. Loading a Tree resets both stacks.
export class EditorHistory {
  private past: Entry[] = []
  private future: Entry[] = []
  private pending: string | null = null

  constructor(private readonly limit = 50) {}
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }

  record(before: string) {
    this.future.length = 0
    if (this.past.at(-1) === before) return
    push(this.past, before)
    if (this.past.length > this.limit) this.past.shift()
  }
  // Keep redo and any evicted snapshot available until the cell edit ends.
  recordCancelable(before: string) {
    const past = this.past.slice(), future = this.future.slice()
    this.record(before)
    return () => {
      if (this.past.at(-1) !== before || this.future.length) return
      this.past = past
      this.future = future
    }
  }
  begin(before: string) { this.pending = before }
  cancel() { this.pending = null }
  commit(current: string) {
    if (this.pending !== null && this.pending !== current) this.record(this.pending)
    this.cancel()
  }
  undo(current: string) {
    this.cancel()
    const previous = pop(this.past)
    if (previous !== undefined) push(this.future, current)
    return previous
  }
  redo(current: string) {
    this.cancel()
    const next = pop(this.future)
    if (next !== undefined) push(this.past, current)
    return next
  }
  reset() {
    this.cancel()
    this.past.length = this.future.length = 0
  }
}
