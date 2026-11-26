// 20261126-chenweihua：附件链接协议白名单守卫（detail.vue / AnswerItem.vue / AnswerEditor.vue 共用）。
// 为什么需要：fileHref 来自存储、客户端可控（上传回填/接口篡改），Vue 的 :href 绑定不拦截危险协议，
// javascript:/data:/vbscript: 等 URL 一点即执行，属存储型 XSS 汇点。只放行 http:/https: 与站内相对路径；
// 非法协议返回空串，模板据此降级为纯文本文件名（不渲染 <a>）。
export function safeHref(url: string | null | undefined): string {
  const raw = (url ?? '').trim();
  if (!raw) return '';
  // 浏览器解析 URL 时会剔除 Tab/换行等控制字符（"java\tscript:" 仍命中 javascript:），
  // 协议判定必须在剔除控制字符后的副本上做，防绕过；返回值仍是原始 trim 串，不改写合法链接。
  const normalized = Array.from(raw)
    .filter(ch => ch.charCodeAt(0) > 0x20)
    .join('');
  if (/^https?:\/\//i.test(normalized)) return raw;
  // 其余显式协议（javascript:/data:/vbscript: 等）与协议相对 //（协议随页面、指向外站）一律拒绝
  if (/^[a-z][a-z0-9+.-]*:/i.test(normalized) || normalized.startsWith('//')) return '';
  // 剩下的是站内相对路径（/path 或 path），无协议不可触发脚本执行
  return raw;
}
