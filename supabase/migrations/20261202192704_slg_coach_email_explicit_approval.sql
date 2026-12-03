alter table public.coach_email_queue add column if not exists approved_at timestamptz;
alter table public.coach_email_queue add column if not exists approved_by uuid references auth.users(id) on delete set null;
update public.coach_email_queue set status='needs_review', locked_at=null, last_error='Coach review and explicit approval are required before delivery.' where status in ('pending','failed') and approved_at is null;
