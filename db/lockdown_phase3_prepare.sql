-- Phase 3, part 1: build the protected employee list NEXT TO the live table.
-- Changes nothing for existing pages. The switch is lockdown_phase3_switch.sql.

-- Is this the server side (workers, scheduled jobs, dashboard) rather than a browser?
create or replace function public.jg_trusted() returns boolean
language sql stable set search_path = '' as $f$
  select current_user not in ('anon', 'authenticated')
$f$;

-- The employee behind a verified Google sign-in. Password sign-ins do not count.
-- "begin atomic" ties this to the table itself, so it survives the later rename.
create or replace function public.jg_me(out id uuid, out active boolean, out roles text[])
language sql stable security definer set search_path = ''
begin atomic
  select e.id, coalesce(e.active, false),
         (select coalesce(array_agg(trim(x)), '{}') from unnest(string_to_array(coalesce(e.role, ''), ',')) x where trim(x) <> '')
  from public.employees e
  where auth.jwt() ->> 'role' = 'authenticated'
    and auth.jwt() -> 'amr' @> '[{"method":"oauth"}]'
    and coalesce(auth.jwt() ->> 'email', '') <> ''
    and lower(auth.jwt() ->> 'email') in (lower(e.email), lower(e.personal_email))
  order by (lower(e.email) = lower(auth.jwt() ->> 'email')) desc, e.active desc nulls last
  limit 1;
end;

create or replace function public.jg_has_role(variadic wanted text[]) returns boolean
language sql stable security definer set search_path = '' as $f$
  select coalesce((select m.active and m.roles && wanted from public.jg_me() m), false)
$f$;

