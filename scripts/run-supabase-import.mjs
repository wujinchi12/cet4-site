// 将 db-dump/supabase-import.sql 执行到 Supabase（自动尝试多个连接节点，强制 IPv4）
// 用法：$env:SUPA_REF + $env:SUPA_PASSWORD 后运行
import pg from 'pg';
import { readFileSync } from 'node:fs';

const ref = process.env.SUPA_REF;
const password = process.env.SUPA_PASSWORD;
if (!ref || !password) {
  console.error('缺少 SUPA_REF 或 SUPA_PASSWORD 环境变量');
  process.exit(1);
}

const targets = [
  { host: `db.${ref}.supabase.co`, port: 5432, user: 'postgres' },
  { host: 'aws-0-ap-southeast-1.pooler.supabase.com', port: 6543, user: `postgres.${ref}` },
  { host: 'aws-0-ap-southeast-1.pooler.supabase.com', port: 5432, user: `postgres.${ref}` },
  { host: 'aws-0-us-east-1.pooler.supabase.com', port: 6543, user: `postgres.${ref}` },
  { host: 'aws-0-ap-northeast-1.pooler.supabase.com', port: 6543, user: `postgres.${ref}` },
];

let client = null;
let connected = null;
for (const t of targets) {
  const c = new pg.Client({
    host: t.host,
    port: t.port,
    user: t.user,
    database: 'postgres',
    password,
    ssl: { rejectUnauthorized: false },
    family: 4,
    connectionTimeoutMillis: 12000,
  });
  try {
    await c.connect();
    client = c;
    connected = `${t.user}@${t.host}:${t.port}`;
    console.log('已连接:', connected);
    break;
  } catch (e) {
    console.log('失败:', t.host + ':' + t.port, '-', String(e.message).split('\n')[0]);
  }
}

if (!client) {
  console.error('所有节点均无法连接。可能需要检查密码或改用浏览器 SQL Editor。');
  process.exit(1);
}

const sql = readFileSync('db-dump/supabase-import.sql', 'utf8');
await client.query(sql);
console.log('导入 SQL 执行成功 ✅');

const count = async (t) => {
  const r = await client.query(`select count(*)::int as n from ${t}`);
  return r.rows[0].n;
};
console.log('auth.users:', await count('auth.users'));
console.log('public.progress:', await count('public.progress'));
console.log('public.favorites:', await count('public.favorites'));
console.log('public.quiz_history:', await count('public.quiz_history'));
console.log('public.scores:', await count('public.scores'));

await client.end();
