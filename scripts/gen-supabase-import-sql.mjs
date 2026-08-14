// 从 db-dump/ 生成 Supabase 导入 SQL（表结构 + RLS + 老用户原密码迁移 + 业务数据）
// 用法：node scripts/gen-supabase-import-sql.mjs
// 输出：db-dump/supabase-import.sql（在 Supabase 控制台 SQL Editor 里整体粘贴执行）
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (f) => JSON.parse(readFileSync(`db-dump/${f}.json`, 'utf8'));
const users = read('users');
const progressRows = read('user_progress');
const quizHistory = read('quiz_history');
const dbWords = read('words');

const wordById = new Map(dbWords.map((w) => [w.id, w.english]));

// 老用户 id -> 确定性 UUID（保证可重复导入、幂等）
const uuidOf = (oldId) => {
  const h = createHash('md5').update('cet4-old-user-' + oldId).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h.slice(16, 17), 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const esc = (s) => String(s ?? '').replace(/'/g, "''");

const sql = [];
sql.push('-- ============================================================');
sql.push('-- CET-4 备考站：Supabase 导入脚本（由 db-dump/ 自动生成）');
sql.push('-- 在 Supabase 控制台 → SQL Editor 中整体执行');
sql.push('-- ============================================================');
sql.push('');

// ---------- 1. 业务表 ----------
sql.push('-- 1. 业务表 + RLS');
sql.push(`create table if not exists public.progress (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null,
  status text not null default 'new',
  correct_count int not null default 0,
  wrong_count int not null default 0,
  next_review_at timestamptz,
  unique (user_id, word)
);`);
sql.push(`create table if not exists public.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null,
  created_at timestamptz not null default now(),
  unique (user_id, word)
);`);
sql.push(`create table if not exists public.quiz_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  score_percent numeric,
  total int not null default 0,
  correct_count int not null default 0,
  time_spent int,
  source text,
  completed_at timestamptz
);`);
sql.push(`create table if not exists public.scores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text,
  total int not null default 0,
  updated_at timestamptz not null default now()
);`);
sql.push('');
for (const t of ['progress', 'favorites', 'quiz_history', 'scores']) {
  sql.push(`alter table public.${t} enable row level security;`);
}
sql.push(`create policy "progress_own" on public.progress for all using (auth.uid() = user_id);`);
sql.push(`create policy "favorites_own" on public.favorites for all using (auth.uid() = user_id);`);
sql.push(`create policy "quiz_history_own" on public.quiz_history for all using (auth.uid() = user_id);`);
sql.push(`create policy "scores_own" on public.scores for all using (auth.uid() = user_id);`);
sql.push(`create policy "scores_read" on public.scores for select using (true);`);
sql.push('');
sql.push('-- 1b. 数据 API 角色授权（确保「自动暴露新表」关闭时也可访问）');
sql.push('grant usage on schema public to anon, authenticated;');
for (const t of ['progress', 'favorites', 'quiz_history']) {
  sql.push(`grant select, insert, update, delete on public.${t} to authenticated;`);
  sql.push(`grant usage on sequence public.${t}_id_seq to authenticated;`);
}
sql.push(`grant select, insert, update on public.scores to authenticated;`);
sql.push(`grant select on public.scores to anon;`);
sql.push(`grant usage on sequence public.scores_user_id_seq to authenticated;`);
sql.push('');

// ---------- 2. 老用户（保留原 bcrypt 密码，无需重置） ----------
sql.push('-- 2. 老用户账号（保留原 bcrypt 密码哈希，老密码可直接登录）');
sql.push(`insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new
) values`);
const userValues = users.map((u) => {
  const uid = uuidOf(u.id);
  const email = String(u.email || '').toLowerCase();
  const username = esc(String(u.username || '').replace(/'/g, ''));
  return `('00000000-0000-0000-0000-000000000000', '${uid}', 'authenticated', 'authenticated', '${esc(email)}', '${esc(u.password_hash)}', now(),
  '{"provider":"email","providers":["email"]}', '{"username":"${username}"}', now(), now(), '', '', '')`;
});
sql.push(userValues.join(',\n') + '\non conflict (email) do nothing;');
sql.push('');
sql.push('-- 2b. 登录身份记录（GoTrue 必需）');
sql.push(`insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values`);
const idValues = users.map((u) => {
  const uid = uuidOf(u.id);
  const email = esc(String(u.email || '').toLowerCase());
  return `('${uid}', '${uid}', '${uid}', jsonb_build_object('sub', '${uid}', 'email', '${email}'), 'email', now(), now(), now())`;
});
sql.push(idValues.join(',\n') + '\non conflict (provider_id, provider) do nothing;');
sql.push('');

// ---------- 3. 学习进度 ----------
sql.push('-- 3. 学习进度');
sql.push(`insert into public.progress (user_id, word, status, correct_count, wrong_count, next_review_at) values`);
const pValues = [];
for (const p of progressRows) {
  const word = wordById.get(p.word_id);
  if (!word) continue;
  const uid = uuidOf(p.user_id);
  pValues.push(`('${uid}', '${esc(word)}', '${esc(p.status || 'new')}', ${p.correct_count || 0}, ${p.wrong_count || 0}, ${p.next_review_at ? `'${esc(new Date(p.next_review_at).toISOString())}'` : 'null'})`);
}
if (pValues.length) {
  sql.push(pValues.join(',\n') + '\non conflict (user_id, word) do nothing;');
} else {
  sql.push('-- （无进度数据）');
}
sql.push('');

// ---------- 4. 测验历史 ----------
sql.push('-- 4. 测验历史');
sql.push(`insert into public.quiz_history (user_id, score_percent, total, correct_count, time_spent, source, completed_at) values`);
const qValues = quizHistory.map((q) => {
  const uid = uuidOf(q.user_id);
  return `('${uid}', ${q.score_percent ?? 0}, ${q.total_questions || 0}, ${q.correct_count || 0}, ${q.time_spent ?? 'null'}, ${q.source ? `'${esc(q.source)}'` : 'null'}, ${q.completed_at ? `'${esc(new Date(q.completed_at).toISOString())}'` : 'now()'})`;
});
if (qValues.length) {
  sql.push(qValues.join(',\n') + ';');
} else {
  sql.push('-- （无测验数据）');
}
sql.push('');

// ---------- 5. 排行榜初始分（按测验历史最高分） ----------
sql.push('-- 5. 排行榜初始分（历史最高分）');
sql.push(`insert into public.scores (user_id, username, total, updated_at) values`);
const bestByUser = new Map();
for (const q of quizHistory) {
  const uid = uuidOf(q.user_id);
  const score = Math.round((q.score_percent || 0) * 10) / 10;
  if (!bestByUser.has(uid) || score > bestByUser.get(uid).score) {
    const u = users.find((x) => x.id === q.user_id);
    bestByUser.set(uid, { score, username: u ? esc(String(u.username).replace(/'/g, '')) : 'unknown' });
  }
}
const sValues = [...bestByUser.entries()].map(
  ([uid, v]) => `('${uid}', '${v.username}', ${v.score}, now())`
);
if (sValues.length) {
  sql.push(sValues.join(',\n') + '\non conflict (user_id) do update set total = excluded.total;');
} else {
  sql.push('-- （无数据）');
}
sql.push('');

writeFileSync('db-dump/supabase-import.sql', sql.join('\n'), 'utf8');
console.log(`已生成 db-dump/supabase-import.sql（用户 ${users.length}，进度 ${pValues.length}，测验 ${qValues.length}，排行 ${sValues.length}）`);
