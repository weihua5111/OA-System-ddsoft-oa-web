/**
 * Avue 配置代码安全扫描（安全审计问题 9 / L-10 的防御层）
 *
 * 20261017-chenweihua：背景——配置器的 formatter / spanMethod 等函数体经
 * `new Function` 编译执行（`avueOption.ts` 的 reviveFn 与 index.vue 的 makeFn），
 * 序列化协议为 `{__fn__: 函数体字符串}`。这是「信任管理员输入」的设计，
 * 完整解法是把求值引擎替换为受限 AST 白名单（需与 CSP 收紧联动，工作量等同一次
 * 功能改造，见审计报告 L-10）；在替换落地前，本模块提供**非阻断**的扫描告警：
 *
 *   1. 导入外部 JSON 时（doImport）——外部配置是最主要的不可信来源；
 *   2. 编辑器从后端加载配置时——让管理员知道加载的配置含敏感代码；
 *   3. 保存配置前——持久化前的最后检查点；
 *   4. 运行时渲染路径（avuetable/crud、preview）——仅 console.warn 留审计痕迹，
 *      不弹 UI（每次看表格都弹窗会变成狼来了）。
 *
 * 设计约束：
 * - **只扫 `__fn__` 函数体**：它是解析路径上唯一的代码执行向量；扫全串会把
 *   「标题叫『fetch 使用说明』」这类业务数据误报为风险，告警即失去意义。
 * - **非阻断**：告警不阻止导入/保存——合法配置也可能调用 fetch（如自定义
 *   数据源列），拦死会逼管理员绕过机制。告警的价值是「让危险可见」。
 */

/** 危险模式表：命中即说明函数体试图触碰浏览器敏感能力 */
const DANGEROUS_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /\bfetch\s*\(/, label: 'fetch 网络请求' },
  { re: /\bXMLHttpRequest\b/, label: 'XMLHttpRequest 请求' },
  { re: /\bWebSocket\b/, label: 'WebSocket 长连接' },
  { re: /navigator\.sendBeacon/, label: 'sendBeacon 数据外传' },
  { re: /\bdocument\.cookie\b/, label: '读取 document.cookie' },
  { re: /\b(?:localStorage|sessionStorage)\b/, label: '读写 Web 存储' },
  { re: /\b(?:eval|Function)\s*\(/, label: '动态代码执行' },
  { re: /\bimportScripts\s*\(/, label: 'importScripts' },
  { re: /\bimport\s*\(/, label: '动态 import' },
  { re: /\bdocument\.write\b/, label: 'document.write' },
  { re: /\.(?:innerHTML|outerHTML)\s*=/, label: 'innerHTML/outerHTML 写入' },
  { re: /insertAdjacentHTML/, label: 'insertAdjacentHTML' },
  { re: /\bpostMessage\s*\(/, label: 'postMessage 跨窗口通信' },
  { re: /\bwindow\.open\b/, label: 'window.open 开新窗口' },
  { re: /(?:^|[^\w.$])location(?:\.href)?\s*=/, label: 'location 赋值跳转' },
  { re: /\bdocument\.domain\b/, label: 'document.domain 改写' },
  { re: /__proto__|constructor\s*\[/, label: '原型链访问' },
  { re: /\b(?:atob|btoa)\s*\(/, label: 'base64 编解码' }
];

/** option JSON 体积上限：超过视为异常，需人工确认（防止巨型配置拖垮渲染） */
export const MAX_AVUE_OPTION_JSON_BYTES = 512 * 1024;

/** 单条告警 */
export interface AvueOptionSecurityWarning {
  /** pattern=危险代码模式；size=体积超限 */
  kind: 'pattern' | 'size';
  /** 人类可读的风险说明 */
  label: string;
  /** 命中的函数体摘录（截断），便于人工定位；size 类为空 */
  excerpt?: string;
}

/** 摘录长度上限 */
const EXCERPT_MAX = 60;

/** 从序列化后的 option JSON 中提取全部 `__fn__` 函数体 */
function extractFnBodies(json: string): string[] {
  const bodies: string[] = [];
  // JSON 字符串转义形态：\" \\ \n \t \uXXXX 等；用非贪婪匹配逐个取
  const re = /"__fn__"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((m = re.exec(json))) {
    try {
      bodies.push(JSON.parse(`"${m[1]}"`) as string);
    } catch {
      // 转义异常时退回归原始片段，扫描逻辑对两者都成立
      bodies.push(m[1]);
    }
  }
  return bodies;
}

/** 截断摘录：压掉换行与多余空白，超长省略 */
function excerptOf(body: string): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  return flat.length > EXCERPT_MAX ? `${flat.slice(0, EXCERPT_MAX)}…` : flat;
}

/**
 * 扫描序列化后的 option JSON，返回告警列表（空数组 = 未发现风险）
 *
 * @param json `stringifyAvueOption` 的产物，或后端返回的 optionJson 原文
 */
export function scanAvueOptionJsonSecurity(json: string | null | undefined): AvueOptionSecurityWarning[] {
  if (typeof json !== 'string' || !json.trim()) return [];

  const warnings: AvueOptionSecurityWarning[] = [];

  // 1) 体积检查（按 UTF-8 字节计，中文占 3 字节/字）
  const bytes = new TextEncoder().encode(json).length;
  if (bytes > MAX_AVUE_OPTION_JSON_BYTES) {
    warnings.push({
      kind: 'size',
      label: `配置体积 ${(bytes / 1024).toFixed(0)}KB 超过上限 ${MAX_AVUE_OPTION_JSON_BYTES / 1024}KB`
    });
  }

  // 2) 逐函数体做危险模式匹配
  for (const body of extractFnBodies(json)) {
    for (const { re, label } of DANGEROUS_PATTERNS) {
      if (re.test(body)) {
        warnings.push({ kind: 'pattern', label, excerpt: excerptOf(body) });
      }
    }
  }

  return warnings;
}

/** 汇总为一句人类可读的提示（供 message.warning / console.warn 使用） */
export function formatSecurityWarnings(warnings: AvueOptionSecurityWarning[], source: string): string {
  if (warnings.length === 0) return '';
  const labels = [...new Set(warnings.map(w => w.label))];
  return `[安全告警] ${source}含 ${warnings.length} 处高风险代码（${labels.join('、')}），请确认配置来源可信`;
}
