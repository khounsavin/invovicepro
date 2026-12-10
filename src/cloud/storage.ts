import { cloudConfigured, supabase } from './client';
import { WorkspaceConflict, WorkspaceSync } from './WorkspaceSync';
import { normalizeWorkspace, type WorkspaceData } from './workspaceData';
export { cloudConfigured };
let current: WorkspaceSync | null = null;
export const activateWorkspace = (sync: WorkspaceSync | null) => { current = sync; };
export const activeWorkspace = () => current;
export function readCloudField<K extends keyof WorkspaceData>(key: K): WorkspaceData[K] {
  if (!current) throw new Error('Cloud workspace is not loaded.');
  return current.snapshot()[key];
}
export function writeCloudField<K extends keyof WorkspaceData>(key: K, value: WorkspaceData[K]) {
  if (!current) throw new Error('Cloud workspace is not loaded.');
  current.update(key, value);
}
export async function fetchWorkspace() {
  const { data: { user }, error: authError } = await supabase!.auth.getUser();
  if (authError || !user) throw new Error('Please sign in again.');
  const { data, error } = await supabase!.from('invoice_workspaces').select('data,revision').eq('owner_id', user.id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { data: normalizeWorkspace(data.data), revision: Number(data.revision) } : null;
}
export async function saveCloudWorkspace(data: WorkspaceData, revision: number) {
  const { data: nextRevision, error } = await supabase!.rpc('save_invoice_workspace', { workspace_data: data, expected_revision: revision });
  if (error) {
    if (error.code === '40001' || /workspace_conflict/.test(error.message)) throw new WorkspaceConflict();
    throw new Error(error.message);
  }
  return Number(nextRevision);
}
