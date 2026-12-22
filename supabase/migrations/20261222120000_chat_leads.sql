-- Chatbox khách (giai đoạn 2): lưu thông tin khách để lại và bộ đếm giới hạn tần suất.
-- Chỉ thêm bảng/hàm mới, không đổi bảng cms_*. Đã duyệt và chạy ngày 22/12/2026.
--
-- Quyền:
--  * Khách (anon) KHÔNG đọc/ghi trực tiếp bảng nào. Chỉ gọi được 2 hàm: chat_rate_hit, chat_submit_lead.
--  * Admin (app_metadata.role = 'admin', hàm cms_is_admin() có sẵn) đọc, đánh dấu đã gọi, xóa lead.
--  * Không có khóa service-role; hàm SECURITY DEFINER tự kiểm tra đầu vào và đặt trần số lượng.

create table public.chat_leads (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 -- Thời hạn lưu mặc định 90 ngày. Hết hạn thì admin xóa bằng nút "Xóa lead hết hạn"; chưa có job tự động.
 expires_at timestamptz not null default now() + interval '90 days',
 name text not null check (char_length(btrim(name)) between 1 and 80),
 phone text not null check (phone ~ '^0[0-9]{9,10}$'),
 message text not null check (char_length(btrim(message)) between 1 and 1000),
 source_path text check (source_path is null or (char_length(source_path) <= 200 and source_path like '/%')),
 status text not null default 'new' check (status in ('new','contacted')),
 contacted_at timestamptz,
 -- Băm IP (HMAC phía máy chủ, không lưu IP thô) để giới hạn mỗi người.
 client_hash text check (client_hash is null or client_hash ~ '^[0-9a-f]{32}$')
);
create index chat_leads_created_idx on public.chat_leads (created_at desc);
create index chat_leads_phone_idx on public.chat_leads (phone, created_at desc);
create index chat_leads_hash_idx on public.chat_leads (client_hash, created_at desc);

create table public.chat_rate (
 key text not null check (key ~ '^(chat|lead):[0-9a-f]{32}$'),
 window_start timestamptz not null,
 hits integer not null default 0,
 primary key (key, window_start)
);
create index chat_rate_window_idx on public.chat_rate (window_start);

alter table public.chat_leads enable row level security;
alter table public.chat_rate enable row level security;
revoke all on public.chat_leads, public.chat_rate from public, anon, authenticated;
grant select, delete on public.chat_leads to authenticated;
grant update (status, contacted_at) on public.chat_leads to authenticated;
create policy chat_leads_admin_read on public.chat_leads for select to authenticated using (public.cms_is_admin());
create policy chat_leads_admin_update on public.chat_leads for update to authenticated using (public.cms_is_admin()) with check (public.cms_is_admin());
create policy chat_leads_admin_delete on public.chat_leads for delete to authenticated using (public.cms_is_admin());
-- chat_rate: bật RLS và không có policy nào, chỉ hàm bên dưới chạm tới.

-- Tăng bộ đếm một cửa sổ thời gian; trả true nếu còn trong hạn mức.
create or replace function public.chat_rate_hit(p_key text, p_window_seconds integer, p_limit integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
 v_start timestamptz;
 v_hits integer;
begin
 if p_key is null or p_key !~ '^(chat|lead):[0-9a-f]{32}$' then raise exception 'Khóa không hợp lệ' using errcode = '22023'; end if;
 if p_window_seconds is null or p_window_seconds not between 10 and 86400 then raise exception 'Cửa sổ không hợp lệ' using errcode = '22023'; end if;
 if p_limit is null or p_limit not between 1 and 500 then raise exception 'Hạn mức không hợp lệ' using errcode = '22023'; end if;
 v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
 delete from public.chat_rate where window_start < now() - interval '2 days';
 insert into public.chat_rate as r (key, window_start, hits) values (p_key, v_start, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;
 return v_hits <= p_limit;
end $$;

-- Lưu lead khách để lại. Trả 'ok' | 'duplicate' | 'rate_limited' | 'invalid'.
create or replace function public.chat_submit_lead(p_name text, p_phone text, p_message text, p_path text, p_hash text, p_website text)
returns text language plpgsql security definer set search_path = '' as $$
declare
 v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
 -- Ô ẩn "website" (honeypot): người thật để trống. Trả 'ok' để bot không biết bị chặn.
 if coalesce(btrim(p_website), '') <> '' then return 'ok'; end if;
 if v_phone ~ '^84[0-9]{9,10}$' then v_phone := '0' || substr(v_phone, 3); end if;
 if v_phone !~ '^0[0-9]{9,10}$'
  or char_length(btrim(coalesce(p_name, ''))) not between 1 and 80
  or char_length(btrim(coalesce(p_message, ''))) not between 1 and 1000
  or (p_hash is not null and p_hash !~ '^[0-9a-f]{32}$')
  or (p_path is not null and (char_length(p_path) > 200 or p_path not like '/%')) then
  return 'invalid';
 end if;
 -- Trần toàn hệ thống (chống làm tràn bảng) và theo từng người.
 if (select count(*) from public.chat_leads where created_at > now() - interval '1 hour') >= 60 then return 'rate_limited'; end if;
 if p_hash is not null and (select count(*) from public.chat_leads where client_hash = p_hash and created_at > now() - interval '1 hour') >= 3 then return 'rate_limited'; end if;
 if exists (select 1 from public.chat_leads where phone = v_phone and created_at > now() - interval '10 minutes') then return 'duplicate'; end if;
 insert into public.chat_leads (name, phone, message, source_path, client_hash)
  values (btrim(p_name), v_phone, btrim(p_message), p_path, p_hash);
 return 'ok';
end $$;

-- Admin: xóa lead đã hết hạn lưu. Trả số dòng đã xóa.
create or replace function public.chat_leads_purge_expired()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
 if not public.cms_is_admin() then raise exception 'Không có quyền quản trị' using errcode = '42501'; end if;
 delete from public.chat_leads where expires_at < now();
 get diagnostics v_count = row_count;
 return v_count;
end $$;

revoke all on function public.chat_rate_hit(text, integer, integer), public.chat_submit_lead(text, text, text, text, text, text), public.chat_leads_purge_expired() from public, anon, authenticated;
grant execute on function public.chat_rate_hit(text, integer, integer), public.chat_submit_lead(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.chat_leads_purge_expired() to authenticated;
