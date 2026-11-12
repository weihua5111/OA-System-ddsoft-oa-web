/**
 * 纯文本 HTML 实体解码。
 *
 * 依赖：无（不依赖 DOM，也不依赖任何 HTML 解析器）。
 * 被依赖：IM 合并转发消息解析（MessageBubbleContent / MessageArea / HistoryMessage）、
 *        工作流引导页配置解析（workflow/guide-config）。
 * 约束：只做「实体 → 字符」的文本替换，输出仍是纯文本而非可信 HTML；
 *      调用方若要把结果送进 innerHTML / v-html，必须另行消毒（sanitizeRichTextHtml）。
 *
 * 20261112-chenweihua：原实现借 textarea.innerHTML 解码，对端消息里的
 * `</textarea><img onerror>` 会闭合解码容器逃逸执行；而 DOMParser 等解析器
 * 会把字面 `<b>` 文本当标签剥掉，改变「保留字面标签文本、只解码实体」的原语义，
 * 故改为正则映射。
 */

/** 命名实体只收编解码链路上实际出现的六个；未收录的原样保留，宁可不解码也不引入解析器 */
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0'
};

/**
 * 解码 HTML 实体（命名 + 十进制/十六进制数字实体），空串原样返回。
 */
export function decodeHtmlEntities(text: string): string {
  if (!text) return text;
  // 20261112-chenweihua：单遍替换，避免 `&amp;lt;` 被二次解码成 `<`（与 textarea.value 的单遍语义一致）
  return text.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-f]+);/gi, (match, body: string) => {
    if (body.startsWith('#')) {
      const isHex = /^#x/i.test(body);
      const code = Number.parseInt(isHex ? body.slice(2) : body.slice(1), isHex ? 16 : 10);
      // 20261112-chenweihua：0/越界/代理区码点会让 fromCodePoint 抛异常或产出非法字符，原样保留交给后续 JSON.parse 判错
      if (code <= 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
        return match;
      }
      return String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}
