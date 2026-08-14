# 部署指南：腾讯云 EdgeOne Pages（推荐，国内访问快）

老站的 Vercel/Railway 是海外节点，国内学生访问慢；EdgeOne Pages 是腾讯云的免费静态托管，
国内访问快、自动 HTTPS、免费额度对个人站足够。

## 前置

- 腾讯云账号（需实名认证，免费）→ https://cloud.tencent.com
- 新站代码推到 GitHub（建议新建仓库，如 `cet4-site`）：

```powershell
cd F:\new subject\website
git remote add origin https://github.com/你的用户名/cet4-site.git
git push -u origin main
```

## 部署步骤

1. 打开 [EdgeOne Pages 控制台](https://console.cloud.tencent.com/edgeone/pages)
2. **创建项目** → 选 **GitHub** → 授权并选择 `cet4-site` 仓库
3. 构建配置：
   - 构建命令：`npm ci && npm run build`
   - 输出目录：`dist`
   - **环境变量（关键）**：在项目的 Environment Variables 里添加：
     - `PUBLIC_SUPABASE_URL` = `https://你的项目ref.supabase.co`
     - `PUBLIC_SUPABASE_ANON_KEY` = 你项目里的 anon public key
4. 点击**部署**，等待完成（约 1-2 分钟）
5. 得到默认域名 `xxx.edgeone.app`，打开即是你的网站

## 自动更新

之后每次 `git push`，EdgeOne 自动重新构建部署，无需手动操作。

## 自定义域名（可选，约 ¥50-70/年）

1. 在 EdgeOne Pages 项目设置里绑定你的域名（自动签发免费 HTTPS 证书）
2. 在域名服务商处把域名 CNAME 指向 EdgeOne 提供的记录

## 费用

免费额度（每月请求数/流量对个人学习站绰绰有余）；只有自定义域名花钱。

## 备选方案

- **GitHub Pages**：仓库 Settings → Pages → Source 选 GitHub Actions（仓库已有 `deploy.yml` 流水线）。
  免费但国内访问速度一般。
- 两个都配也行：GitHub Pages 当备份，EdgeOne 当主力。

## 注意

- `astro.config.mjs` 里的 `site` 和 `base` 要根据最终域名调整（部署后用实际地址更新）。
- 手机端：部署后手机浏览器打开网站 → 添加到主屏幕（PWA 已配置）。
