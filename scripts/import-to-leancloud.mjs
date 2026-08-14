// 将 db-dump/ 中的老库数据导入 LeanCloud（一次性迁移脚本，本地运行）
// 用法：
//   node --use-system-ca scripts/import-to-leancloud.mjs <AppID> <AppKey> <MasterKey> <ServerURL>
// ServerURL 国内版形如：https://<AppID前6位小写>.api.lncld.com
// 导入内容：_User（含 LegacyUser 存 bcrypt 旧哈希）、Progress、QuizHistory
import { readFileSync } from 'node:fs';
import AV from 'leancloud-storage';

const [appId, appKey, masterKey, serverURL] = process.argv.slice(2);
if (!appId || !appKey || !masterKey || !serverURL) {
  console.error('用法: node scripts/import-to-leancloud.mjs <AppID> <AppKey> <MasterKey> <ServerURL>');
  process.exit(1);
}

AV.init({ appId, appKey, masterKey, serverURL });
AV.Cloud.useMasterKey(true);

const read = (f) => JSON.parse(readFileSync(`db-dump/${f}.json`, 'utf8'));
const users = read('users');
const dbWords = read('words');
const progress = read('user_progress');
const quizHistory = read('quiz_history');

const wordById = new Map(dbWords.map((w) => [w.id, w.english]));
const randPass = () => 'tmp-' + Math.random().toString(36).slice(2, 10) + '-reset-me';

async function findUser(username, email) {
  const q = new AV.Query('_User');
  q.equalTo('username', username);
  const r = await q.first();
  if (r) return r;
  const q2 = new AV.Query('_User');
  q2.equalTo('email', email);
  return q2.first();
}

// ---------- 1. 导入用户 ----------
console.log('== 导入用户 ==');
const userMap = new Map(); // 老 id -> AV.User
for (const u of users) {
  try {
    let avUser = await findUser(u.username, u.email);
    if (!avUser) {
      const obj = new AV.User();
      obj.setUsername(u.username);
      obj.setEmail(u.email);
      obj.setPassword(randPass());
      avUser = await obj.signUp();
      console.log(`  创建 _User: ${u.username}`);
    } else {
      console.log(`  已存在: ${u.username}`);
    }
    // 存旧 bcrypt 哈希（供"旧密码登录迁移"验证）
    const legacy = new AV.Object('LegacyUser');
    legacy.set('email', u.email);
    legacy.set('username', u.username);
    legacy.set('bcryptHash', u.password_hash);
    legacy.set('user', avUser);
    try {
      await legacy.save();
      console.log(`  LegacyUser 已存: ${u.username}`);
    } catch (e) {
      console.log(`  LegacyUser 跳过（${String(e.message).split('\n')[0]}）`);
    }
    userMap.set(u.id, avUser);
  } catch (e) {
    console.log(`  ✗ ${u.username}: ${String(e.message).split('\n')[0]}`);
  }
}

// ---------- 2. 导入学习进度 ----------
console.log('== 导入学习进度 ==');
let pOk = 0;
for (const p of progress) {
  const avUser = userMap.get(p.user_id);
  if (!avUser) continue;
  const word = wordById.get(p.word_id);
  if (!word) continue;
  try {
    const q = new AV.Query('Progress');
    q.equalTo('user', avUser);
    q.equalTo('word', word);
    if (await q.first()) {
      console.log(`  跳过（已存在）: ${word}`);
      continue;
    }
    const obj = new AV.Object('Progress');
    obj.set('user', avUser);
    obj.set('word', word);
    obj.set('status', p.status || 'new');
    obj.set('correctCount', p.correct_count || 0);
    obj.set('wrongCount', p.wrong_count || 0);
    if (p.next_review_at) obj.set('nextReviewAt', new Date(p.next_review_at).toISOString());
    await obj.save();
    pOk++;
  } catch (e) {
    console.log(`  ✗ ${word}: ${String(e.message).split('\n')[0]}`);
  }
}
console.log(`  进度导入完成：${pOk} 条`);

// ---------- 3. 导入测验历史 ----------
console.log('== 导入测验历史 ==');
let qOk = 0;
for (const h of quizHistory) {
  const avUser = userMap.get(h.user_id);
  if (!avUser) continue;
  try {
    const obj = new AV.Object('QuizHistory');
    obj.set('user', avUser);
    obj.set('scorePercent', Math.round((h.score_percent || 0) * 10) / 10);
    obj.set('total', h.total_questions || 0);
    obj.set('correctCount', h.correct_count || 0);
    if (h.time_spent) obj.set('timeSpent', h.time_spent);
    if (h.source) obj.set('source', h.source);
    if (h.completed_at) obj.set('completedAt', new Date(h.completed_at));
    await obj.save();
    qOk++;
  } catch (e) {
    console.log(`  ✗: ${String(e.message).split('\n')[0]}`);
  }
}
console.log(`  测验历史导入完成：${qOk} 条`);

console.log('\n全部完成。');
