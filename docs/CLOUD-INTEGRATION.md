# 云端集成设计：Supabase 用户层

> 2026-08 更新：LeanCloud 已宣布[停止对外提供服务](https://docs.leancloud.cn/sdk/announcements/sunset-announcement)，
> 用户层改由 **Supabase**（免费 Postgres + 内置账号系统）承担。

## 为什么是 Supabase

- 免费版稳定充足：500MB 数据库、5 万月活用户（对 11 个用户绰绰有余）
- **密码存储即 bcrypt**：老站用户的原密码哈希可直接迁移，**老用户无需重置密码**
- 浏览器 SDK 直连（`@supabase/supabase-js`），无自建服务器
- 无需实名认证，注册即用；建议项目区域选 **新加坡**（对中国访问延迟最低）
- 唯一代价：API 在美国/新加坡，国内访问略慢——老站后端本就在美国（Railway/Neon），体验不会变差

## 架构

```
浏览器（Astro 静态站，托管 EdgeOne Pages 国内加速）
 ├── 内容层：words.json（4413 词）、exams PDF（30 份）——已迁移
 ├── 逻辑层：spaced.js（间隔重复）、quiz.js（出题器）——已移植并测试
 └── 用户层：cloud.js（Supabase SDK 浏览器直连）
               ├── auth.users 账号（内置，bcrypt）
               ├── progress 学习进度
               ├── favorites 收藏
               ├── quiz_history 测验记录
               └── scores 排行榜
```

## 表结构与权限（由导入脚本自动生成）

| 表 | 字段 | RLS |
|---|---|---|
| progress | user_id, word, status, correct_count, wrong_count, next_review_at | 仅本人 |
| favorites | user_id, word, created_at | 仅本人 |
| quiz_history | user_id, score_percent, total, correct_count, time_spent, source, completed_at | 仅本人 |
| scores | user_id, username, total, updated_at | 本人可写，所有人可读（排行榜） |

## 账号迁移（重点：原密码直接可用）

1. `db-dump/users.json` 含 passlib bcrypt 哈希（`$2b$...`）
2. `scripts/gen-supabase-import-sql.mjs` 生成 `db-dump/supabase-import.sql`：
   - `auth.users` 插入：email / encrypted_password=原 bcrypt 哈希 / email_confirmed_at=now()
   - `auth.identities` 插入 email 身份记录（GoTrue 登录必需）
   - 业务表 + RLS + 进度/测验/排行数据，全部幂等（on conflict do nothing）
3. 用户在 Supabase 控制台 **SQL Editor** 粘贴执行，一次完成
4. 老用户用原密码登录；万一某账号哈希格式不兼容，可走 Supabase 内置"忘记密码"邮件流程

> ⚠️ 已知坑（已修复）：SQL 直插 `auth.users` 时 `email_change` 等字符串列**必须为 `''` 而非 NULL**，
> 否则 GoTrue 报 `500: Database error querying schema`（详见 [Supabase 官方排障文档](https://supabase.com/docs/guides/troubleshooting/auth-error-500-database-error-querying-schema-eb6b44)）。
> 生成器已内置该修复，且全链路已验证（导入→登录→进度/收藏/排行）。

## 前端接入（已完成，见 src/lib/cloud.js）

- 环境变量：`PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY`（构建时注入）
- 未配置时自动降级本地模式（localStorage），网站功能不受影响
- 注册建议在 Supabase 控制台关闭"邮箱确认"（Authentication → Providers → Email → Confirm email 关掉），
  否则新用户需点邮件链接激活

## 安全默认项

- RLS 强制：所有数据表仅本人可读写（scores 排行榜只读公开）
- 前端只用 anon key（公开安全），Service role key 仅用于本地导入脚本，绝不下发
- 本地 localStorage 为离线缓冲；登录后"同步本地进度"一键上传（upsert 幂等）
