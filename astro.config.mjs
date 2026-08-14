// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // 部署后网站的实际地址（发布前改成你自己的，如 https://你的用户名.github.io）
  site: 'https://your-username.github.io',

  // 注意：只有当你的 GitHub 仓库名是「用户名.github.io」时 base 保持 '/' 即可。
  // 如果仓库叫别的名字（如 my-website），部署后的地址会是
  // https://用户名.github.io/my-website/，此时必须把 base 改成 '/my-website/'，
  // 否则样式和链接会 404。
  base: '/',
});
