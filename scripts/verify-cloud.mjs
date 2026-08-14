// 验证 Supabase 云端层：老用户探测 + 注册 + 进度读写（RLS）+ 排行榜读取
// 用法：$env:SUPA_URL + $env:SUPA_ANON 后运行
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPA_URL;
const anon = process.env.SUPA_ANON;
if (!url || !anon) {
  console.error('缺少 SUPA_URL 或 SUPA_ANON');
  process.exit(1);
}
const supabase = createClient(url, anon);

// 1. 老用户探测：错误密码应返回 "Invalid login credentials"（说明账号存在且密码校验正常）
const probe = await supabase.auth.signInWithPassword({
  email: '2672891813@qq.com',
  password: 'wrong-password-probe-xyz',
});
console.log('① 老用户探测:', probe.error ? probe.error.message : '?');

// 2. 注册临时测试账号
const email = 'test-' + Date.now() + '@163.com';
const r = await supabase.auth.signUp({ email, password: 'Test1234!' });
if (r.error) {
  console.log('② 注册失败:', r.error.message);
  process.exit(1);
}
console.log('② 注册成功:', r.data.user.email, '| id:', r.data.user.id);

// 2b. SQL 确认邮箱（模拟关闭 Confirm email 后的效果）
if (process.env.SUPA_REF && process.env.SUPA_PASSWORD) {
  const pg = await import('pg');
  const c = new pg.default.Client({
    host: 'aws-0-ap-southeast-1.pooler.supabase.com',
    port: 6543,
    user: 'postgres.' + process.env.SUPA_REF,
    database: 'postgres',
    password: process.env.SUPA_PASSWORD,
    ssl: { rejectUnauthorized: false },
    family: 4,
    connectionTimeoutMillis: 15000,
  });
  await c.connect();
  await c.query(`update auth.users set email_confirmed_at = now(), confirmation_token = '' where email = $1`, [email]);
  await c.end();
  console.log('②b 邮箱已确认');
}
// 2c. 重新登录获取正式会话
const li = await supabase.auth.signInWithPassword({ email, password: 'Test1234!' });
if (li.error) {
  console.log('②c 登录失败:', li.error.message);
  process.exit(1);
}
console.log('②c 登录成功:', li.data.user.email);

// 3. 进度写入 + 读取（RLS 校验）
const uid = r.data.user.id;
const up = await supabase
  .from('progress')
  .upsert(
    { user_id: uid, word: 'abandon', status: 'learning', correct_count: 1, wrong_count: 0, next_review_at: null },
    { onConflict: 'user_id,word' }
  );
console.log('③ 进度写入:', up.error ? '失败 ' + up.error.message : '成功');
const sel = await supabase.from('progress').select('word,status,correct_count').eq('user_id', uid);
console.log('③ 进度读取:', sel.error ? '失败 ' + sel.error.message : JSON.stringify(sel.data));

// 4. 排行榜读取（匿名可读）
const lb = await supabase.from('scores').select('username,total').order('total', { ascending: false }).limit(5);
console.log('④ 排行榜读取:', lb.error ? '失败 ' + lb.error.message : JSON.stringify(lb.data));

// 5. 收藏写入/删除
const fav = await supabase.from('favorites').upsert({ user_id: uid, word: 'ability' });
console.log('⑤ 收藏写入:', fav.error ? '失败 ' + fav.error.message : '成功');

console.log('\n云端链路验证完成。测试账号（可后台删除）:', email);
