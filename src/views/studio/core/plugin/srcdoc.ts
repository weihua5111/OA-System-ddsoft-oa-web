/**
 * 沙箱文档：只内联脚本，CSP 禁止外联。iframe 另设 sandbox=allow-scripts。
 * 20260919-chenweihua
 */

// 用分段拼接构造结束标签：源码里写完整字面量会被宿主 HTML 提前闭合
const SCRIPT_END = ['</', 'script>'].join('');

export function stripPluginScripts(html: string): string {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

/**
 * 宿主抓到插件源码后塞进 srcdoc。执行仍在无 same-origin 的 iframe 里。
 * 不透明源读不到宿主的 type=module，所以 SDK 与 main 都内联。
 *
 * parentOrigin：宿主页面源，崩溃回报固定发往该源（不再 '*' 广播）。
 * 传空时保持 '*'（兼容旧调用方）。
 */
export function buildPluginSrcdoc(sdkSource: string, mainSource: string, uiHtml = '', parentOrigin = ''): string {
  const body = stripPluginScripts(uiHtml);
  const target = parentOrigin ? JSON.stringify(parentOrigin) : "'*'";
  const boot = `try{${escapeClose(mainSource)}}catch(error){parent.postMessage({kind:'crash',message:String(error&&error.message||error)},${target})}`;
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"></head><body>${body}<script>${escapeClose(sdkSource)}${SCRIPT_END}<script>${boot}${SCRIPT_END}</body></html>`;
}

/** 防止插件源码里的 </script> 提前闭合宿主标签 */
function escapeClose(source: string): string {
  return source.replace(/<\/script/gi, ['<\\/', 'script'].join(''));
}
