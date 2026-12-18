-- 관리자가 지도에 직접 그린 관광지 안 경로. [[lat,lng], ...]
-- 없으면 사용자 지도는 예전처럼 지점끼리 점선
alter table public.sites add column if not exists route_path jsonb;

alter table public.sites drop constraint if exists sites_route_path_check;
alter table public.sites add constraint sites_route_path_check check (
  route_path is null
  or (jsonb_typeof(route_path) = 'array' and jsonb_array_length(route_path) between 2 and 500)
);

-- eligible_sites 는 setof sites 라 user_site 응답에 자동으로 따라 나감. 함수 안 고쳐도 됨
