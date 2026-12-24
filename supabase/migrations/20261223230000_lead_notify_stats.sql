-- Email báo khách mới, tự xóa thông tin khách sau 90 ngày, thống kê truy cập ẩn danh. CHƯA CHẠY trên database thật.
-- Chỉ thêm bảng/hàm mới, không sửa hay xóa bảng cms_*, chat_leads. Cách chạy: docs/operations/go-live-2026-12-23.md
--
-- Khóa máy chủ: website gửi kèm CHAT_SERVER_SECRET; database chỉ giữ mã băm SHA-256 của khóa đó.
-- Nhờ vậy khách không gọi thẳng được các hàm này để gửi hàng loạt hay đọc danh sách email nhận tin.

create table public.chat_server (
 id boolean primary key default true check (id),
 secret_sha256 text not null check (secret_sha256 ~ '^[0-9a-f]{64}$')
);
create table public.chat_settings (
 id boolean primary key default true check (id),
 notify_emails text[] not null default '{}' check (cardinality(notify_emails) <= 10),
 updated_at timestamptz not null default now()
);
insert into public.chat_settings default values;
-- Chỉ là số đếm theo ngày và trang; không lưu IP, cookie hay mã nhận dạng người xem.
create table public.site_stats (
 day date not null,
 kind text not null check (kind in ('view','call','zalo')),
 path text not null check (char_length(path) <= 200 and path like '/%'),
 hits integer not null default 0,
 primary key (day, kind, path)
);

alter table public.chat_server enable row level security;
alter table public.chat_settings enable row level security;
alter table public.site_stats enable row level security;
revoke all on public.chat_server, public.chat_settings, public.site_stats from public, anon, authenticated;
grant select, update (notify_emails, updated_at) on public.chat_settings to authenticated;
create policy chat_settings_admin_read on public.chat_settings for select to authenticated using ((select public.cms_is_admin()));
create policy chat_settings_admin_update on public.chat_settings for update to authenticated using ((select public.cms_is_admin())) with check ((select public.cms_is_admin()));
-- chat_server và site_stats: không có policy, chỉ hàm bên dưới chạm tới.

create or replace function public.chat_is_server(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
 select coalesce(char_length(p_secret) >= 32, false) and exists (
  select 1 from public.chat_server where secret_sha256 = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'))
$$;

-- Lưu thông tin khách. Trả {"result": 'ok'|'duplicate'|'rate_limited'|'invalid', "emails": [...]}.
create or replace function public.chat_lead_create(p_secret text, p_name text, p_phone text, p_message text, p_path text, p_hash text, p_website text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_result text;
begin
 if not public.chat_is_server(p_secret) then raise exception 'Không có quyền' using errcode = '42501'; end if;
 if p_hash is null then return jsonb_build_object('result', 'invalid'); end if;
 -- Dự phòng cho lịch hằng đêm: mỗi lần có khách mới cũng dọn mục đã hết hạn.
 delete from public.chat_leads where expires_at < now();
 v_result := public.chat_submit_lead(p_name, p_phone, p_message, p_path, p_hash, p_website);
 if v_result <> 'ok' or coalesce(btrim(p_website), '') <> '' then return jsonb_build_object('result', v_result); end if;
 return jsonb_build_object('result', 'ok', 'emails', (select to_jsonb(notify_emails) from public.chat_settings));
end $$;

create or replace function public.site_stat_hit(p_secret text, p_kind text, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 if not public.chat_is_server(p_secret) then raise exception 'Không có quyền' using errcode = '42501'; end if;
 update public.site_stats set hits = hits + 1 where day = v_day and kind = p_kind and path = p_path;
 if found then return; end if;
 -- Trần số trang mỗi ngày, tránh địa chỉ rác làm phình bảng.
 if (select count(*) from public.site_stats where day = v_day) >= 3000 then return; end if;
 delete from public.site_stats where day < v_day - 400;
 insert into public.site_stats as s (day, kind, path, hits) values (v_day, p_kind, p_path, 1)
  on conflict (day, kind, path) do update set hits = s.hits + 1;
end $$;

create or replace function public.site_stats_summary(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_from date := (now() at time zone 'Asia/Ho_Chi_Minh')::date - (least(greatest(coalesce(p_days, 30), 1), 400) - 1);
begin
 if not public.cms_is_admin() then raise exception 'Không có quyền quản trị' using errcode = '42501'; end if;
 return jsonb_build_object(
  'days', coalesce((select jsonb_agg(d order by d.day desc) from (
   select day, coalesce(sum(hits) filter (where kind = 'view'), 0) as view, coalesce(sum(hits) filter (where kind = 'call'), 0) as call, coalesce(sum(hits) filter (where kind = 'zalo'), 0) as zalo
   from public.site_stats where day >= v_from group by day) d), '[]'),
  'pages', coalesce((select jsonb_agg(p order by p.view desc, p.path) from (
   select path, coalesce(sum(hits) filter (where kind = 'view'), 0) as view, coalesce(sum(hits) filter (where kind = 'call'), 0) as call, coalesce(sum(hits) filter (where kind = 'zalo'), 0) as zalo
   from public.site_stats where day >= v_from group by path order by 2 desc, path limit 50) p), '[]'));
end $$;

-- Nhật ký admin hiện email thay vì mã tài khoản.
create or replace function public.cms_actor_emails() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 if not public.cms_is_admin() then raise exception 'Không có quyền quản trị' using errcode = '42501'; end if;
 return coalesce((select jsonb_object_agg(u.id, u.email) from auth.users u where u.id in (select distinct actor from public.cms_audit where actor is not null)), '{}');
end $$;

-- Hàm chạy theo lịch, không ai gọi được từ web.
create or replace function public.chat_leads_expire() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
 delete from public.chat_leads where expires_at < now();
 get diagnostics v_count = row_count;
 return v_count;
end $$;

revoke all on function public.chat_is_server(text), public.chat_lead_create(text, text, text, text, text, text, text), public.site_stat_hit(text, text, text), public.site_stats_summary(integer), public.cms_actor_emails(), public.chat_leads_expire() from public, anon, authenticated;
grant execute on function public.chat_lead_create(text, text, text, text, text, text, text), public.site_stat_hit(text, text, text) to anon, authenticated;
grant execute on function public.site_stats_summary(integer), public.cms_actor_emails() to authenticated;

-- 19:30 UTC = 02:30 giờ Việt Nam, hằng ngày.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('tonphuc-chat-leads-90-days', '30 19 * * *', 'select public.chat_leads_expire()');
