-- Phase 3, part 2: THE SWITCH. Run only when:
--   1. the secure-login branch is live,
--   2. every active employee who uses the platform has signed in since then,
--   3. lockdown_phase3_prepare.sql has been applied.
-- Undo with lockdown_phase3_undo.sql.
begin;
set local lock_timeout = '5s';
alter table public.employees rename to employees_private;
alter view  public.employees_secure rename to employees;
revoke all on public.employees_private from public, anon, authenticated;

-- Invite and signing links: staff see them all; a link holder sees only their own.
alter table public.employee_invites   enable row level security;
alter table public.noncompete_requests enable row level security;
create policy invites_staff on public.employee_invites for all to authenticated
  using ((select m.active from public.jg_me() m)) with check ((select m.active from public.jg_me() m));
create policy invites_link on public.employee_invites for all to anon, authenticated
  using (token = (nullif(current_setting('request.headers', true), '')::json ->> 'x-jg-link'))
  with check (token = (nullif(current_setting('request.headers', true), '')::json ->> 'x-jg-link') and status in ('pending', 'accepted'));
create policy noncompete_staff on public.noncompete_requests for all to authenticated
  using ((select m.active from public.jg_me() m)) with check ((select m.active from public.jg_me() m));
create policy noncompete_link on public.noncompete_requests for all to anon, authenticated
  using (token = (nullif(current_setting('request.headers', true), '')::json ->> 'x-jg-link'))
  with check (token = (nullif(current_setting('request.headers', true), '')::json ->> 'x-jg-link') and status in ('pending', 'signed'));
notify pgrst, 'reload schema';
commit;
