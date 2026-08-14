// 用 Astro 编译器原生绑定（NAPI，无子进程）对所有 .astro 文件做语法编译检查
import { compileAstroSync } from '@astrojs/compiler-binding';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

function walk(dir, out = []) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) walk(p, out);
    else if (name.name.endsWith('.astro')) out.push(p);
  }
  return out;
}

const files = walk('src');
let fail = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  try {
    const res = compileAstroSync(src, { filename: f });
    const diags = res.diagnostics || [];
    const errs = diags.filter((d) => d.severity === 1); // 1 = error
    if (errs.length) {
      fail++;
      console.log('FAIL', f, errs.map((e) => e.message).join('; '));
    } else {
      console.log('OK  ', f);
    }
  } catch (e) {
    fail++;
    console.log('FAIL', f, String(e.message).split('\n')[0]);
  }
}
console.log(fail === 0 ? `全部通过：${files.length} 个 .astro 文件` : `失败数: ${fail}`);
process.exit(fail ? 1 : 0);
