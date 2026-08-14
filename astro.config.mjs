// @ts-check
import { defineConfig } from 'astro/config';

// 部署平台通过环境变量控制站点地址与基础路径：
// - EdgeOne Pages（默认）：不设置 BASE_PATH → site=https://xxx.edgeone.app，base='/'
// - GitHub Pages 项目页：设置 BASE_PATH=/cet4-site/ → base 自动生效
// - GitHub Pages 用户站（用户名.github.io）：设置 BASE_PATH=/ 
const basePath = process.env.BASE_PATH || '/';
const siteUrl = process.env.SITE_URL || 'https://your-username.github.io';

// https://astro.build/config
export default defineConfig({
  site: siteUrl,
  base: basePath,
});