-- The employee a valid onboarding or non-compete link belongs to. The page sends the
-- link's token in a header, so holding the link is what grants access, to one record.
create or replace function public.jg_link_employee() returns uuid
language sql stable security definer set search_path = '' as $f$
  with t as (select nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-jg-link', '') as token)
  select x.employee_id from (
    select i.employee_id from public.employee_invites i, t
      where i.token::text = t.token and (i.expires_at is null or i.expires_at > now())
        -- just-accepted links still work for a day so the new hire can finish signing
        and (i.status = 'pending' or (i.status = 'accepted' and i.accepted_at > now() - interval '1 day'))
    union all
    select n.employee_id from public.noncompete_requests n, t
      where n.token::text = t.token and (n.expires_at is null or n.expires_at > now())
        and (n.status = 'pending' or (n.status = 'signed' and n.signed_at > now() - interval '1 day'))
  ) x limit 1
$f$;

create or replace view public.employees_secure as
with who as materialized (
  select public.jg_trusted() as trusted, m.id as me, coalesce(m.active, false) as staff,
         public.jg_trusted() or (coalesce(m.active, false) and coalesce(m.roles, '{}') && array['Admin','Payroll']) as hr,
         public.jg_link_employee() as link
  from (select 1) one left join lateral public.jg_me() m on true
)
select e.id, e.name, e.email, e.role, e.market,
  case when w.hr or e.id = w.me then e.hourly_rate end as hourly_rate,
  e.active, e.created_at, e.pto_hours_available, e.pto_hours_used, e.pto_accrual_rate,
  case when w.hr then e.pto_notes end as pto_notes,
  e.show_on_dispatch, e.pay_type,
  case when w.hr or e.id = w.me then e.annual_salary end as annual_salary,
  case when w.hr or e.id = w.me then e.daily_rate end as daily_rate,
  e.sick_day_limit, e.sick_days_ytd, e.pending_approval, e.phone,
  case when w.hr or e.id = w.me then e.birthday end as birthday,
  e.start_date, e.termination_date,
  case when w.hr then e.paychex_id end as paychex_id,
  case when w.hr or e.id = w.me then e.default_commission_rate end as default_commission_rate,
  e.albi_salesperson_name, e.invite_pending, e.onboarding_signed_at, e.onboarding_signed_name,
  case when w.hr or e.id = w.me or e.id = w.link then e.address end as address,
  case when w.hr or e.id = w.me or e.id = w.link then e.dob end as dob,
  case when w.hr or e.id = w.me or e.id = w.link then e.emergency_contact_name end as emergency_contact_name,
  case when w.hr or e.id = w.me or e.id = w.link then e.emergency_contact_phone end as emergency_contact_phone,
  case when w.hr or e.id = w.me or e.id = w.link then e.emergency_contact_relationship end as emergency_contact_relationship,
  e.noncompete_signed_at, e.noncompete_signed_pdf_url, e.personal_email, e.vacation_eligible_date,
  e.reports_to_id, e.org_tier, e.org_x, e.org_y,
  case when w.hr or e.id = w.me or e.id = w.link then e.city end as city,
  case when w.hr or e.id = w.me or e.id = w.link then e.state end as state,
  case when w.hr or e.id = w.me or e.id = w.link then e.zip end as zip,
  e.vacation_days_override, e.photo_url
from public.employees e cross join who w
where w.trusted or w.staff or e.id = w.me or e.id = w.link;

-- Saves: work out which fields really changed, check them, then write only those.
create or replace function public.jg_employees_write() returns trigger
language plpgsql security definer set search_path = '' as $f$
declare
  tbl     regclass := coalesce(to_regclass('public.employees_private'), to_regclass('public.employees'));
  caller  text := coalesce(nullif(current_setting('role', true), 'none'), 'server');
  server  boolean := caller not in ('anon', 'authenticated');
  m       record;
  is_admin boolean; is_payroll boolean; is_manager boolean;
  changed jsonb; allowed text[] := '{}'; blocked text; cols text; new_id uuid;
  my_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  select * into m from public.jg_me();
  is_admin   := server or public.jg_has_role('Admin');
  is_payroll := is_admin or public.jg_has_role('Payroll');
  is_manager := is_payroll or public.jg_has_role('Office', 'Project Manager');

  if tg_op = 'DELETE' then
    if not is_admin then raise exception 'Only an admin can delete an employee' using errcode = '42501'; end if;
    execute format('delete from %s where id = $1', tbl) using old.id;
    return old;
  end if;

  if tg_op = 'INSERT' then
    changed := jsonb_strip_nulls(to_jsonb(new));
    if not is_admin then
      -- A new hire may add only themselves, with no pay and no elevated access.
      if caller <> 'authenticated' or my_email = '' or lower(new.email) <> my_email
         or not (auth.jwt() -> 'amr' @> '[{"method":"oauth"}]') or my_email not like '%@jg-restoration.com' then
        raise exception 'Only an admin can add an employee' using errcode = '42501';
      end if;
      changed := jsonb_build_object('name', new.name, 'email', my_email, 'phone', new.phone, 'market', new.market)
        || case when new.pending_approval and not coalesce(new.active, true)
                then jsonb_build_object('role', new.role, 'active', false, 'pending_approval', true)
                else jsonb_build_object('role', 'Technician', 'active', true) end;
      changed := jsonb_strip_nulls(changed);
    end if;
    select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(changed) k;
    execute format('insert into %1$s (%2$s) select %2$s from jsonb_populate_record(null::%1$s, $1) returning id', tbl, cols)
      into new_id using changed;
    execute format('select v.* from %s v where v.id = $1', tg_relid::regclass) into new using new_id;
    return new;
  end if;

  select jsonb_object_agg(n.key, n.value) into changed
  from jsonb_each(to_jsonb(new)) n join jsonb_each(to_jsonb(old)) o using (key)
  where n.value is distinct from o.value;
  if changed is null then return new; end if;

  if not is_admin then
    if is_payroll then
      allowed := allowed || array['hourly_rate','annual_salary','daily_rate','pay_type','default_commission_rate','paychex_id','pto_notes','pto_accrual_rate','address','city','state','zip','dob','birthday','emergency_contact_name','emergency_contact_phone','emergency_contact_relationship','start_date'];
    end if;
    if is_manager then
      allowed := allowed || array['pto_hours_available','pto_hours_used','sick_days_ytd','vacation_days_override'];
    end if;
    if m.id = old.id and m.active then
      allowed := allowed || array['phone','photo_url','address','city','state','zip','dob','birthday','emergency_contact_name','emergency_contact_phone','emergency_contact_relationship'];
    end if;
    if old.id = public.jg_link_employee() then
      allowed := allowed || array['name','phone','personal_email','address','city','state','zip','dob','emergency_contact_name','emergency_contact_phone','emergency_contact_relationship','invite_pending','onboarding_signed_at','onboarding_signed_name','noncompete_signed_at','noncompete_signed_pdf_url'];
    end if;
    select string_agg(k, ', ') into blocked from jsonb_object_keys(changed) k where not (k = any(allowed));
    if blocked is not null then
      raise exception 'You do not have permission to change: %', blocked using errcode = '42501';
    end if;
  end if;

  select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(changed) k;
  execute format('update %1$s t set (%2$s) = (select %3$s from jsonb_populate_record(null::%1$s, $1) r) where t.id = $2',
                 tbl, cols, (select string_agg('r.' || quote_ident(k), ', ') from jsonb_object_keys(changed) k))
    using changed, old.id;
  return new;
end $f$;

create or replace trigger employees_secure_write
  instead of insert or update or delete on public.employees_secure
  for each row execute function public.jg_employees_write();

revoke all on public.employees_secure from public, anon, authenticated;
grant select, insert, update, delete on public.employees_secure to anon, authenticated, service_role;
revoke all on function public.jg_employees_write() from public, anon, authenticated;
