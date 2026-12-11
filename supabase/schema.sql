-- 같이 공부하기: Supabase SQL Editor에 통째로 붙여 넣고 실행하세요.
-- 모든 데이터를 경로(path)별 JSON 문서로 저장합니다. 예: members/<user id>, plans/<user id>, rooms/<코드>

create table if not exists public.docs (
  path text primary key,
  col text generated always as (split_part(path, '/', 1)) stored,
  doc_id text generated always as (split_part(path, '/', 2)) stored,
  data jsonb not null,
  owner uuid default auth.uid(),
  updated_at timestamptz not null default now()
);

alter table public.docs enable row level security;

-- 로그인한 사람(익명 포함)은 모두 읽을 수 있음 (방 코드는 방을 나누는 용도)
drop policy if exists "docs read" on public.docs;
create policy "docs read" on public.docs for select to authenticated using (true);

-- 내 문서(members/plans/status)는 나만 쓰기
drop policy if exists "own docs insert" on public.docs;
create policy "own docs insert" on public.docs for insert to authenticated
  with check (col in ('members','plans','status') and doc_id = auth.uid()::text);
drop policy if exists "own docs update" on public.docs;
create policy "own docs update" on public.docs for update to authenticated
  using (col in ('members','plans','status') and doc_id = auth.uid()::text)
  with check (col in ('members','plans','status') and doc_id = auth.uid()::text);
drop policy if exists "own docs delete" on public.docs;
create policy "own docs delete" on public.docs for delete to authenticated
  using (col in ('members','plans','status') and doc_id = auth.uid()::text);

-- 방 만들기: 누구나 새 방을 만들 수 있고, 만든 사람만 고칠 수 있음
drop policy if exists "rooms insert" on public.docs;
create policy "rooms insert" on public.docs for insert to authenticated
  with check (col = 'rooms' and data->>'by' = auth.uid()::text);
drop policy if exists "rooms update" on public.docs;
create policy "rooms update" on public.docs for update to authenticated
  using (col = 'rooms' and data->>'by' = auth.uid()::text)
  with check (col = 'rooms' and data->>'by' = auth.uid()::text);

-- 받은 계획함: 방장이 친구에게 보내고, 받은 사람이 지움
drop policy if exists "inbox send" on public.docs;
create policy "inbox send" on public.docs for insert to authenticated
  with check (col = 'inbox' and data->>'from' = auth.uid()::text);
drop policy if exists "inbox resend" on public.docs;
create policy "inbox resend" on public.docs for update to authenticated
  using (col = 'inbox') with check (col = 'inbox' and data->>'from' = auth.uid()::text);
drop policy if exists "inbox clear" on public.docs;
create policy "inbox clear" on public.docs for delete to authenticated
  using (col = 'inbox' and (doc_id = auth.uid()::text or data->>'from' = auth.uid()::text));

grant select, insert, update, delete on table public.docs to authenticated;

-- 실시간으로 친구 상태 받기
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;
