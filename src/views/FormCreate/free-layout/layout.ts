/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 20261215-chenweihua：表单设计器「自由布局」数据与几何的纯函数层。
 *
 * 约束：
 *   1. 本文件不依赖 Vue / DOM，只做 rule 树遍历与矩形换算，便于单测与运行时复用。
 *   2. 布局信息以 `layout: {x, y, w, h}` 挂在**字段规则**上（不是 DragTool 外壳上）——
 *      设计器保存时 parseRule 会剥掉 DragTool，挂在壳上的键会丢；
 *      后端 FormSchemaParser 只认 field/type/title/$required/props.type，多余键被忽略，
 *      所以这是「加法式」扩展，不动后端、不影响物理表同步。
 *   3. 栅格容器（fcRow / col）在自由布局下被「穿透」：容器本身不出现在画布上，
 *      其内部字段各自独立定位。原树结构保持不变，关掉开关即回到原栅格布局。
 */

/** 字段规则上的布局键 */
export const LAYOUT_KEY = 'layout';

/** 表单级开关，存放在 options 上，随 formContent 一起保存 */
export const FREE_OPTION_KEY = 'freeLayout';

/**
 * 纯布局容器：自由布局下不渲染容器本身，只渲染其内部字段。
 *
 * 三个都是「只管位置、不带可见语义」的网格：栅格行、栅格列、表格布局。
 * elCard / elTabs / elCollapse / space 这类带可见结构的容器**不穿透**，
 * 它们连同内部子项作为一个整体参与自由布局。
 */
export const TRANSPARENT_TYPES = ['fcRow', 'col', 'fcTable'];

/**
 * 20261215-chenweihua：自由布局下**必须保留多行记录能力**的容器（设计器菜单名）。
 *
 * 「子表单（group）」与「表格表单（tableForm）」导出后都是 `subForm: 'array'`——
 * 它们的值是「一行一条记录」的数组，穿透成顶层字段后「添加/删除一行」能力会直接消失。
 * 所以这两类容器在设计器与运行时都**不穿透**，作为一个整体参与自由定位。
 *
 * 「分组（subForm）」是 `subForm: 'object'`，只有一组，穿透后字段各自定位不丢能力。
 *
 * ⚠️ 穿透分组的已知代价（有意为之，不是缺陷）：
 *   **自由布局下「分组」自身的标题不再渲染**，只有它内部的字段出现在画布上。
 *   这与栅格行（fcRow）被穿透后的表现一致——穿透的语义就是「容器本身不出现」。
 *   「子表单」「表格表单」不穿透，它们的标题照常显示。
 *   若以后要求分组保留标题，就不能再走穿透，得改成「容器框 + 内部绝对定位」的另一套渲染。
 */
export const OPAQUE_MENU_NAMES = ['group', 'tableForm'];

/**
 * 运行时「分组」的类型名（导出后 type 由 fcRow 变回 subForm，子项在 props.rule 里）。
 *
 * 提醒：命中这个类型即表示分组被穿透，**分组标题不渲染**（详见 OPAQUE_MENU_NAMES 的说明）。
 */
export const RUNTIME_GROUP_TYPE = 'subForm';

/** 自由布局期间被临时摘掉的 slot 存在这个键上（parseRule 会清掉 `__` 前缀键） */
const SLOT_BACKUP_KEY = '__freeSlot';

/**
 * 容器内的项靠 `slot`（如 fcTable 的 `"0:2"` 单元格）挂到父组件的具名插槽上。
 * 穿透到根画布后父组件不再提供这些插槽，项会直接消失，所以渲染前必须摘掉。
 *
 * 这里是**原地**摘除而不是克隆：克隆会让 form-create 复用旧的 `__fc__` 上下文
 * （loader.js 里 `isInit = !!_rule.__fc__`），导致父子关系错乱。
 * 摘除后必须用 restoreSlots 还原，否则保存出去的 JSON 会丢格子位置。
 */
export function detachSlots(list: any[]): void {
  walkItems(list, item => {
    if (item.type === 'DragTool' && item.slot !== undefined) {
      item[SLOT_BACKUP_KEY] = item.slot;
      delete item.slot;
    }
  });
}

export function restoreSlots(list: any[]): void {
  walkItems(list, item => {
    if (item[SLOT_BACKUP_KEY] !== undefined) {
      item.slot = item[SLOT_BACKUP_KEY];
      item[SLOT_BACKUP_KEY] = undefined;
    }
  });
}

