# 我的网站（Astro + GitHub Pages，零成本方案）

一个功能型网站的起步骨架：首页 + 功能卡片 + 行动号召 + 自动部署流水线。
**托管免费、HTTPS 免费、无广告**，你只需要一个免费的 GitHub 账号。

> 📌 状态：已改造为 **CET-4 备考站**（词汇/真题/听力/统计/登录模块）。
> 正在从旧版架构（Railway + GitHub 文件箱）迁移数据，摸底手册见 [docs/MIGRATION.md](docs/MIGRATION.md)。

## 技术栈

- [Astro](https://astro.build)（静态站点生成器，基于 Node.js）
- GitHub Actions 自动构建部署
- 托管在 GitHub Pages（免费）

## 项目结构

```
website/
├── .github/workflows/deploy.yml   # 自动部署流水线（已配好，不用动）
├── public/favicon.svg             # 网站图标
├── src/
│   ├── components/                # 页面组件（头部/首屏/功能/号召/页脚）
│   │   ├── Header.astro
│   │   ├── Hero.astro
│   │   ├── Features.astro
│   │   ├── CTA.astro
│   │   └── Footer.astro
│   ├── layouts/Base.astro         # 页面公共框架（标题、描述、图标）
│   ├── pages/index.astro          # 首页
│   ├── pages/404.astro            # 404 页面
│   └── styles/global.css          # 全部样式
├── astro.config.mjs               # Astro 配置（站点地址、base 路径）
├── package.json
└── tsconfig.json
```

## 本地预览（改内容前先看效果）

前置要求：安装 [Node.js](https://nodejs.org)（18.17 以上）。

```bash
npm install     # 第一次只需要执行一次
npm run dev     # 启动本地开发服务器
```

浏览器打开 http://localhost:4321 即可预览，改文件会自动刷新。

## 部署上线（约 5 分钟，全程免费）

1. **注册 GitHub 账号**（免费）：https://github.com/signup
2. **新建仓库**，仓库名必须是 `你的用户名.github.io`（例如 `zhangsan.github.io`），
   选 Public，不要勾选 README（保持空仓库）。
3. 在项目目录执行：

   ```bash
   git remote add origin https://github.com/你的用户名/你的用户名.github.io.git
   git push -u origin main
   ```

4. 打开仓库页面 → **Settings** → **Pages** → Source 选择 **GitHub Actions**。
5. 回到仓库的 **Actions** 标签页，等绿色的 ✓（约 1 分钟）。
6. 打开 https://你的用户名.github.io —— 网站上线了！

> 之后每次修改并推送（`git add .` → `git commit -m "说明"` → `git push`），
> 网站都会自动重新部署，不需要任何手动操作。

## 日常更新内容

所有内容都在 `src/` 里，直接改对应的 `.astro` 文件（里面都是普通 HTML 加一点中文注释）。
- 改标题/副标题/按钮文字：`src/components/Hero.astro`
- 改功能卡片：`src/components/Features.astro`
- 改联系方式：`src/components/CTA.astro`
- 改网站名：`src/components/Header.astro` 和 `src/components/Footer.astro`
- 改整体颜色：`src/styles/global.css` 顶部的 `--accent` 等变量

## 自定义域名（可选，唯一可能要花钱的地方）

想用自己域名时：域名约 ¥50–70/年（如阿里云、腾讯云、Namecheap）。
步骤：
1. 把 `astro.config.mjs` 里的 `site` 改成你的域名。
2. 仓库 **Settings → Pages → Custom domain** 填入你的域名。
3. 在域名服务商处添加一条 CNAME 记录，指向 `你的用户名.github.io`。

## 常见问题

**Q：网站样式全乱了 / 图片 404？**
A：仓库名不是 `用户名.github.io` 时，必须把 `astro.config.mjs` 里的
`base` 改成 `'/仓库名/'`，否则资源路径会错。

**Q：Actions 部署失败？**
A：点进 Actions 的红色任务查看日志；最常见原因是 `package-lock.json`
没提交（`npm ci` 需要它）。

**Q：我想加博客 / 更多页面？**
A：在 `src/pages/` 里新建 `.astro` 文件就是新页面；博客功能参考
Astro 官方文档 https://docs.astro.build

## 成本总结

| 项目 | 费用 |
|---|---|
| GitHub 账号 | 免费 |
| GitHub Pages 托管 + HTTPS | 免费 |
| 自动部署（Actions） | 免费（个人公开仓库额度足够） |
| 自定义域名 | 可选，约 ¥50–70/年 |
