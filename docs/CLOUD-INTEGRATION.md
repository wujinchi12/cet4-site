# 云端集成设计：LeanCloud 用户层

目标：把老站 FastAPI + Postgres 的用户体系，迁移到 LeanCloud 国内版（免费开发版）浏览器直连方案。

## 架构

```
浏览器（Astro 静态站）
 ├── 内容层：words.json（4413 词，已迁移）、exams PDF（30 份，已迁移）
 ├── 逻辑层：spaced.js（间隔重复，移植自老站）、quiz.js（出题器，移植自老站）
 └── 用户层：cloud.js（LeanCloud SDK，浏览器直连）
               ├── _User 账号
               ├── Progress 学习进度
               ├── Favorite 收藏
               ├── Score 排行榜
               └── WrongBook 错题本（可由 Progress 派生，另建表保存答题细节）
```

无自建服务器：认证、存储、查询全部由 LeanCloud 完成。

## 数据表映射（老库 → LeanCloud Class）

| 老库表 | 关键字段 | LeanCloud Class | 说明 |
|---|---|---|---|
| users | username, email, password_hash(bcrypt) | `_User` | 密码迁移见下文"账号迁移" |
| user_progress | user_id, word_id, status, correct_count, wrong_count, next_review_at, last_reviewed_at | `Progress` | user=Pointer<_User>，word=字符串（词本身，不依赖词库 id 顺序） |
| favorite_words | user_id, word_id | `Favorite` | user, word |
| wrong_answer_book | user_id, word_id, user_answer, correct_answer, quiz_type, reviewed | `WrongBook` | user, word, userAnswer, correctAnswer, quizType, reviewed |
| quiz_history | user_id, score_percent, total_questions, correct_count, time_spent | `QuizHistory` | user, scorePercent, total, correctCount, timeSpent, createdAt |
| exam_history | user_id, paper_id, score... | `ExamHistory` | 可选，迁移后保留记录 |
| words | 词库 | 不入库 | 新站用 `words.json`（静态内容），进度按 word 字符串关联 |
| exam_papers/questions | 模拟题 | 不入库 | 由 `seed_exams.py` 模板重新生成逻辑移植到前端 |

## 业务逻辑移植（已完成，见 src/lib/）

| 老站模块 | 新站文件 | 说明 |
|---|---|---|
| spaced_repetition.py | `src/lib/spaced.js` | 状态机 new→learning→mastered，答对+1/答错打回，与原逻辑逐行一致 |
| quiz_generator.py | `src/lib/quiz.js` | 选择/填空/配对三种题型 + 判分，浏览器端生成（原服务端逻辑一致） |
| progress.py / leaderboard.py 语义 | `src/lib/cloud.js` | 进度汇总、到期复习、最弱词、排行榜查询接口 |

## 账号迁移（重点）

LeanCloud `_User` 无法直接导入 bcrypt 哈希（它管理自己的密码字段）。方案：

1. 导出老库 `users`（含 bcrypt hash）
2. 导入 `_User`：username/email 原样；密码设为随机串；在 `LegacyUser` 表存 { email, bcryptHash }
3. 登录页增加"旧账号迁移"流程：用户输老密码 → 前端用 `bcryptjs` 对照 `LegacyUser.bcryptHash` 验证（bcrypt 验签可在浏览器完成，无需服务器）→ 通过后提示设置新密码 → 更新 `_User` 密码 → 删除 LegacyUser 记录
4. 未走迁移流程的旧用户：提示"使用原密码登录并按提示重置"

> 如果导出后发现用户量很小（<50），也可人工通知重置，流程更简单。

## 排行榜

老站口径：按用户 quiz_history 的 `avg(score_percent)` 排名。
新方案：客户端出题判分后调用 `submitScore(total)` 写入 `Score`（user, username, total 取历史最高）；
页面读取 `Score` 按 total 降序。若日活变大，再改云函数定时聚合（避免客户端写放大）。

## 接入步骤（待用户数据导出后执行）

1. 注册 LeanCloud 国内版（实名认证）→ 创建应用 → 记下 AppID/AppKey/ServerURL
2. 建 Class：Progress / Favorite / Score / WrongBook / QuizHistory（权限：仅登录用户读写自己的记录）
3. 配置前端环境变量：`PUBLIC_LC_APP_ID` / `PUBLIC_LC_APP_KEY` / `PUBLIC_LC_SERVER_URL`（构建时注入）
4. `login.astro` 接 `cloud.js` 真实登录；`practice.astro` 的进度/收藏改走云端（离线先写 localStorage，联网后 `pushProgress`）
5. 新增：排行榜页、错题本页（云端版）、测验页（quiz.js）
6. Android（Capacitor 8）复用老站 `frontend/android` 目录，webDir 指向新站 dist

## 安全默认项

- Class 默认 ACL：仅创建者可读写（LeanCloud 控制台配置）
- 前端只用 AppKey（公开），绝不用 MasterKey
- 本地 localStorage 数据 = 云端数据的离线缓冲，冲突以云端为准（拉取合并）
- `db-dump/` 目录已 gitignore，导出文件绝不上库