function walkItems(list: any[], fn: (item: any) => void): void {
  (list || []).forEach(item => {
    if (!item || typeof item === 'string') return;
    fn(item);
    if (Array.isArray(item.children)) walkItems(item.children, fn);
  });
}

/** 画布内边距与默认尺寸（世界坐标 = 画布像素） */
export const CANVAS_PADDING = 24;
export const DEFAULT_ITEM_HEIGHT = 64;
export const DEFAULT_ITEM_GAP = 16;

export interface LayoutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 设计器里每个字段都被 DragTool 包一层；运行时是裸规则。两种形态都要认 */
export function unwrapTool(item: any): any {
  if (item && item.type === 'DragTool' && Array.isArray(item.children) && item.children.length) {
    return item.children[0];
  }
  return item;
}

export function isTransparent(rule: any): boolean {
  return Boolean(rule) && TRANSPARENT_TYPES.includes(rule.type);
}

/**
 * 设计器里的菜单名（group / subForm / fcRow / tableForm …）。
 * 加载已保存的表单时 makeRule 会写 `_fc_drag_tag`，新建时两者都有。
 */
export function designerMenuName(rule: any): string {
  if (!rule) return '';
  // 设计器内部键（下划线开头）只能按键名读，eslint 的 no-underscore-dangle 不允许点号访问
  /* eslint-disable no-underscore-dangle */
  return (rule._menu && rule._menu.name) || rule._fc_drag_tag || '';
  /* eslint-enable no-underscore-dangle */
}

/**
 * 设计器口径的「穿透」判断。
 *
 * 与 isTransparent 的两点差别：
 *   1. 子表单 / 表格表单（OPAQUE_MENU_NAMES）一律不穿透——保留多行记录能力；
 *   2. 额外认 `FcRow`：从已保存表单加载时 group.js / subForm.js 的 loadRule 把 type
 *      写成大写 F 的 `FcRow`，只认小写会导致「新建的分组被穿透、刷新后又不穿透」。
 */
export function isDesignerTransparent(rule: any): boolean {
  if (!rule) return false;
  if (OPAQUE_MENU_NAMES.includes(designerMenuName(rule))) return false;
  return TRANSPARENT_TYPES.includes(rule.type) || rule.type === 'FcRow';
}

/**
 * 运行时口径的「穿透」判断：栅格容器照旧穿透，另外穿透「分组（subForm）」。
 * 子表单 / 表格表单的运行时 type 就是 group / tableForm，天然不在名单里。
 */
export function isRuntimeTransparent(rule: any): boolean {
  if (!rule) return false;
  return rule.type === RUNTIME_GROUP_TYPE || TRANSPARENT_TYPES.includes(rule.type);
}

/**
 * 取容器规则内部「真正装子项」的数组。
 * 设计器里带拖拽的容器是 rule > DragBox > 子项，其余（fcRow / fcTable）是 rule > 子项。
 *
 * 只看**直接**子项：早先递归找 DragBox 会把深层控件自己的 DragBox（比如 tableForm
 * 内部的列容器）误当成当前容器的子项列表，结果整张表只穿透出 1 个项。
 * 返回数组引用（而不是拷贝），调用方对它的增删要能反映回原树。
 */
export function containerChildList(rule: any): any[] {
  const children: any[] = rule && Array.isArray(rule.children) ? rule.children : [];
  const box = children.find((node: any) => node && node.type === 'DragBox');
  if (box && Array.isArray(box.children)) return box.children;
  return children;
}

/**
 * 运行时口径的子项数组：分组 / 子表单导出后子项在 `props.rule` 里（不在 children）。
 * 返回数组引用，调用方对它的遍历要能反映回原树。
 */
export function runtimeChildList(rule: any): any[] {
  if (rule && Array.isArray(rule.props?.rule)) return rule.props.rule;
  return containerChildList(rule);
}

/**
 * 收集自由布局下可定位的顶层项（穿透栅格容器）。
 * 返回的是「项」而不是「字段规则」：设计器需要项本身（DragTool 壳）参与渲染。
 */
export function collectPositionable(list: any[], out: any[] = []): any[] {
  (list || []).forEach(item => {
    if (!item || typeof item === 'string') return;
    const rule = unwrapTool(item);
    if (isDesignerTransparent(rule)) {
      collectPositionable(containerChildList(rule), out);
      return;
    }
    out.push(item);
  });
  return out;
}

