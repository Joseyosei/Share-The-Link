begin;
create table public.workshop_details (
 stream_id uuid primary key references public.streams(id) on delete cascade,
 action_label text, action_url text,
 chapters jsonb not null default '[]'::jsonb,
 duration_minutes integer not null default 60 check(duration_minutes between 15 and 240),
 check ((action_label is null and action_url is null) or
   (action_label is not null and action_url is not null and length(action_label) between 1 and 60
    and length(action_url)<=1024 and action_url ~ '^https://[^[:space:]]+$')),
 check (jsonb_typeof(chapters)='array' and jsonb_array_length(chapters)<=20)
);
create table public.workshop_signals (
 stream_id uuid not null references public.workshop_details(stream_id) on delete cascade,
 visitor_id uuid not null,
 kind text not null check (kind in ('rsvp','live_play','replay_play','action_click')),
 primary key (stream_id, kind, visitor_id)
);
alter table public.workshop_details enable row level security;
alter table public.workshop_signals enable row level security;
revoke all on public.workshop_details,public.workshop_signals from public,anon,authenticated;

create function public.schedule_workshop(p_title text,p_description text,p_start timestamptz,p_duration integer,p_label text,p_url text)
returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid(); new_id uuid:=gen_random_uuid();
begin
 if owner_id is null then raise exception 'Sign-in required' using errcode='42501'; end if;
 if p_title is null or length(trim(p_title)) not between 1 and 100 or length(coalesce(p_description,''))>1500
    or p_start is null or p_start<=now() or p_start>now()+interval '365 days' then
  raise exception 'Invalid event details' using errcode='22023';
 end if;
 insert into public.streams(id,user_id,title,description,scheduled_at,room_name)
 values(new_id,owner_id,trim(p_title),nullif(trim(p_description),''),p_start,'workshop-'||new_id);
 insert into public.workshop_details(stream_id,action_label,action_url,duration_minutes)
 values(new_id,nullif(trim(p_label),''),nullif(trim(p_url),''),p_duration);
 return new_id;
end $$;

create function public.save_workshop_chapters(p_id uuid,p_chapters jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.streams where id=p_id and user_id=auth.uid() and status='ended') then
  raise exception 'Workshop not found' using errcode='42501';
 end if;
 if p_chapters is null or jsonb_typeof(p_chapters)<>'array' then raise exception 'Invalid chapters'; end if;
 if jsonb_array_length(p_chapters)>20 or exists (
  select 1 from jsonb_array_elements(p_chapters) c where
  coalesce(jsonb_typeof(c->'seconds'),'')<>'number'
  or not coalesce(c->>'seconds','') ~ '^[0-9]{1,5}$'
  or coalesce(jsonb_typeof(c->'title'),'')<>'string'
  or length(trim(coalesce(c->>'title',''))) not between 1 and 100
 ) then raise exception 'Invalid chapters'; end if;
 update public.workshop_details set chapters=p_chapters where stream_id=p_id;
 return found;
end $$;

create function public.workshop_snapshot(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'id',s.id,'title',s.title,'description',s.description,'scheduledAt',s.scheduled_at,'durationMinutes',w.duration_minutes,
 'host',p.username,'hostName',coalesce(nullif(p.full_name,''),p.username),
 'room',case when s.status='live' and s.updated_at>now()-interval '3 minutes' then s.room_name else null end,
 'phase',case when s.status='offline' then 'scheduled'
  when s.status='live' and s.updated_at>now()-interval '3 minutes' then 'live'
  when s.status='ended' and r.video_url is not null then 'replay' else 'ended' end,
 'replayUrl',case when s.status='ended' then r.video_url else null end,
 'chapters',case when s.status='ended' and r.video_url is not null then w.chapters else '[]'::jsonb end,
 'actionLabel',w.action_label,'actionUrl',w.action_url)
 from public.workshop_details w join public.streams s on s.id=w.stream_id
 left join lateral (select username,full_name from public.profiles where user_id=s.user_id order by username limit 1) p on true
 left join lateral (select video_url from public.stream_recordings where stream_id=s.id and user_id=s.user_id and visibility='public'
   and video_url ~ '^https://[^[:space:]]+$' limit 1) r on true
 where w.stream_id=p_id;
$$;

create function public.record_workshop_signal(p_id uuid,p_visitor uuid,p_kind text)
returns boolean language plpgsql security definer set search_path='' as $$
declare current_phase text; action text;
begin
 if p_visitor is null or p_kind is null or p_kind not in ('rsvp','live_play','replay_play','action_click') then return false; end if;
 select x->>'phase',x->>'actionUrl' into current_phase,action from (select public.workshop_snapshot(p_id) as x) q;
 if current_phase is null or
  (p_kind='rsvp' and current_phase<>'scheduled') or
  (p_kind='live_play' and current_phase<>'live') or
  (p_kind='replay_play' and current_phase<>'replay') or
  (p_kind='action_click' and (current_phase not in ('live','replay') or action is null)) then return false;
 end if;
 insert into public.workshop_signals values(p_id,p_visitor,p_kind) on conflict do nothing;
 return true;
end $$;

create function public.my_workshops()
returns table(stream_id uuid, chapters jsonb, rsvps bigint, live_plays bigint, replay_plays bigint, action_clicks bigint)
language sql stable security definer set search_path='' as $$
 select w.stream_id,w.chapters,m.rsvps,m.live_plays,m.replay_plays,m.action_clicks
 from public.workshop_details w join public.streams s on s.id=w.stream_id
 cross join lateral (select count(*) filter(where kind='rsvp') as rsvps,count(*) filter(where kind='live_play') as live_plays,
  count(*) filter(where kind='replay_play') as replay_plays,count(*) filter(where kind='action_click') as action_clicks
  from public.workshop_signals a where a.stream_id=w.stream_id) m
 where s.user_id=auth.uid();
$$;
revoke all on function public.schedule_workshop(text,text,timestamptz,integer,text,text),
 public.save_workshop_chapters(uuid,jsonb),public.my_workshops(),public.workshop_snapshot(uuid),
 public.record_workshop_signal(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.schedule_workshop(text,text,timestamptz,integer,text,text),
 public.save_workshop_chapters(uuid,jsonb),public.my_workshops() to authenticated;
grant execute on function public.workshop_snapshot(uuid) to anon,authenticated,service_role;
grant execute on function public.record_workshop_signal(uuid,uuid,text) to service_role;
commit;
