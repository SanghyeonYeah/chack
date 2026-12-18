-- 0007 보안
-- UID 해시, SUN(NTAG 424) 카운터, 리더 요청 멱등키, 과거 태그 제한, anon/authenticated 권한 회수

-- 키링: UID 는 해시로만. 원문 칸(chip_uid)은 scripts/hash-chip-uids.mjs 돌린 뒤 비워짐
alter table public.tokens add column if not exists chip_uid_hash text unique;
alter table public.tokens add column if not exists sdm_enabled boolean not null default false;
alter table public.tokens add column if not exists sdm_counter int;

alter table public.stamp_logs add column if not exists chip_uid_hash text;
alter table public.stamp_logs add column if not exists client_event_id uuid;

insert into public.settings (key, value) values ('allow_uid_only_stamp', 'false'::jsonb)
on conflict (key) do nothing;

-- 리더 요청 처리 결과. 같은 client_event_id 가 다시 오면 다시 안 찍고 저장된 결과를 돌려줌
create table if not exists private.stamp_events (
  reader_id uuid not null,
  client_event_id uuid not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (reader_id, client_event_id)
);
create index if not exists stamp_events_created_idx on private.stamp_events(created_at);
revoke all on private.stamp_events from public, anon, authenticated;

-- 도장 본체 v2
--   p_chip_uid_hash  서버에서 HMAC 한 UID. 원문은 DB 로 안 들어옴
--   p_sun_ctr        not null = 서버가 SUN cmac 검증 끝낸 탭. 이때 UID 는 위조 불가
drop function if exists public.record_stamp_by_reader(uuid, text, text, timestamptz);
create or replace function public.record_stamp_by_reader(
  p_reader_id uuid, p_code text, p_chip_uid_hash text, p_tagged_at timestamptz, p_sun_ctr int default null
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_reader public.readers;
  v_cp public.checkpoints;
  v_site public.sites;
  v_token public.tokens;
  v_sigungu public.regions;
  v_sido_name text;
  v_tagged timestamptz;
  v_date date;
  v_visit_id uuid;
  v_seen_before boolean;
  v_total int;
  v_done int;
  v_completed_before boolean;
  v_completion_id uuid;
  v_points_on boolean;
  v_base int;
  v_site_points int;
  v_bonus_points int;
  v_badge_id uuid;
  v_bonuses jsonb := '[]'::jsonb;
  v_result text;
begin
  -- 1) 리더
  select * into v_reader from public.readers where id = p_reader_id;
  if not found then return jsonb_build_object('result', 'READER_INVALID'); end if;
  if not v_reader.is_active or v_reader.checkpoint_id is null then
    return jsonb_build_object('result', 'READER_INACTIVE');
  end if;
  update public.readers set last_seen_at = now() where id = v_reader.id;
  select * into v_cp from public.checkpoints where id = v_reader.checkpoint_id;
  select * into v_site from public.sites where id = v_cp.site_id;

  -- 2) 키링
  -- for update 빼면 동시 태그 때 보너스 두 번 나감
  if p_sun_ctr is not null then
    -- SUN 통과한 탭. UID 로 찾고 카운터는 무조건 올라가야 함
    if p_chip_uid_hash is null then return jsonb_build_object('result', 'TAG_INVALID'); end if;
    select * into v_token from public.tokens where chip_uid_hash = p_chip_uid_hash for update;
    if v_token.id is null then return jsonb_build_object('result', 'UNKNOWN_TOKEN'); end if;
    -- URL 의 코드랑 칩이 다르면 남의 칩에 URL 만 바꿔 쓴 것
    if p_code is not null and v_token.code <> upper(p_code) then
      return jsonb_build_object('result', 'TAG_MISMATCH');
    end if;
    -- 같거나 작은 카운터 = 예전에 찍힌 URL 재사용
    if v_token.sdm_counter is not null and p_sun_ctr <= v_token.sdm_counter then
      return jsonb_build_object('result', 'REPLAYED');
    end if;
    update public.tokens set sdm_counter = p_sun_ctr, sdm_enabled = true where id = v_token.id;
  else
    if p_code is not null then
      select * into v_token from public.tokens where code = upper(p_code) for update;
    end if;
    if v_token.id is null and p_chip_uid_hash is not null then
      select * into v_token from public.tokens where chip_uid_hash = p_chip_uid_hash for update;
      -- UID 만으론 안 믿음. 매직 카드로 UID 복제 5분이면 됨
      if v_token.id is not null and not public.setting_bool('allow_uid_only_stamp', false) then
        return jsonb_build_object('result', 'UID_ONLY_BLOCKED');
      end if;
    end if;
    if v_token.id is null then return jsonb_build_object('result', 'UNKNOWN_TOKEN'); end if;
    -- 424 칩을 한 번이라도 쓴 키링은 이제 고정 URL / UID 로는 안 받음 (복제품 차단)
    if v_token.sdm_enabled then return jsonb_build_object('result', 'SUN_REQUIRED'); end if;
    -- 일반 칩: 처음 본 UID 에 묶음. URL 만 다른 칩에 복사하면 UID 가 달라서 걸림
    if p_chip_uid_hash is not null then
      if v_token.chip_uid_hash is null then
        update public.tokens set chip_uid_hash = p_chip_uid_hash
         where id = v_token.id
           and not exists (select 1 from public.tokens t where t.chip_uid_hash = p_chip_uid_hash);
      elsif v_token.chip_uid_hash <> p_chip_uid_hash then
        return jsonb_build_object('result', 'TAG_MISMATCH');
      end if;
    end if;
  end if;
  if v_token.service <> v_site.service then return jsonb_build_object('result', 'WRONG_SERVICE'); end if;
  if v_token.status = 'lost' then return jsonb_build_object('result', 'LOST_TOKEN'); end if;

  -- 리더 시각 믿음. 5분 넘게 미래면 시계 고장
  if p_tagged_at is null or p_tagged_at > now() + interval '5 minutes' then
    v_tagged := now();
  else
    v_tagged := p_tagged_at;
  end if;
  v_date := (v_tagged at time zone 'Asia/Seoul')::date;

  -- 3) stock -> issued. least() 는 오프라인 큐 때문
  update public.tokens
     set status = case when status = 'stock' then 'issued' else status end,
         first_used_at = least(coalesce(first_used_at, v_tagged), v_tagged)
   where id = v_token.id;

  -- 4) 방문. returning null = 오늘 이미 찍음
  select exists (select 1 from public.visits where token_id = v_token.id and checkpoint_id = v_cp.id)
    into v_seen_before;
  insert into public.visits (token_id, checkpoint_id, site_id, reader_id, visit_date, tagged_at)
  values (v_token.id, v_cp.id, v_site.id, v_reader.id, v_date, v_tagged)
  on conflict (token_id, checkpoint_id, visit_date) do nothing
  returning id into v_visit_id;

  select count(*) into v_total from public.checkpoints where site_id = v_site.id and is_public;
  select count(distinct v.checkpoint_id) into v_done
    from public.visits v join public.checkpoints c on c.id = v.checkpoint_id
   where v.token_id = v_token.id and c.site_id = v_site.id and c.is_public;
  select exists (select 1 from public.completions where token_id = v_token.id and site_id = v_site.id)
    into v_completed_before;

  if v_visit_id is null then
    return jsonb_build_object('result', 'ALREADY_TODAY', 'checkpoint_name', v_cp.name,
      'site_name', v_site.name, 'service', v_site.service,
      'done', v_done, 'total', v_total, 'completed', v_completed_before);
  end if;

  -- 5) 완주
  if not v_completed_before and v_total > 0 and v_done >= v_total then
    insert into public.completions (token_id, site_id, completed_at)
    values (v_token.id, v_site.id, v_tagged)
    on conflict (token_id, site_id) do nothing
    returning id into v_completion_id;
  end if;

  -- 6) 포인트, 보너스, 뱃지
  if v_completion_id is not null then
    v_points_on := v_site.service = 'tour' or public.setting_bool('pilgrim_points_enabled', false);
    v_base := public.setting_int('base_points', 100);
    v_site_points := coalesce(v_site.base_points, v_base);

    if v_points_on then
      insert into public.point_ledger (token_id, kind, points, ref_id)
      values (v_token.id, 'site_complete', v_site_points, v_site.id)
      on conflict do nothing;
    end if;

    -- 시·군
    select * into v_sigungu from public.regions where id = v_site.region_id;
    if public.region_all_completed(v_token.id, v_site.service, v_sigungu.id, 'sigungu') then
      insert into public.token_badges (token_id, region_id, earned_at)
      values (v_token.id, v_sigungu.id, v_tagged)
      on conflict (token_id, region_id) do nothing
      returning id into v_badge_id;
      if v_badge_id is not null then
        v_bonus_points := null;
        if v_points_on then
          v_bonus_points := v_base * public.setting_int('sigungu_multiplier', 5);
          insert into public.point_ledger (token_id, kind, points, ref_id)
          values (v_token.id, 'sigungu_bonus', v_bonus_points, v_sigungu.id)
          on conflict do nothing;
        end if;
        v_bonuses := v_bonuses || jsonb_build_object('kind', 'sigungu',
          'region_name', v_sigungu.name, 'points', v_bonus_points);
      end if;
    end if;

    -- 도
    v_badge_id := null;
    if v_sigungu.parent_id is not null
       and public.region_all_completed(v_token.id, v_site.service, v_sigungu.parent_id, 'sido') then
      insert into public.token_badges (token_id, region_id, earned_at)
      values (v_token.id, v_sigungu.parent_id, v_tagged)
      on conflict (token_id, region_id) do nothing
      returning id into v_badge_id;
      if v_badge_id is not null then
        select name into v_sido_name from public.regions where id = v_sigungu.parent_id;
        v_bonus_points := null;
        if v_points_on then
          v_bonus_points := v_base * public.setting_int('sido_multiplier', 10);
          insert into public.point_ledger (token_id, kind, points, ref_id)
          values (v_token.id, 'sido_bonus', v_bonus_points, v_sigungu.parent_id)
          on conflict do nothing;
        end if;
        v_bonuses := v_bonuses || jsonb_build_object('kind', 'sido',
          'region_name', v_sido_name, 'points', v_bonus_points);
      end if;
    end if;
  end if;

  -- 7) 결과
  if v_completion_id is not null then v_result := 'COMPLETED';
  elsif v_seen_before then v_result := 'REVISIT';
  else v_result := 'STAMPED';
  end if;

  return jsonb_build_object(
    'result', v_result, 'checkpoint_name', v_cp.name, 'site_name', v_site.name,
    'service', v_site.service, 'done', v_done, 'total', v_total,
    'completed', v_completed_before or v_completion_id is not null,
    'points', case when v_completion_id is not null and v_points_on then v_site_points end,
    'bonuses', v_bonuses, 'visit_date', v_date);
