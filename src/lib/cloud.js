// 用户层：Supabase（免费 Postgres + 内置账号系统）接入层
// - 未配置 URL/anonKey 时自动降级为本地模式（localStorage），网站照常可用
// - 配置后：注册/登录/进度同步/收藏/排行榜全部走云端
// 配置方式：环境变量 PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY
import { createClient } from '@supabase/supabase-js';

const PROGRESS_KEY = 'cet4:progress';
const FAV_KEY = 'cet4:favorites';

let supabase = null;
let inited = false;

const storage = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || '{}');
    } catch {
      return {};
    }
  },
  set(k, v) {
    localStorage.setItem(k, JSON.stringify(v));
  },
};

export function isCloudReady() {
  return inited;
}

/** 初始化（登录页/排行榜页调用；无配置时静默返回 false） */
export async function initCloud({ url, anonKey } = {}) {
  if (!url || !anonKey) return false;
  supabase = createClient(url, anonKey);
  inited = true;
  return true;
}

// ---------- 本地数据工具（云端同步的本地缓冲） ----------
export const loadLocalProgress = () => storage.get(PROGRESS_KEY);
export const saveLocalProgress = (p) => storage.set(PROGRESS_KEY, p);
export const loadLocalFavorites = () => storage.get(FAV_KEY);
export const saveLocalFavorites = (f) => storage.set(FAV_KEY, f);

// ---------- 账号 ----------
export async function register({ email, username, password }) {
  if (!inited) return { ok: false, reason: 'cloud-not-ready' };
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username } },
  });
  if (error) return { ok: false, reason: error.message };
  return { ok: true, user: { email: data.user?.email, username } };
}

export async function login(email, password) {
  if (!inited) return { ok: false, reason: 'cloud-not-ready' };
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, reason: error.message };
  const meta = data.user?.user_metadata || {};
  return {
    ok: true,
    user: { email: data.user?.email, username: meta.username || email.split('@')[0] },
  };
}

export async function logout() {
  if (inited && supabase) await supabase.auth.signOut();
}

export async function getUser() {
  if (!inited || !supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return null;
  const meta = data.user.user_metadata || {};
  return { email: data.user.email, username: meta.username || data.user.email?.split('@')[0] };
}

// ---------- 进度同步（progress 表：user_id/word/status/correct_count/wrong_count/next_review_at） ----------
export async function pushProgress(localProgress) {
  if (!inited || !supabase) return { ok: false, reason: 'not-logged-in' };
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return { ok: false, reason: 'not-logged-in' };
  const rows = Object.entries(localProgress).map(([word, v]) => ({
    user_id: uid,
    word,
    status: v.status || 'new',
    correct_count: v.correctCount || 0,
    wrong_count: v.wrongCount || 0,
    next_review_at: v.nextReviewAt || null,
  }));
  if (!rows.length) return { ok: true, count: 0 };
  const { error } = await supabase.from('progress').upsert(rows, { onConflict: 'user_id,word' });
  if (error) return { ok: false, reason: error.message };
  return { ok: true, count: rows.length };
}

export async function pullProgress() {
  if (!inited || !supabase) return {};
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return {};
  const { data } = await supabase
    .from('progress')
    .select('word,status,correct_count,wrong_count,next_review_at')
    .eq('user_id', auth.user.id)
    .limit(1000);
  const out = {};
  (data || []).forEach((r) => {
    out[r.word] = {
      status: r.status,
      correctCount: r.correct_count,
      wrongCount: r.wrong_count,
      nextReviewAt: r.next_review_at,
    };
  });
  return out;
}

// ---------- 收藏（favorites 表） ----------
export async function fetchFavorites() {
  if (!inited || !supabase) return [];
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];
  const { data } = await supabase.from('favorites').select('word').eq('user_id', auth.user.id);
  return (data || []).map((r) => r.word);
}

export async function addFavorite(word) {
  if (!inited || !supabase) return { ok: false, reason: 'not-logged-in' };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, reason: 'not-logged-in' };
  const { error } = await supabase.from('favorites').upsert({ user_id: auth.user.id, word });
  if (error) return { ok: false, reason: error.message };
  return { ok: true };
}

export async function removeFavorite(word) {
  if (!inited || !supabase) return { ok: false, reason: 'not-logged-in' };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, reason: 'not-logged-in' };
  const { error } = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', auth.user.id)
    .eq('word', word);
  if (error) return { ok: false, reason: error.message };
  return { ok: true };
}

// ---------- 排行榜（scores 表，取历史最高分） ----------
export async function fetchLeaderboard(limit = 50) {
  if (!inited || !supabase) return [];
  const { data } = await supabase
    .from('scores')
    .select('username,total')
    .order('total', { ascending: false })
    .limit(limit);
  return (data || []).map((r, i) => ({ rank: i + 1, username: r.username, total: r.total }));
}

export async function submitScore(total) {
  if (!inited || !supabase) return { ok: false, reason: 'not-logged-in' };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, reason: 'not-logged-in' };
  const { data: existing } = await supabase
    .from('scores')
    .select('total')
    .eq('user_id', auth.user.id)
    .maybeSingle();
  const best = Math.max(existing?.total || 0, total);
  const { error } = await supabase
    .from('scores')
    .upsert({
      user_id: auth.user.id,
      username: auth.user.user_metadata?.username || auth.user.email?.split('@')[0],
      total: best,
    });
  if (error) return { ok: false, reason: error.message };
  return { ok: true };
}