function toNumber(value: any, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeRect(rect: any, fallback?: LayoutRect): LayoutRect | null {
  if (!rect || typeof rect !== 'object') return fallback || null;
  return {
    x: toNumber(rect.x, fallback?.x ?? 0),
    y: toNumber(rect.y, fallback?.y ?? 0),
    w: Math.max(1, toNumber(rect.w, fallback?.w ?? 200)),
    h: Math.max(1, toNumber(rect.h, fallback?.h ?? DEFAULT_ITEM_HEIGHT))
  };
}

export function readLayout(rule: any): LayoutRect | null {
  return normalizeRect(rule?.[LAYOUT_KEY]);
}

export function writeLayout(rule: any, rect: LayoutRect): LayoutRect {
  const next = normalizeRect(rect)!;
  if (rule) rule[LAYOUT_KEY] = next;
  return next;
}

export function rectOf(layout: LayoutRect): { left: number; top: number; width: number; height: number } {
  return { left: layout.x, top: layout.y, width: layout.w, height: layout.h };
}

export function layoutOfRect(rect: { left: number; top: number; width: number; height: number }): LayoutRect {
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
}

/** 坐标取整：避免拖拽落下 0.30000000000000004 这类浮点噪声进 JSON */
export function roundRect(rect: LayoutRect): LayoutRect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    w: Math.max(1, Math.round(rect.w)),
    h: Math.max(1, Math.round(rect.h))
  };
}