end $$;

-- /api/reader/stamp 진입점 v2
-- 가상 리더(sim)는 by_reader 를 바로 부르니까 아래 제한(7일, 멱등, 속도)은 진짜 리더에만 걸림
drop function if exists public.record_stamp(text, text, text, timestamptz);
create or replace function public.record_stamp(
  p_reader_token text, p_code text, p_chip_uid_hash text, p_tagged_at timestamptz,
  p_sun_ctr int default null, p_client_event_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare v_id uuid; v_prev jsonb; v_res jsonb; v_recent int;
begin
  select id into v_id from public.readers where token_hash = public.sha256_hex(p_reader_token);
  if v_id is null then return jsonb_build_object('result', 'READER_INVALID'); end if;

  -- 응답이 유실돼서 리더가 같은 걸 또 보내면 저장된 결과 그대로
  if p_client_event_id is not null then
    select result into v_prev from private.stamp_events where reader_id = v_id and client_event_id = p_client_event_id;
    if v_prev is not null then return v_prev || jsonb_build_object('reader_id', v_id, 'repeated', true); end if;
  end if;

  -- 리더 토큰 하나로 스크립트 돌리는 거 방지. 사람 손으로 1분에 120번은 못 댐
  select count(*) into v_recent from private.stamp_events where reader_id = v_id and created_at > now() - interval '1 minute';
  if v_recent >= 120 then
    return jsonb_build_object('result', 'RATE_LIMITED', 'reader_id', v_id);
  end if;

  -- 오프라인 큐도 7일이면 충분. 더 옛날 시각은 과거 날짜로 도장 무한 생성하는 구멍
  if p_tagged_at is not null and p_tagged_at < now() - interval '7 days' then
    v_res := jsonb_build_object('result', 'TOO_OLD');
  else
    v_res := public.record_stamp_by_reader(v_id, p_code, p_chip_uid_hash, p_tagged_at, p_sun_ctr);
  end if;

  if p_client_event_id is not null then
    insert into private.stamp_events (reader_id, client_event_id, result)
    values (v_id, p_client_event_id, v_res) on conflict do nothing;
  end if;
  -- 청소는 100번에 한 번만. cron 없이 굴러감
  if random() < 0.01 then
    delete from private.stamp_events where created_at < now() - interval '30 days';
  end if;
  return v_res || jsonb_build_object('reader_id', v_id);
end $$;

-- 사용자가 폰에 키링 댔을 때(/k/코드?picc=..) SUN 카운터 소모
-- 폰에 찍힌 URL 을 누가 훔쳐 가도 리더에선 이미 지난 카운터라 못 씀
create or replace function public.sun_touch(p_code text, p_chip_uid_hash text, p_ctr int) returns text
language plpgsql security definer set search_path = public as $$
declare t public.tokens;
begin
  select * into t from public.tokens where chip_uid_hash = p_chip_uid_hash for update;
  if t.id is null then return 'UNKNOWN'; end if;
  if t.code <> upper(p_code) then return 'MISMATCH'; end if;
  if t.sdm_counter is not null and p_ctr <= t.sdm_counter then return 'REPLAYED'; end if;
  update public.tokens set sdm_counter = p_ctr, sdm_enabled = true where id = t.id;
  return 'OK';
end $$;

-- 분실 이전 때 SUN 상태도 새 키링 기준으로. 옛 키링 칩은 lost 라 어차피 못 씀
-- (transfer_token 은 그대로 둠)

do $$
declare f text;
begin
  foreach f in array array[
    'public.record_stamp_by_reader(uuid,text,text,timestamp with time zone,integer)',
    'public.record_stamp(text,text,text,timestamp with time zone,integer,uuid)',
    'public.sun_touch(text,text,integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- 브라우저는 Supabase 를 로그인에만 씀. 데이터는 전부 서버(service_role) 경유
-- 그러니 anon/authenticated 테이블 권한은 0 이 맞음. 관리자 세션 토큰으로 REST 직접 찔러도 아무것도 안 나옴
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
-- 앞으로 만들 테이블/함수도 기본으로 막힘
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
