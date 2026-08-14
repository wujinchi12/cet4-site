// 从 Postgres（Railway/Neon）导出全部业务表为 JSON —— 用户数据迁移第 1 步
// 用法：node --use-system-ca scripts/dump-pg.mjs "postgres://用户名:密码@主机:端口/库名"
// 输出到 db-dump/ 目录（该目录已 gitignore，含敏感用户数据）
import pg from 'pg';
import { writeFile, mkdir } from 'node:fs/promises';

const url = process.argv[2];
if (!url) {
  console.error('用法: node scripts/dump-pg.mjs "DATABASE_URL"');
  process.exit(1);
}

const TABLES = [
  'users',
  'words',
  'user_progress',
  'wrong_answer_book',
  'favorite_words',
  'quiz_history',
  'exam_history',
  'exam_papers',
  'exam_questions',
  'feedback',
];

await mkdir('db-dump', { recursive: true });
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
console.log('已连接数据库');

for (const t of TABLES) {
  try {
    const { rows } = await client.query(`SELECT * FROM "${t}"`);
    await writeFile(`db-dump/${t}.json`, JSON.stringify(rows, null, 2), 'utf8');
    console.log(`${t}: ${rows.length} 行`);
  } catch (e) {
    console.log(`${t}: 跳过（${String(e.message).split('\n')[0]}）`);
  }
}

await client.end();
console.log('导出完成，文件在 db-dump/ 目录');
