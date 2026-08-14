// 用户层：LeanCloud（国内版免费 BaaS）接入层
// - 未配置 AppID/AppKey 时自动降级为本地模式（localStorage），网站照常可用
// - 配置后：注册/登录/进度同步/收藏/排行榜全部走云端
// 配置方式：astro.config 或环境变量 PUBLIC_LC_APP_ID / PUBLIC_LC_APP_KEY / PUBLIC_LC_SERVER_URL

const PROGRESS_KEY = 'cet4:progress';
const FAV_KEY = 'cet4:favorites';

let AV = null;
let inited = false;
let currentUser = null;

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

/** 初始化（在 login 页或入口调用；无配置时静默返回 false） */
export async function initCloud({ appId, appKey, serverURL } = {}) {
  if (!appId || !appKey) return false;
  const mod = await import('leancloud-storage');
  AV = mod.default ?? mod;
  AV.init({ appId, appKey, serverURL });
  inited = true;
  try {
    currentUser = AV.User.current();
  } catch {
    currentUser = null;
  }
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
  const user = new AV.User();
  user.setUsername(username || email);
  user.setEmail(email);
  user.setPassword(password);
  try {
    currentUser = await user.signUp();
    return { ok: true, user: { username: currentUser.getUsername(), email: currentUser.getEmail() } };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
}

export async function login(email, password) {
  if (!inited) return { ok: false, reason: 'cloud-not-ready' };
  try {
    currentUser = await AV.User.logIn(email, password);
    return { ok: true, user: { username: currentUser.getUsername(), email: currentUser.getEmail() } };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
}

export async function logout() {
  if (inited && AV) {
    try {
      await AV.User.logOut();
    } catch {
      /* ignore */
    }
  }
  currentUser = null;
}

export function getUser() {
  return currentUser
    ? { username: currentUser.getUsername(), email: currentUser.getEmail() }
    : null;
}

// ---------- 进度同步（Progress Class） ----------
// 字段：user(Pointer) / word / status / correctCount / wrongCount / nextReviewAt
export async function pushProgress(localProgress) {
  if (!inited || !currentUser) return { ok: false, reason: 'not-logged-in' };
  const entries = Object.entries(localProgress).map(([word, v]) => ({ word, ...v }));
  const query = new AV.Query('Progress');
  query.equalTo('user', currentUser);
  const existing = await query.find();
  const map = new Map(existing.map((o) => [o.get('word'), o]));
  const batch = [];
  for (const e of entries) {
    const obj = map.get(e.word) ?? new AV.Object('Progress');
    if (!obj.id) obj.set('user', currentUser);
    obj.set('word', e.word);
    obj.set('status', e.status || 'new');
    obj.set('correctCount', e.correctCount || 0);
    obj.set('wrongCount', e.wrongCount || 0);
    if (e.nextReviewAt) obj.set('nextReviewAt', e.nextReviewAt);
    batch.push(obj);
  }
  try {
    await AV.Object.saveAll(batch);
    return { ok: true, count: batch.length };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
}

export async function pullProgress() {
  if (!inited || !currentUser) return {};
  const q = new AV.Query('Progress');
  q.equalTo('user', currentUser);
  q.limit(1000);
  const rows = await q.find();
  const out = {};
  rows.forEach((o) => {
    out[o.get('word')] = {
      status: o.get('status'),
      correctCount: o.get('correctCount'),
      wrongCount: o.get('wrongCount'),
      nextReviewAt: o.get('nextReviewAt'),
    };
  });
  return out;
}

// ---------- 收藏（Favorite Class） ----------
async function favoriteQuery() {
  const q = new AV.Query('Favorite');
  q.equalTo('user', currentUser);
  return q;
}

export async function fetchFavorites() {
  if (!inited || !currentUser) return [];
  const rows = await (await favoriteQuery()).find();
  return rows.map((o) => o.get('word'));
}

export async function addFavorite(word) {
  if (!inited || !currentUser) return { ok: false, reason: 'not-logged-in' };
  const obj = new AV.Object('Favorite');
  obj.set('user', currentUser);
  obj.set('word', word);
  try {
    await obj.save();
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
}

export async function removeFavorite(word) {
  if (!inited || !currentUser) return { ok: false, reason: 'not-logged-in' };
  const rows = await (await favoriteQuery()).equalTo('word', word).find();
  try {
    await AV.Object.destroyAll(rows);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
}

// ---------- 排行榜（Score Class，聚合数据由客户端写入/云函数兜底） ----------
export async function fetchLeaderboard(limit = 50) {
  if (!inited) return [];
  const q = new AV.Query('Score');
  q.descending('total');
  q.limit(limit);
  const rows = await q.find();
  return rows.map((o, i) => ({
    rank: i + 1,
    username: o.get('username'),
    total: o.get('total'),
  }));
}

export async function submitScore(total) {
  if (!inited || !currentUser) return { ok: false, reason: 'not-logged-in' };
  const q = new AV.Query('Score');
  q.equalTo('user', currentUser);
  let obj = (await q.find())[0] ?? new AV.Object('Score');
  if (!obj.id) obj.set('user', currentUser);
  obj.set('username', currentUser.getUsername());
  obj.set('total', Math.max(obj.get('total') || 0, total));
  try {
    await obj.save();
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
}
