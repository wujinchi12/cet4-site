# 老库导出操作手册（用户数据迁移第 1 步）

目标：把老站数据库里的用户数据（账号/进度/错题/收藏/测验记录）导出到本机 `db-dump/` 目录。

## 第 0 步：登录 Railway

```powershell
railway login
```

浏览器授权后，终端会提示登录成功。

## 第 1 步：关联项目（只需一次）

```powershell
cd F:\new subject\cet4-vocab-master
railway link
```

> 该目录下有 `.railway/config.json`（已含 projectId），通常会自动关联；若提示选择，选你的 CET-4 项目。

## 第 2 步：查看数据库地址

```powershell
railway variables
```

重点看 **`DATABASE_URL`** 的值，判断是哪种数据库：

| 值开头 | 数据库类型 | 走哪条路 |
|---|---|---|
| `postgres://...` 或 `postgresql://...` | PostgreSQL（可能是 Neon） | 方案 A |
| `sqlite:///...` | SQLite（在 Railway 磁盘卷上） | 方案 B |
| 不存在 | 可能没配置或已删除 | 见文末 |

## 方案 A：PostgreSQL（推荐路径）

```powershell
cd F:\new subject\website
node --use-system-ca scripts/dump-pg.mjs "把 DATABASE_URL 的值粘在这里"
```

- 若报 `could not connect`：把 URL 里的 `sslmode=require` 或 `?sslmode=...` 保留即可（脚本已处理 SSL）
- 成功标志：每个表打印 `xxx: N 行`，`db-dump/` 目录出现 JSON 文件
- ⚠️ 导出完成后**立即**在 Railway/Neon 后台轮换该连接串密码

## 方案 B：SQLite（在容器磁盘上）

Railway 上 SQLite 文件在服务的持久卷里，需要进容器执行导出：

```powershell
railway ssh
```

进入容器后执行（数据库文件一般在 `/data/cet4_vocab.db`，若路径不同先用 `ls /data` 找）：

```bash
cd /app/backend
python -c "
import sqlite3, json
con = sqlite3.connect('/data/cet4_vocab.db')
con.row_factory = sqlite3.Row
for t in ['users','words','user_progress','wrong_answer_book','favorite_words','quiz_history','exam_history']:
    try:
        rows = [dict(r) for r in con.execute(f'SELECT * FROM {t}')]
        print(f'=== {t} ===')
        print(json.dumps(rows, ensure_ascii=False, default=str))
    except Exception as e:
        print(f'=== {t}: 跳过 ({e}) ===')
"
```

把终端输出**完整复制**发我（或先存成文件：终端里选中复制即可）。

## 发我什么

1. `railway variables` 的输出（只要**变量名列表**；`DATABASE_URL` 的值只在执行导出命令时需要，导出完可轮换）
2. 方案 A 生成的 `db-dump/` 目录里的文件清单 + 各表行数
3. 或方案 B 的完整终端输出

## 常见情况

- **`DATABASE_URL` 不存在/项目已空**：说明 Railway 免费额度可能已到期、服务被清理。告诉我，我们评估"用户数据已丢失，从零开始"方案（新站已有完整词库和真题，用户重新注册即可，影响有限）。
- **数据库能连但表是空的**：说明老站数据本来就没多少，直接跳过用户数据迁移。
