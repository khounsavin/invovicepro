-- One workspace per authenticated account, available across browsers/devices.
create table if not exists public.invoice_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.invoice_workspaces enable row level security;
revoke all on public.invoice_workspaces from anon, authenticated;
grant select on public.invoice_workspaces to authenticated;

-- Require AAL2 whenever this account has an enrolled/verified authenticator.
create or replace function public.invoice_pro_session_allowed()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified')
    or auth.jwt()->>'aal' = 'aal2'
  );
$$;
revoke all on function public.invoice_pro_session_allowed() from public, anon;
grant execute on function public.invoice_pro_session_allowed() to authenticated;

drop policy if exists invoice_workspace_owner on public.invoice_workspaces;
create policy invoice_workspace_owner on public.invoice_workspaces for select to authenticated
using (owner_id = (select auth.uid()) and (select public.invoice_pro_session_allowed()));

-- All writes are atomic and require the revision last read by this browser.
create or replace function public.save_invoice_workspace(workspace_data jsonb, expected_revision bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare next_revision bigint;
begin
  if auth.uid() is null or not public.invoice_pro_session_allowed() then
    raise exception 'Sign in and complete authenticator verification.' using errcode = '42501';
  end if;
  if expected_revision is null or expected_revision < 0
    or coalesce(jsonb_typeof(workspace_data), 'null') <> 'object'
    or coalesce(jsonb_typeof(workspace_data->'invoices'), 'null') <> 'array'
    or coalesce(jsonb_typeof(workspace_data->'quotations'), 'null') <> 'array'
    or coalesce(jsonb_typeof(workspace_data->'clients'), 'null') <> 'array'
    or coalesce(jsonb_typeof(workspace_data->'products'), 'null') <> 'array'
    or coalesce(jsonb_typeof(workspace_data->'settings'), 'null') <> 'object'
    or coalesce(jsonb_typeof(workspace_data->'categories'), 'null') <> 'array'
    or octet_length(workspace_data::text) > 20971520 then
    raise exception 'Invalid workspace data (maximum 20 MB).' using errcode = '22023';
  end if;
  if expected_revision = 0 then
    begin
      insert into public.invoice_workspaces(owner_id, data, revision)
      values (auth.uid(), workspace_data, 1) returning revision into next_revision;
    exception when unique_violation then
      raise exception 'workspace_conflict' using errcode = '40001';
    end;
  else
    update public.invoice_workspaces
    set data = workspace_data, revision = revision + 1, updated_at = now()
    where owner_id = auth.uid() and revision = expected_revision
    returning revision into next_revision;
    if not found then raise exception 'workspace_conflict' using errcode = '40001'; end if;
  end if;
  return next_revision;
end;
$$;
revoke all on function public.save_invoice_workspace(jsonb, bigint) from public, anon;
grant execute on function public.save_invoice_workspace(jsonb, bigint) to authenticated;