export function sameRect(a: LayoutRect | null, b: LayoutRect | null): boolean {
  if (!a || !b) return a === b;
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/**
 * 给没有布局的项排默认位置：自上而下堆叠。
 * heights 由调用方按实际渲染高度传入（拿不到时用默认值）。
 */
export function stackLayouts(heights: number[], canvasWidth: number): LayoutRect[] {
  const width = Math.max(80, canvasWidth - CANVAS_PADDING * 2);
  let cursor = CANVAS_PADDING;
  return heights.map(height => {
    const rect: LayoutRect = {
      x: CANVAS_PADDING,
      y: cursor,
      w: width,
      h: Math.max(1, Math.round(height || DEFAULT_ITEM_HEIGHT))
    };
    cursor += rect.h + DEFAULT_ITEM_GAP;
    return rect;
  });
}

/**
 * 被穿透的「分组」容器记录：用于运行时数据进出时还原嵌套结构。
 *
 * 分组的值是 `{ 容器field: { 子field: 值 } }`（实测），后端按顶层 field 落列。
 * 自由布局把子字段摊平到顶层后，取值要「上提」、提交要「回嵌」，
 * 否则提交结构与栅格态不一致，历史数据也读不回来。
 */
export interface NestedGroup {
  /** 分组容器自身的 field */
  field: string;
  /** 该分组直接子项的 field 列表（含嵌套的分组容器 field） */
  children: string[];
}

/**
 * 运行时用：把带布局的规则树摊平成「可定位规则」列表。
 * 与 collectPositionable 的差别是这里返回字段规则本身（运行时没有 DragTool 壳）。
 *
 * 字段上的 `slot`（容器单元格位置）必须一并去掉：摊平后父级不再是原容器，
 * 留着 slot 会让 form-create 把它塞进根表单上并不存在的具名插槽里，字段直接不渲染。
 *
 * `nested` 收集被穿透的分组容器（外层在前、内层在后），供数据进出时还原嵌套。
 */
export function flattenRules(list: any[], out: any[] = [], nested: NestedGroup[] = []): any[] {
  (list || []).forEach(rule => {
    if (!rule || typeof rule === 'string') return;
    if (isRuntimeTransparent(rule)) {
      const childList = runtimeChildList(rule);
      if (rule.type === RUNTIME_GROUP_TYPE && typeof rule.field === 'string' && rule.field) {
        nested.push({
          field: rule.field,
          children: childList
            .filter(
              (child: any) => child && typeof child === 'object' && typeof child.field === 'string' && child.field
            )
            .map((child: any) => child.field)
        });
      }
      flattenRules(childList, out, nested);
      return;
    }
    if (rule.slot !== undefined) delete rule.slot;
    out.push(rule);
  });
  return out;
}

/** 运行时用：给缺失布局的规则补默认位置，避免自由布局表单里出现「没有坐标」的字段 */
export function ensureLayouts(rules: any[], canvasWidth: number): void {
  const missing = rules.filter(rule => !readLayout(rule));
  if (!missing.length) return;
  const rects = stackLayouts(
    missing.map(() => DEFAULT_ITEM_HEIGHT),
    canvasWidth
  );
  missing.forEach((rule, index) => writeLayout(rule, rects[index]));
}

export interface FreeLayoutResult {
  /** 摊平并写好绝对定位的规则数组，可直接喂给 form-create */
  rules: any[];
  /** 画布需要撑开的高度（绝对定位的字段不占文档流） */
  height: number;
  /** 被穿透的分组容器（外层在前），运行时用它还原 `{容器: {子字段}}` 的嵌套数据 */
  nested: NestedGroup[];
}

/**
 * 自由布局的渲染变换：流程详情与设计器预览共用，保证两边看到的是同一套结果。
 *
 * 做两件事：
 *   1. 穿透栅格/表格容器把字段摊平（与设计器自由布局的渲染口径一致）；
 *   2. 给每个字段的 form-item 外壳写绝对定位（rule.wrap.style），并去掉 el-col 外壳。
 *
 * 定位写 wrap 而不是 rule.style：form-create 把 rule.style 透传给字段控件本身，
 * 移不动 el-form-item 这层壳（见 @form-create/core/src/frame/util.js 的 toProps）。
 *
 * 会原地改传入的规则（删 slot、写 col/wrap），调用方应传解析出来的副本。
 */
export function applyFreeLayout(rules: any[], canvasWidth = 800): FreeLayoutResult {
  const nested: NestedGroup[] = [];
  const flat = flattenRules(rules, [], nested);
  ensureLayouts(flat, canvasWidth);
  let bottom = 0;
  flat.forEach(item => {
    const layout = readLayout(item);
    if (!layout) return;
    bottom = Math.max(bottom, layout.y + layout.h);
    item.col = { ...(item.col || {}), show: false };
    const style: Record<string, string> = {
      position: 'absolute',
      left: `${layout.x}px`,
      top: `${layout.y}px`,
      width: `${layout.w}px`,
      boxSizing: 'border-box'
    };
    // 用 min-height 而不是 height：设计器里量到的高度是「拖拽外壳」的高度，
    // 容器型项（子表单 / 分组 / 表格表单，子项在 props.rule 里）的内容可能比它更高。
    // 写死 height 会让标签居中于「被限高的盒子」、控件居中于「真实内容」而错开，
    // 内容还会溢出到下面的字段上。min-height 既保留设计高度（下限），又让盒子随内容撑开。
    style.minHeight = `${layout.h}px`;
    item.wrap = {
      ...(item.wrap || {}),
      style
    };
  });
  return { rules: flat, height: bottom + 40, nested };
}

/**
 * 取值上提：把 `{ 分组field: { 子field: 值 } }` 摊平成 `{ 子field: 值 }`。
 *
 * 自由布局下分组的子字段被摊平到顶层渲染，物理表里读回来的值仍是嵌套结构，
 * 不上提就回填不到字段上。`nested` 是外层在前、内层在后，按这个顺序逐层上提即可。
 */
export function liftNestedValues(values: Record<string, any>, nested: NestedGroup[]): Record<string, any> {
  if (!nested.length) return values;
  const out: Record<string, any> = { ...values };
  nested.forEach(group => {
    const box = out[group.field];
    if (box && typeof box === 'object' && !Array.isArray(box)) {
      group.children.forEach(child => {
        if (child in box) out[child] = box[child];
      });
    }
    Reflect.deleteProperty(out, group.field);
  });
  return out;
}

/**
 * 提交回嵌：把摊平后的 `{ 子field: 值 }` 重新嵌回 `{ 分组field: { 子field: 值 } }`。
 *
 * 必须与栅格态提交结构完全一致（后端按顶层 field 落列，改结构等于改数据契约）。
 * 内层分组先嵌（`nested` 逆序），外层才能拿到已经嵌好的内层对象。
 */
export function nestFormValues(values: Record<string, any>, nested: NestedGroup[]): Record<string, any> {
  if (!nested.length) return values;
  const out: Record<string, any> = { ...values };
  [...nested].reverse().forEach(group => {
    const box: Record<string, any> =
      out[group.field] && typeof out[group.field] === 'object' && !Array.isArray(out[group.field])
        ? { ...out[group.field] }
        : {};
    group.children.forEach(child => {
      if (child in out) {
        box[child] = out[child];
        Reflect.deleteProperty(out, child);
      }
    });
    out[group.field] = box;
  });
  return out;
}
