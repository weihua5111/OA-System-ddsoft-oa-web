/**
 * 20261114-chenweihua：脑图文件的解析与序列化（与 Vue 无关的纯函数）。
 *
 * <p><b>为什么单独成文件</b>：预览组件（读文件渲染）与编辑器工具栏（本地打开/导入、
 * 导出另存）需要同一套「按扩展名选解析器」的规则。放在组件里会各写一份，
 * 一旦某处漏了新格式，就会出现「预览能看、打开却报错」这类不一致。</p>
 *
 * <p>依赖：simple-mind-map 内核（解析器随调用按需动态 import，不解析就不加载）。</p>
 */

/** 取扩展名（小写、不含点）；同时识别 .mind.json 这类复合后缀 */
export function extOf(name: string): string {
  if (/\.mind\.json$/i.test(name)) return 'mind';
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

/** 是否脑图文件 */
export const MINDMAP_EXTS = ['xmind', 'smm', 'mind', 'mm'];

/**
 * 可作为「导入源」的纯文本大纲后缀。
 *
 * <p>刻意不并入 MINDMAP_EXTS：那份清单决定「文件管理器把哪些文件当脑图打开」，
 * 一旦加了 md，普通的 Markdown 文档会被脑图引擎抢走预览，属于改变既有行为。
 * 这里只放开工具栏「打开 / 导入」的本地文件选择范围。</p>
 */
export const MINDMAP_IMPORT_TEXT_EXTS = ['md', 'markdown', 'txt'];

/**
 * 把解析出的原始数据规整成 simple-mind-map 的节点树。
 *
 * <p>兼容两种：① getData(true) 导出的 { root, layout, theme, view }；
 * ② 直接就是节点树 { data, children }（部分第三方 .mind 导出即如此）。</p>
 */
export function normalizeMindMapData(raw: any): any {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.root && typeof raw.root === 'object') return raw.root;
  if (raw.data) return raw;
  return null;
}

/**
 * 按扩展名把文件字节解析成脑图节点树。
 *
 * <p>.xmind 走内核自带 parseXmindFile（内部 jszip 解包），其余按 JSON 读；
 * 解析器都是动态 import —— 用户没打开脑图文件时这些依赖不参与打包。</p>
 */
export async function parseMindMapBlob(blob: Blob, name: string): Promise<any> {
  const ext = extOf(name);
  if (ext === 'xmind') {
    const xmindModule: any = await import('simple-mind-map/src/parse/xmind.js');
    const parse = xmindModule.default?.parseXmindFile || xmindModule.parseXmindFile;
    if (!parse) throw new Error('xmind 解析器不可用');
    const data = await parse(blob);
    const normalized = normalizeMindMapData(data);
    if (!normalized) throw new Error('不是有效的脑图数据');
    return normalized;
  }
  if (MINDMAP_IMPORT_TEXT_EXTS.includes(ext)) {
    return await parseMarkdownBlob(blob);
  }
  const text = await blob.text();
  const data = normalizeMindMapData(JSON.parse(text));
  if (!data) throw new Error('不是有效的脑图数据');
  return data;
}

/**
 * 把 Markdown 大纲（`#` 标题与 `-` 列表）转成节点树。
 *
 * <p>用内核自带的 markdownTo 而不是自己写缩进推断：它按标题层级 + 列表嵌套建树，
 * 与官方 demo 的导入行为一致，也省掉一套「几个空格算一级」的规则维护。</p>
 */
export async function parseMarkdownBlob(blob: Blob): Promise<any> {
  const mdModule: any = await import('simple-mind-map/src/parse/markdownTo.js');
  const toTree = mdModule.transformMarkdownTo;
  if (!toTree) throw new Error('Markdown 解析器不可用');
  const tree = toTree(await blob.text());
  if (!tree) throw new Error('这份 Markdown 里没有可用的标题或列表');
  return tree;
}

/**
 * 把脑图数据序列化成「与原文件同格式」的字节。
 *
 * <p><b>为什么不能一律写 JSON</b>：.xmind 是 zip 包（content.json + manifest），
 * 有人上传 .xmind 后编辑再保存，若写成 JSON，下次打开会按 xmind 解析器解压 ⇒ 直接失败。
 * 因此 .xmind 必须用内核自带的 transformToXmind 重新打包；
 * .smm/.mind/.mm 本身就是 simple-mind-map 的 JSON，直接序列化即可。</p>
 */
export async function buildMindMapSaveBlob(data: any, fileName: string): Promise<Blob> {
  if (extOf(fileName) === 'xmind') {
    const xmindModule: any = await import('simple-mind-map/src/parse/xmind.js');
    const transform = xmindModule.default?.transformToXmind || xmindModule.transformToXmind;
    if (!transform) throw new Error('xmind 打包器不可用');
    const baseName = (fileName || '思维导图').replace(/\.xmind$/i, '');
    return await transform(data, baseName);
  }
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}

/** 空白脑图数据（「新建」用：一个根节点 + 逻辑结构 + 默认主题） */
export function emptyMindMapData(rootText = '根节点') {
  return {
    root: {
      data: { text: rootText, expand: true },
      children: []
    },
    layout: 'logicalStructure',
    theme: { template: 'default', config: {} },
    view: {}
  };
}

/** 触发浏览器下载 */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
