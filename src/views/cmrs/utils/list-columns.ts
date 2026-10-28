/**
 * CRM 列表页的列设置接线
 *
 * 20261026-chenweihua：原型每个列表页都有「列表 ⌄」列设置面板 ——
 * 勾选哪些列、列的先后顺序，都要能改并记住。
 * 三十来个列表页各写一遍「读本地状态 → 排好序 → 输出列」这套接线，
 * 漏一处就出现「这个页面列顺序改了刷新就没了」这种不一致，
 * 故收敛到这一个组合式函数里，各页只提供「表格基础列」与模块名。
 *
 * 20261026-chenweihua：列定义（面板里的列名与 key）**从表格列自动推导**，
 * 不让每个页面再手写一份 —— 手写的那份迟早与表格列对不上，
 * 表现是「列设置面板里有这一列，勾上表格里不出来」。
 */
import { computed, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { applyCrmColumnState, crmColumnKey, crmSelectionColumn, loadCrmColumnState } from '@/views/cmrs/utils/column';
import type { CrmColumnDef, CrmColumnState } from '@/views/cmrs/utils/column';

/** 导出列（与后端导出接口的列定义一致） */
export interface CrmListExportColumn {
  key: string;
  title: string;
}

export interface CrmListColumnOptions<T> {
  /** 表格的基础列（未套列设置） */
  baseColumns: ComputedRef<DataTableColumns<T>>;
  /** 模块名（本地存储 key 的一段） */
  module: string;
  /** 列表名（同一模块多张列表时区分） */
  list: string;
  /** 默认可见的列；不传 = 全部业务列都显示 */
  defaultKeys?: string[];
  /** 固定显示、不参与列设置的列（如操作列） */
  fixedKeys?: string[];
  /**
   * 是否显示行勾选列。
   *
   * 20261027-chenweihua：原型工具栏上有「全选 / 反选」的列表都要有勾选列，
   * 而且工具栏上的批量动作（转移客户 / 合并客户 / 批量提交审批）全靠勾选行来驱动 ——
   * 没有勾选列，这些按钮就永远选不中行，等于死按钮。
   */
  selection?: boolean;
  /**
   * 列设置面板里的**全部可选列**（含默认不显示的那些）。
   *
   * 20261027-chenweihua：原型的「列表⌄」面板给的是一份比表格更长的清单
   * （Axure 注释里的「自定义列项」），例如回款管理表格只显示 8 列，
   * 面板里却有 12 项 —— 多出来的那几项来自后端暂无的字段，默认不勾选。
   * 不传 = 用表格本身的列（与原型不符，但保底可用）。
   */
  columnDefs?: CrmColumnDef[];
}

export interface CrmListColumnBinding<T> {
  /** 套用列设置后的表格列 */
  columns: ComputedRef<DataTableColumns<T>>;
  /** 列设置面板用的列定义 */
  defs: ComputedRef<CrmColumnDef[]>;
  /** 列设置状态（勾选集合 + 完整顺序） */
  state: Ref<CrmColumnState>;
  /** 导出列：当前可见的列（不含固定列） */
  exportColumns: ComputedRef<CrmListExportColumn[]>;
}

/**
 * 把列表页的表格列接上「列设置 + 导出」。
 *
 * @param options 接线参数
 */
export function useCrmListColumns<T>(options: CrmListColumnOptions<T>): CrmListColumnBinding<T> {
  const fixedKeys = options.fixedKeys ?? ['actions'];

  /**
   * 20261027-chenweihua：行勾选列没有 key，不能进 defs（列设置面板按 key 存状态），
   * 但必须留在表格最前面 —— 所以在套列设置之前插进去，
   * applyCrmColumnState 会把无 key 的列原样保留在最前。
   */
  const columnsWithSelection = computed<DataTableColumns<T>>(() => {
    const base = options.baseColumns.value;
    if (!options.selection) return base;
    return [crmSelectionColumn<T>(), ...base];
  });

  /** 可配置列（排除固定列） */
  const defs = computed<CrmColumnDef[]>(() => {
    // 20261027-chenweihua：页面显式给了「全部可选列」就用它 ——
    // 原型的列设置面板列的是 Axure 注释里的「自定义列项」，那份清单比表格列长。
    if (options.columnDefs?.length) return options.columnDefs;
    const result: CrmColumnDef[] = [];
    options.baseColumns.value.forEach(column => {
      const key = crmColumnKey(column);
      if (!key || fixedKeys.includes(key)) return;
      // 20261026-chenweihua：Naive UI 的列类型是个联合类型，
      // 选择列 / 展开列没有 title 字段，直接读 column.title 编译不过 ——
      // 这里用 in 收窄后再取，取不到就跳过这列。
      if (!('title' in column)) return;
      const title = column.title;
      // 表头是函数（自定义渲染）的列没法拿来做面板文案，跳过而不是显示成空列名
      if (typeof title !== 'string' || !title) return;
      result.push({ title, key });
    });
    return result;
  });

  /** 默认可见列 */
  const defaultKeys = computed<string[]>(() => {
    if (options.defaultKeys?.length) return options.defaultKeys;
    return defs.value.map(def => def.key);
  });

  /**
   * 20261027-chenweihua：持久化时的校验集是**全部可选列**，默认可见列只决定首次进入时的勾选。
   * 两者混用会让用户在面板里勾上的「默认不显示的列」下次进页面就失效。
   */
  const state = ref<CrmColumnState>(
    loadCrmColumnState(options.module, options.list, {
      allKeys: defs.value.map(def => def.key),
      visibleDefaults: defaultKeys.value
    })
  );

  /** 套用列设置后的表格列 */
  const columns = computed(() => applyCrmColumnState(columnsWithSelection.value, state.value, fixedKeys));

  /** 导出列 = 当前可见的列（不含固定列） */
  const exportColumns = computed<CrmListExportColumn[]>(() => {
    const visible = new Set(state.value.visible);
    return defs.value.filter(def => visible.has(def.key)).map(def => ({ key: def.key, title: def.title }));
  });

  return { columns, defs, state, exportColumns };
}
