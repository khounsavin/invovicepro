import type { WorkspaceData } from './workspaceData';
export class WorkspaceConflict extends Error {
  constructor() { super('This workspace changed in another browser. Download your pending changes, then reload the latest cloud data.'); }
}
export type SyncState = { status: 'saved' | 'saving' | 'error'; message: string; conflict: boolean };
export type SaveWorkspace = (data: WorkspaceData, revision: number) => Promise<number>;

export class WorkspaceSync {
  private generation = 0;
  private savedGeneration = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inFlight: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private state: SyncState = { status: 'saved', message: '', conflict: false };
  constructor(private data: WorkspaceData, public revision: number, private save: SaveWorkspace) { this.data = structuredClone(data); }
  getState = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private emit(state: SyncState) { this.state = state; this.listeners.forEach(listener => listener()); }
  snapshot() { return structuredClone(this.data); }
  get dirty() { return this.generation !== this.savedGeneration; }
  update<K extends keyof WorkspaceData>(key: K, value: WorkspaceData[K]) {
    if (JSON.stringify(this.data[key]) === JSON.stringify(value)) return;
    this.data = { ...this.data, [key]: structuredClone(value) }; this.generation++;
    if (this.state.status === 'error') { this.listeners.forEach(listener => listener()); return; }
    this.emit({ status: 'saving', message: '', conflict: false });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.flush().catch(() => {}); }, 250);
  }
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.state.status === 'error') throw new Error(this.state.message);
    if (this.inFlight) { await this.inFlight; if (this.dirty) return this.flush(); return; }
    if (!this.dirty) return;
    const generation = this.generation;
    this.emit({ status: 'saving', message: '', conflict: false });
    this.inFlight = this.save(this.snapshot(), this.revision).then(revision => {
      this.revision = revision; this.savedGeneration = generation;
    }).catch(error => {
      this.emit({ status: 'error', message: error instanceof Error ? error.message : 'Cloud save failed.', conflict: error instanceof WorkspaceConflict });
      throw error;
    }).finally(() => { this.inFlight = null; });
    await this.inFlight;
    if (this.dirty) return this.flush();
    this.emit({ status: 'saved', message: '', conflict: false });
  }
  async retry() {
    if (this.state.conflict) throw new Error(this.state.message);
    this.emit({ status: 'saving', message: '', conflict: false });
    await this.flush();
  }
  dispose() { clearTimeout(this.timer); this.listeners.clear(); }
}
