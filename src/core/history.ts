// A gesture contributes at most one snapshot. Loading a Tree resets both stacks.
export class EditorHistory {
  private past: string[] = []
  private future: string[] = []
  private pending: string | null = null

  constructor(private readonly limit = 50) {}
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }

  record(before: string) {
    this.future.length = 0
    if (this.past.at(-1) === before) return
    this.past.push(before)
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
    const previous = this.past.pop()
    if (previous !== undefined) this.future.push(current)
    return previous
  }
  redo(current: string) {
    this.cancel()
    const next = this.future.pop()
    if (next !== undefined) this.past.push(current)
    return next
  }
  reset() {
    this.cancel()
    this.past.length = this.future.length = 0
  }
}
