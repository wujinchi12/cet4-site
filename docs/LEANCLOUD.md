# 用户层设计：LeanCloud 接入计划

CET-4 备考站的用户系统（账号/进度/错题本/收藏/排名）将使用 **LeanCloud 国内版**（免费开发版）。
浏览器 SDK 直连，**不运行任何自建服务器**。

## 为什么是 LeanCloud

- 国内节点：学生访问快、稳定
- 免费开发版：个人学习站规模绰绰有余（有每日 API 调用限额，见[官方价格页](https://www.leancloud.cn/pricing/)）
- 自带账号系统（邮箱注册/登录）、数据存储、查询、云函数
- 实名认证即可开通（用户已确认愿意）

> ⚠️ 注意：LeanCloud 的 [LiveQuery 已开始收费](https://leancloudblog.com/livequery-cong-8-yue-1-ri-qi-kai-shi-shou-fei/)、[对象存储空间 4 月起计费](https://leancloudblog.com/4-yue-1-ri-qi-shu-ju-cun-chu-fu-wu-jiang-zeng-jia-dui-xiang-cun-chu-kong-jian-de-shou-fei-xiang-mu/)。
> 我们的数据都是小体积文本（单词进度/错题/收藏），完全避开这些收费项。

## 数据表设计（Class）

### 1. `_User`（LeanCloud 内置）
- 邮箱 + 密码注册登录（SDK 自带）

### 2. `Progress` 学习进度
| 字段 | 类型 | 说明 |
|---|---|---|
| user | Pointer<_User> | 所属用户 |
| word | String | 单词（与 `words.json` 的 word 对应） |
| status | String | `known` / `unknown` |
| updatedAt | Date | 自动维护 |

查询：按 user 查全部进度 → 与本地词库对比出掌握率。
本地备份：当前 localStorage 数据（`cet4:progress`）在首次登录后合并上传。

### 3. `WrongBook` 错题本
| 字段 | 类型 | 说明 |
|---|---|---|
| user | Pointer<_User> | 所属用户 |
| word | String | 单词 |
| wrongCount | Number | 累计答错次数 |
| lastWrongAt | Date | 最近答错时间 |

查询：按 user + wrongCount 降序 → "待复习"列表。

### 4. `Favorite` 收藏库
| 字段 | 类型 | 说明 |
|---|---|---|
| user | Pointer<_User> | 所属用户 |
| word | String | 单词 |
| createdAt | Date | 自动维护 |

### 5. `Score` 排名（每日快照或实时累加）
| 字段 | 类型 | 说明 |
|---|---|---|
| user | Pointer<_User> | 所属用户 |
| date | String | 日期 `YYYY-MM-DD` |
| learned | Number | 当日新掌握单词数 |
| total | Number | 累计掌握单词数 |

排名实现：云函数查询 `Score` 按 `total` 降序取前 N，或按 `date` 出日榜。
（排行榜属于"写放大"场景，若日活增长，可改为云函数定时聚合，避免每次查询扫全表。）

## 前端接入步骤（待老站数据摸底后执行）

1. 在 LeanCloud 控制台创建应用（国内版），记录 `AppID` / `AppKey` / `ServerURL`
2. `npm i leancloud-storage`
3. 封装 `src/lib/cloud.ts`：
   - 初始化 SDK
   - `login(email, password)` / `register(email, password)`
   - `pushProgress(progress)` 增量上传
   - `fetchProgress()` 拉取并合并 localStorage
   - 错题/收藏/排名的增删查
4. `src/pages/login.astro` 接入真实登录；Header 显示当前用户
5. `practice.astro` 的"认识/不认识"改为云端记录（离线时先写 localStorage，联网后同步）
6. `stats.astro` 展示云端统计；新增"错题本"与"收藏"页面；首页新增"排行榜"

## 安全默认项

- 所有 Class 的写入权限：仅登录用户可写自己的记录（LeanCloud ACL）
- AppKey 只在前端使用 `AppID`/`AppKey`（JS SDK 标准用法）；不用 MasterKey
- 云函数校验 `request.user` 与记录归属一致

## 迁移自旧站的数据

- 旧站若存了用户进度/错题/收藏：摸底后按 `user` 维度批量导入对应 Class
- 旧站无用户数据：则从零开始，用户重新注册（可在登录页提示）
