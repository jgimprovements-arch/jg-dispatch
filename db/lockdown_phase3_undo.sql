-- Puts everything back the way it was before the switch.
begin;
set local lock_timeout = '5s';
drop policy if exists invites_staff on public.employee_invites;
drop policy if exists invites_link on public.employee_invites;
drop policy if exists noncompete_staff on public.noncompete_requests;
drop policy if exists noncompete_link on public.noncompete_requests;
alter table public.employee_invites disable row level security;
alter table public.noncompete_requests disable row level security;
alter view  public.employees rename to employees_secure;
alter table public.employees_private rename to employees;
grant select, insert, update, delete on public.employees to anon, authenticated;
notify pgrst, 'reload schema';
commit;
