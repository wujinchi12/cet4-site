# 老站数据摸底手册（改造第 1 步）

目标：把老版 CET-4 站（Railway 后端 + GitHub 文件箱）的数据和代码完整摸清，
以便迁移到新架构（静态前端 + 免费 BaaS）。

---

## 一、需要你提供的三样东西

### 1. GitHub 仓库清单

打开 PowerShell，执行：

```powershell
gh auth login
```

- 按提示选：`GitHub.com` → `HTTPS` → 用浏览器登录授权
- 登录后执行：`gh repo list --limit 100`，把输出发给我

> 或者更简单：直接登录 github.com，把你看到的、与 CET-4 网站相关的**仓库名**发给我
> （通常有 2 个：① 网站代码仓库；② 文件箱/数据仓库）。

### 2. Railway 项目信息

登录 https://railway.app → 打开你的 CET-4 项目，告诉我：

- **有几个 Service（服务）？** 各叫什么名字？
- **有没有 Database（数据库）？** 是 Postgres 还是 MySQL？
- 点进 Service → **Variables** 标签，把**变量名列表**告诉我（只要键名，不用发值）

> 这些信息能判断：用户数据到底存在 GitHub 文件箱里，还是 Railway 数据库里。

### 3. 两项确认

| 问题 | 说明 |
|---|---|
| 是否愿意做**腾讯云/LeanCloud 实名认证**？ | 免费，用学生证/身份证即可；这是使用国内免费云服务的必要条件 |
| **域名预算 ¥50–70/年** 可接受吗？ | 不强制的加分项：国内同学访问独立域名体验最好 |

---

## 二、数据导出指南（摸底确认后执行）

### 如果是 GitHub 文件箱存数据

```powershell
git clone https://github.com/你的用户名/数据仓库名.git
```

克隆到本地后，把**目录结构**发我（不用发全部内容），我就能看出数据格式。

### 如果是 Railway Postgres 数据库

```powershell
npm i -g @railway/cli
railway login        # 浏览器授权
railway link         # 选择你的项目
railway run pg_dump -U <用户名> -d <数据库名> -f dump.sql
```

或：在 Railway 后台的 Database → 设置里找导出/备份选项。

> ⚠️ 安全提醒：数据库连接字符串属于敏感信息。如果最终需要发我用于一次性导出，
> 导出完成后请立即在 Railway 上重置该凭据。

---

## 三、字段映射表（导出后由我填写）

| 老站数据 | 新架构位置 | 说明 |
|---|---|---|
| （待填）词库字段 | `src/data/words.json` → `word/phonetic/pos/meaning/example/exampleCn` | 内容层 |
| （待填）真题/听力文件 | `public/` 或 `src/data/` | 内容层 |
| （待填）用户/进度/错题/收藏 | LeanCloud 数据表（Class） | 用户层 |
| （待填）排名逻辑 | LeanCloud 查询/云函数 | 用户层 |

---

## 四、摸底结果（已完成）

### 老站架构（已确认）

| 部分 | 技术 | 部署位置 |
|---|---|---|
| 前端 | Vue 3 + Vite SPA（含 Capacitor Android 打包） | Vercel |
| 后端 | Python FastAPI + SQLAlchemy + gunicorn/uvicorn | Railway |
| 数据库 | SQLite（默认）或 PostgreSQL（代码含 Neon PG 适配） | Railway 环境变量 `DATABASE_URL` 决定 |
| 数据仓库 | GitHub `wujinchi12/cet4-vocab`（public） | 已下载到 `F:\new subject\cet4-vocab-master` |

### 数据现状（已摸清）

| 数据 | 位置 | 状态 |
|---|---|---|
| 词库 | `backend/四级词汇.docx`（4444 段）+ `cet4_phonetics.json`（Anki 音标） | ✅ **已迁移**：4413 词，音标 100%，见 `src/data/words.json` |
| 真题 PDF | `backend/static/exams/`（30+ 份 + index.json） | ✅ **已迁移**：`public/exams/` + 真题/听力页 |
| 用户数据 | Neon PostgreSQL（`passionate-dream` 服务的 `DATABASE_URL`） | ✅ **已导出**到 `db-dump/`（gitignore）：users 11 / user_progress 21 / quiz_history 13 / wrong_answer_book 0 / favorite_words 0 / exam_papers 5 / exam_questions 255 |
| 旧库词表 | words 表：cet4 4420 + cet6 1665 | 备注：cet4 与 docx 基本一致（+7）；cet6 为老站扩展内容，暂不入新站 |

### 下一步：导入 Supabase

> 2026-08 更新：LeanCloud 已宣布停止服务，改用 **Supabase**（免费、无需实名、原密码可直接迁移）。

1. 用户注册 https://supabase.com → 创建项目（区域选 **Singapore**，离中国最近）
2. 在控制台 **SQL Editor** 粘贴执行 `scripts/gen-supabase-import-sql.mjs` 生成的 `db-dump/supabase-import.sql`
   （自动建表 + RLS + 导入 11 个老用户（原密码可用）+ 21 条进度 + 13 条测验 + 排行分）
3. 项目设置 → API 里复制 **Project URL** 和 **anon public key**
4. 新站构建时注入 `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` → 账号系统上线
5. 建议在 Authentication → Providers 里关闭 Email 确认，新用户注册即用

### 下一步：用户数据迁移

导出工具已就绪（`scripts/dump-pg.mjs` + `scripts/EXPORT-DB.md` 操作手册），
只等数据库访问权限（`railway login` → `railway variables` 看 `DATABASE_URL`）。

需要拿到老库数据，方式二选一：
1. **Railway CLI**：`railway login` → `railway link`（项目 id 已在 `.railway/config.json`）→
   `railway variables` 查看 `DATABASE_URL` 指向哪里
2. **后台查看**：Railway → 项目 → Variables 面板，把 `DATABASE_URL` 的值（或它的类型）告诉我

> 若是 Neon Postgres：导出用 `node scripts/dump-pg.mjs "连接串"`（无需安装 pg_dump）；
> 若是 Railway Volume 上的 SQLite：`railway ssh` 进容器执行导出（手册有现成脚本）。
> ⚠️ 连接串属敏感信息，导出完成后建议轮换。

## 五、时间线（当前进度）

- [x] 架构方案确定（静态前端 + LeanCloud BaaS + EdgeOne Pages 托管）
- [x] 新站前端骨架（首页/词汇/练习/真题/听力/统计/登录/错题本/收藏）
- [x] 第 1 步：老站数据摸底（仓库、架构、数据位置全部确认）
- [x] 第 2 步（词库）：4413 词原生词库已迁移
- [x] 第 2 步（真题/听力）：30 份 exams PDF 已迁移
- [x] 第 4 步（本地版功能重建）：测验页（选择/填空/配对）、练习页间隔重复、错题本/收藏/统计（localStorage 版）已上线
- [ ] 第 3 步：用户数据导出（等 railway login）→ 迁入 LeanCloud
- [ ] 第 4 步（云端版）：账号/进度/排行榜接 LeanCloud（cloud.js 已就绪）
- [ ] 第 5 步：部署 EdgeOne Pages + 可选域名，正式上线
