import assert from 'node:assert/strict';
import { WorkspaceConflict, WorkspaceSync } from '../src/cloud/WorkspaceSync';
import { emptyWorkspace, normalizeWorkspace } from '../src/cloud/workspaceData';

const data = emptyWorkspace();
let revision = 1; const writes: any[] = [];
const sync = new WorkspaceSync(data, revision, async (snapshot, expected) => {
  assert.equal(expected, revision); writes.push(snapshot); return ++revision;
});
sync.update('settings', { companyName: 'Cloud company' });
sync.update('clients', [{ id: 'c1', name: 'Client', email: '', address: '', initials: 'C' }]);
await sync.flush();
assert.equal(writes.length, 1);
assert.equal(writes[0].settings.companyName, 'Cloud company');
assert.equal(writes[0].clients.length, 1);
assert.equal(sync.dirty, false); assert.equal(sync.revision, 2);
sync.update('settings', { companyName: 'Cloud company' });
await sync.flush(); assert.equal(writes.length, 1, 'Identical writes are skipped');
sync.dispose();

let fail = true;
const offline = new WorkspaceSync(data, 1, async () => { if (fail) throw new Error('Offline'); return 2; });
offline.update('settings', { companyName: 'Preserve pending edit' });
await assert.rejects(offline.flush(), /Offline/);
assert.equal(offline.dirty, true); assert.equal(offline.getState().status, 'error');
assert.equal(offline.snapshot().settings.companyName, 'Preserve pending edit');
fail = false; await offline.retry(); assert.equal(offline.dirty, false); offline.dispose();

let attempted = 0;
const conflict = new WorkspaceSync(data, 1, async () => { attempted++; throw new WorkspaceConflict(); });
conflict.update('settings', { companyName: 'Old browser edit' });
await assert.rejects(conflict.flush(), /another browser/);
assert.equal(conflict.getState().conflict, true);
conflict.update('categories', ['Still retained']);
await assert.rejects(conflict.retry(), /another browser/);
assert.equal(attempted, 1); assert.equal(conflict.snapshot().categories[0], 'Still retained'); conflict.dispose();

let finish!: () => void; let count = 0;
const inflight = new WorkspaceSync(data, 1, async (_snapshot, expected) => {
  count++;
  if (count === 1) await new Promise<void>(resolve => { finish = resolve; });
  return expected + 1;
});
inflight.update('settings', { companyName: 'First edit' });
const saving = inflight.flush();
inflight.update('settings', { companyName: 'Latest edit' });
finish(); await saving;
assert.equal(count, 2); assert.equal(inflight.revision, 3); assert.equal(inflight.dirty, false); inflight.dispose();

const normalized = normalizeWorkspace({ ...data, users: [{ password: 'never-upload-this' }] });
assert.equal('users' in normalized, false);
assert.throws(() => normalizeWorkspace({ ...data, clients: [null] }), /Invalid clients/);
console.log('PASS: atomic batching, no-op writes, retry, conflict protection, in-flight edits and credential-free workspace snapshots.');
