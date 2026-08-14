const r = await fetch('https://edgeone.cloud.tencent.com/pages/document/162936949996421120', {
  headers: { 'User-Agent': 'Mozilla/5.0' },
});
const t = await r.text();
const links = [...t.matchAll(/href="([^"]+)"[^>]*>([^<]{1,30})<\/a>/g)].map((m) => [m[2].trim(), m[1]]);
const targets = ['管理部署', '域名管理', '自定义域名', '部署概览'];
const seen = new Set();
links
  .filter(([txt]) => targets.some((t2) => txt.includes(t2)))
  .forEach(([txt, href]) => {
    if (!seen.has(href)) {
      seen.add(href);
      console.log(txt, '=>', href);
    }
  });
