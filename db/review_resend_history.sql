-- Applied 2026-12-30 as migration review_history_resend_info. Follows migration review_resend_managers_only.
-- Lets the project header resend an earlier request, and stops a new row from claiming it was already resent.
drop function if exists public.review_history(uuid, text);
create function public.review_history(p_project uuid default null, p_job text default null)
returns table (id uuid, sent_at timestamptz, sender_name text, customer_name text, opened boolean, verified boolean, last_sent_at timestamptz, resend_count int)
language plpgsql stable security definer set search_path = '' as $f$
begin
  perform public.jg_require_staff();
  return query
  select r.id, r.sent_at, r.sender_name, r.customer_name, r.clicked_at is not null, coalesce(c.status in ('approved', 'paid'), false),
         coalesce(r.last_sent_at, r.sent_at), r.resend_count
  from public.review_requests r left join public.commissions c on c.id = r.commission_id
  where r.status <> 'void' and r.customer_name is distinct from 'DEMO - keep'
    and ((p_project is not null and r.project_id = p_project)
      or (coalesce(p_job, '') <> '' and lower(r.job_id) = lower(p_job)))
  order by r.sent_at desc limit 20;
end $f$;
revoke all on function public.review_history(uuid, text) from public, anon;
grant execute on function public.review_history(uuid, text) to authenticated, service_role;

alter policy review_requests_insert_only on public.review_requests with check (
  status = 'sent' and awarded = false and award_amount = 25::numeric and clicked_at is null and reviewed_at is null
  and awarded_at is null and awarded_by is null and commission_id is null
  and review_url like 'https://search.google.com/local/writereview?placeid=%'
  and resend_count = 0 and last_sent_at is null and last_sent_by is null and last_channel is null);
