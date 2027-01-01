-- Only run after disabling FOUNDER_WEBSITE_ANALYTICS_ENABLED and unscheduling the
-- dedicated stl-founder-website-traffic-prune job. This deletes ONLY newly collected
-- website-traffic records. Do not run until the founder approves deletion.
begin;
drop function if exists public.prune_founder_website_traffic();
drop function if exists public.founder_website_traffic_snapshot(uuid,integer);
drop function if exists public.record_founder_website_visit(text,text,text,text);
drop table if exists public.founder_website_daily_budget;
drop table if exists public.founder_website_traffic_state;
drop table if exists public.founder_website_visits;
commit;
