import { type Ref, nextTick } from 'vue';

/**
 * 列表页「操作」列宽自适应（审批列表 / 我的流程 / 流程定义 / 业务监控共用）。
 *
 * <p><b>20261127-chenweihua</b>：四张列表的操作列原先都写死宽度（400 / 200 / 440 / 320），
 * 行内按钮数随状态变化（办理+加签+委托+催办+收回+查看、恢复+彻底删除、查看+终止+更多…），
 * 写死的结果不是把按钮挤换行，就是右侧留一大片空白。
 *
 * <p>做法分两步：
 * <ol>
 *   <li>量内容：取本页操作单元格里「第一个按钮左边缘 → 最后一个按钮右边缘」的真实跨度
 *       （首尾包围盒求差，不依赖按钮数/间距假设），加单元格真实左右 padding（读 computedStyle，不写死）。</li>
 *   <li>纠残余：表格总宽小于容器时浏览器会按比例把列拉宽（NaiveUI 给表格加了 min-width:100%），
 *       这时按「最后一个按钮右边缘 → 单元格右侧内边界」的空隙把列宽减回去，最多纠两轮。</li>
 * </ol>
 *
 * <p>为什么不直接用单元格 / 容器的 scrollWidth：列被撑宽后内容不再溢出，
 * scrollWidth 会等于当前列宽，每测一次涨一点，宽度会无限变大。
 */

/** 列宽下限：再窄按钮会互相压住 */
const MIN_WIDTH = 180;
/** 列宽上限：超过说明页面按钮多到该收进「更多」了，避免把表格撑爆 */
const MAX_WIDTH = 820;
/** 操作列单元格选择器（与各页列定义的 key 一致） */
const CELL_SELECTOR = 'td[data-col-key="actions"]';

/** 夹在上下限之间并取整 */
function clamp(width: number): number {
  return Math.min(Math.max(Math.round(width), MIN_WIDTH), MAX_WIDTH);
}

/** 本页所有操作单元格里「按钮一行」的最大内容宽度与对应单元格（不含单元格 padding） */
function widestActionCell(root: HTMLElement): { content: number; cell: HTMLElement | null } {
  let max = 0;
  let widest: HTMLElement | null = null;
  root.querySelectorAll<HTMLElement>(CELL_SELECTOR).forEach(cell => {
    const buttons = Array.from(cell.querySelectorAll<HTMLElement>('button'));
    if (buttons.length === 0) return;
    /**
     * 直接量「第一个按钮左边缘 → 最后一个按钮右边缘」的真实跨度。
     *
     * 20261127-chenweihua：原实现是「按钮宽度逐个累加 + 固定间距 8px」，
     * 一旦某一页把 NSpace 间距或按钮内边距调紧（如审批页操作列压留白），
     * 累加值就会比真实跨度大，量出来的列宽依然偏宽。
     * 用首尾按钮的包围盒求差，间距、内边距怎么改都能量准。
     */
    const first = buttons[0].getBoundingClientRect();
    const last = buttons[buttons.length - 1].getBoundingClientRect();
    const content = last.right - first.left;
    if (content > max) {
      max = content;
      widest = cell;
    }
  });
  return { content: max, cell: widest };
}

/** 单元格真实左右 padding 之和 */
function cellHorizontalPadding(cell: HTMLElement): number {
  const style = window.getComputedStyle(cell);
  return Number.parseFloat(style.paddingLeft || '0') + Number.parseFloat(style.paddingRight || '0');
}

/**
 * 首轮测量：内容宽度 + 左右 padding + 1px 边框，取整后夹在 180~820。
 *
 * @param root 表格容器（测量范围限定在它内部，避免误测页面上其它表格）
 * @returns 目标列宽；页面上没有操作单元格时返回 0（调用方保持原值）
 */
export function computeActionColumnWidth(root: HTMLElement | null): number {
  if (!root) return 0;
  const { content, cell } = widestActionCell(root);
  if (content <= 0) return 0;
  const padding = cell ? cellHorizontalPadding(cell) : 24;
  return clamp(content + padding + 1);
}

/**
 * 残余空白纠正：把「最后一个按钮右侧到单元格内边界」多出来的空白从列宽里减掉。
 *
 * <p>必须取「按钮最多的那一行」来算：列宽对这一列所有行是同一个值，
 * 用按钮少的行去算会把这列收得放不下按钮多的行。
 *
 * @param root         表格容器
 * @param currentWidth 当前列宽
 * @returns 纠正后的列宽；没有多余空白（≤2px）时原样返回
 */
export function refineActionColumnWidth(root: HTMLElement | null, currentWidth: number): number {
  if (!root) return currentWidth;
  const { content, cell } = widestActionCell(root);
  if (content <= 0 || !cell) return currentWidth;
  const buttons = cell.querySelectorAll<HTMLElement>('button');
  const lastButtonRect = buttons[buttons.length - 1].getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  const paddingRight = Number.parseFloat(window.getComputedStyle(cell).paddingRight || '0');
  const slack = cellRect.right - lastButtonRect.right - paddingRight;
  if (slack <= 2) return currentWidth;
  return clamp(currentWidth - slack);
}

/**
 * 测量并回填操作列宽（测量 → 回填 → 最多两轮残余纠正）。
 *
 * <p>调用时机：每次列表数据变化后（loadData 的 finally / watch(tableData)）。
 * 用 nextTick + rAF 等 NaiveUI 把表体与固定列都渲染完再量，否则拿到的还是首帧占位宽度。
 *
 * @param rootRef  表格容器 ref
 * @param widthRef 操作列宽 ref（列定义里直接引用它，宽度变化会触发列重算）
 */
export function measureActionColumn(rootRef: Ref<HTMLElement | null>, widthRef: Ref<number>): void {
  nextTick(() => {
    requestAnimationFrame(() => {
      const root = rootRef.value;
      if (!root) return;
      const base = computeActionColumnWidth(root);
      if (base > 0 && base !== widthRef.value) {
        widthRef.value = base;
      }
      let pass = 0;
      const refine = () => {
        const next = refineActionColumnWidth(rootRef.value, widthRef.value);
        if (next === widthRef.value) return;
        widthRef.value = next;
        pass += 1;
        // 纠正最多两轮：每轮都基于上一轮渲染后的真实 DOM，两轮足够收敛
        if (pass < 2) {
          nextTick(() => requestAnimationFrame(refine));
        }
      };
      // 首轮回填需要先渲染一帧，才能量到纠正后的真实位置
      nextTick(() => requestAnimationFrame(refine));
    });
  });
}
