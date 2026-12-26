// 20261226-chenweihua：生态伙伴平台列表页「每页条数自适应」——按表格卡片到 main 内容区底边的可用高度，
// 现算每页能放多少行，行填满一屏后再翻页；各页行高/上方指标卡不同，所以由各页各自调用、各自算自己的条数。
// 用法（单表独占页尾）：
//   const { setTable, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
//   <NDataTable :ref="setTable" :pagination="pagination" ... />
// 已有 reactive 分页对象（{ page, pageSize }）的页面传 pagination 进去，由本 composable 写回 pageSize（模板沿用原对象）。
// 一页多表时分别调用并重命名 setTable/pagination（如 setTableA/paginationA）。
// 约束：只对「撑满内容区剩余高度」的表格生效；量不到可用高度（空表 / 页面已超一屏 / 表格在长页中间）时沿用 fallback。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

/** 模板 ref 回调拿到的组件实例：NDataTable 的根 DOM 在 $el 上 */
type TableInstance = { $el?: Element | null } | null;

export interface FitPageSizeOptions {
  /** 量不到高度时沿用的原每页条数（各页自己传，保留原页面习惯） */
  fallback: number;
  /** 数据总条数 getter：用于判断分页条是否会出现，决定是否预留分页条高度 */
  count?: () => number;
  /** 每页上限，避免超高屏一次渲染过多行，默认 50 */
  max?: number;
  /** 已有分页对象（reactive 且含 pageSize）时传入，本 composable 负责写回 pageSize 并回到第 1 页 */
  pagination?: { pageSize: number; page?: number };
}

/** 分页条高度兜底（padding 12*2 + 分页按钮 28 + 1px 上边框），分页条未渲染时用它预留 */
const DEFAULT_PAGINATION_H = 53;
/** 表格卡片上下边框合计 */
const CARD_BORDER_H = 2;
/** .pv-body 子项间距（与 partner-shell / PvPage 的 gap 一致） */
const BODY_GAP = 16;
/** .pv-content 底部内边距（与 partner-shell 的 padding 一致） */
const CONTENT_PAD_BOTTOM = 12;
/** 可用高度小于该值时视为「页面已超一屏 / 表格不在页尾」，不参与自适应 */
const MIN_FIT_HEIGHT = 140;

export function useFitPageSize(options: FitPageSizeOptions) {
  const { fallback, count, max = 50, pagination } = options;

  const pageSize = ref(pagination ? pagination.pageSize : fallback);
  let tableEl: HTMLElement | null = null;
  let raf = 0;
  let ro: ResizeObserver | null = null;
  let mounted = false;

  /** 观察内容区（窗口/侧栏变化）与表格自身（页签显隐切换），任一尺寸变化都重新量 */
  function observe(): void {
    if (!ro) return;
    ro.disconnect();
    const scroller = tableEl?.closest<HTMLElement>('.pv-content');
    if (scroller) ro.observe(scroller);
    if (tableEl) ro.observe(tableEl);
  }

  /** 模板 ref 回调：记录 NDataTable 根元素 */
  function setTable(instance: TableInstance): void {
    tableEl = (instance?.$el as HTMLElement | undefined) ?? null;
    if (mounted) observe();
  }

  /** 写回每页条数：走外部 pagination 对象时同步并回到第 1 页，避免页码越界 */
  function apply(next: number): void {
    if (pagination) {
      if (pagination.pageSize === next) return;
      pagination.pageSize = next;
      if (typeof pagination.page === 'number') pagination.page = 1;
    }
    pageSize.value = next;
  }

  /** 表格与 .pv-body 之间各层容器的底部内边距/边框（面板/页签卡片留白），要从可用高度里扣掉 */
  function hostInset(el: HTMLElement, stopAt: HTMLElement | null): number {
    let inset = 0;
    let node = el.parentElement;
    while (node && node !== stopAt && node !== document.body) {
      const cs = getComputedStyle(node);
      inset += (Number.parseFloat(cs.paddingBottom) || 0) + (Number.parseFloat(cs.borderBottomWidth) || 0);
      node = node.parentElement;
    }
    return inset;
  }

  /** 现算每页条数：可用高度 = 卡片顶边到内容区底边，再扣掉卡片下方兄弟内容与表头/分页条 */
  function measure(): void {
    const el = tableEl;
    if (!el || !el.isConnected) return;
    const header = el.querySelector<HTMLElement>('.n-data-table-base-table-header');
    const body = el.querySelector<HTMLElement>('.n-data-table-base-table-body');
    if (!header || !body) return;
    // 行高取实测首行（空表 / 未渲染时量不到，保持 fallback）
    const row = body.querySelector<HTMLElement>('.n-data-table-tbody .n-data-table-tr');
    const rowH = row ? row.getBoundingClientRect().height : 0;
    if (rowH < 16) return;
    const scroller = el.closest<HTMLElement>('.pv-content');
    if (!scroller) return;
    const pvBody = el.closest<HTMLElement>('.pv-body');
    const sr = scroller.getBoundingClientRect();
    const cr = el.getBoundingClientRect();
    // 卡片顶边相对滚动内容的位置（含已滚动距离），避免页面滚动后量错
    const cardTop = cr.top - sr.top + scroller.scrollTop;
    // 表格卡片之后还有内容的页面（如 list 的已存视图条）：扣掉它们的高度与间距
    let below = 0;
    if (pvBody) {
      let after = false;
      for (const child of Array.from(pvBody.children)) {
        if (!after) {
          if (child === el || child.contains(el)) after = true;
        } else {
          below += child.getBoundingClientRect().height + BODY_GAP;
        }
      }
    }
    const cardH = scroller.clientHeight - cardTop - CONTENT_PAD_BOTTOM - below - hostInset(el, pvBody);
    if (cardH < MIN_FIT_HEIGHT) return;
    const headerH = header.getBoundingClientRect().height;
    const pagEl = el.querySelector<HTMLElement>('.n-data-table__pagination');
    const pagH = pagEl ? pagEl.getBoundingClientRect().height : DEFAULT_PAGINATION_H;
    // 不出分页条时能放的行数；若数据超过它，分页条必然出现，则按预留分页条高度再算
    const fitNoPag = Math.floor((cardH - headerH - CARD_BORDER_H + 1) / rowH);
    const fitWithPag = Math.floor((cardH - headerH - pagH - CARD_BORDER_H + 1) / rowH);
    const total = count ? count() : 0;
    const fit = total > fitNoPag ? fitWithPag : fitNoPag;
    if (fit < 1) return;
    apply(Math.min(max, fit));
  }

  /** 合并到下一帧执行：切换页签/筛选时多次触发也只量一次 */
  function schedule(): void {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(measure);
  }

  onMounted(() => {
    mounted = true;
    ro = new ResizeObserver(schedule);
    observe();
    schedule();
    window.addEventListener('resize', schedule);
  });

  onBeforeUnmount(() => {
    mounted = false;
    cancelAnimationFrame(raf);
    ro?.disconnect();
    window.removeEventListener('resize', schedule);
  });

  // 数据条数变化（筛选/切页/数据加载）后重新量：分页条显隐会改变可用高度
  if (count) watch(count, schedule, { flush: 'post' });

  return {
    setTable,
    pageSize,
    /** 直接给 NDataTable 的 :pagination 用（仅含 pageSize，引用稳定） */
    pagination: computed(() => ({ pageSize: pageSize.value }))
  };
}
