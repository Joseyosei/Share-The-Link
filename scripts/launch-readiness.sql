-- Read-only object and permission check. Run on the isolated staging project first,
-- then compare with the actual production project; do not paste any credentials.
-- This checks catalogue objects, not whether Vercel and Supabase point at each other.
begin read only;
with expected(name,object_type) as (
  values
    ('public.creator_onboarding','table'),
    ('public.creator_websites','table'),
    ('public.analytics_events','table'),
    ('public.user_subscriptions','table'),
    ('public.admin_users','table'),
    ('public.founder_events','table'),
    ('public.sync_creator_onboarding(uuid,text,boolean)','function'),
    ('public.get_public_links(text)','function'),
    ('public.plan_usage_snapshot(uuid,text)','function'),
    ('public.save_creator_website(uuid,integer,jsonb,text)','function'),
    ('public.founder_snapshot(uuid,integer)','function'),
    ('public.founder_onboarding_snapshot(uuid)','function')
), resolved as (
  select name,object_type,
    case when object_type='table' then pg_catalog.to_regclass(name)::oid
         else pg_catalog.to_regprocedure(name)::oid end as object_id
  from expected
)
select name,object_type,object_id is not null as present,
  case when object_id is null then null
       when object_type='function' then pg_catalog.has_function_privilege('service_role',object_id,'EXECUTE')
       else pg_catalog.has_table_privilege('service_role',object_id,'SELECT') end as service_can_read_or_execute
from resolved
order by object_type,name;
rollback;
