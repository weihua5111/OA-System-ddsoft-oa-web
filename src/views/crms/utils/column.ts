/**
 * CRM 列表列设置的本地持久化
 *
 * 20261026-chenweihua：
 * - 列设置是「这台电脑、这个浏览器」的显示偏好，不是业务数据 ——
 *   放后端要多一套用户偏好表与接口，收益不抵成本；
 *   代价是换浏览器 / 换机器不跟随、清浏览器数据会丢，页面上不做「同步」承诺。
 * - 存的键必须与列定义对得上：后端加列 / 前端删列后，旧记录里的失效键要被丢掉，
 *   否则会出现「勾不上的幽灵列」或整张表空掉。
 * - 20261026-chenweihua：原型「设置列项」面板要能**拖动调整顺序**，
 *   所以状态从「只有勾选集合」升级成「勾选集合 + 完整列顺序」两份：
 *   order 存全部列的先后（不管显示与否），visible 存哪些列在显示。
 *   表格最终列序 = order 过滤掉未显示的列 —— 这样「取消勾选再勾回来」不会把用户排好的位置冲掉。
 */
import type { DataTableColumns } from 'naive-ui';

/**
 * 取表格列的 key。
 *
 * 20261026-chenweihua：Naive UI 的列类型里选择列 / 展开列没有 key 字段，
 * 直接读 column.key 编译不过 —— 这里用 in 收窄后统一取成字符串，取不到就是空串。
 */
export function crmColumnKey<T>(column: DataTableColumns<T>[number]): string {
  return 'key' in column ? String(column.key) : '';
}

/**
 * Naive UI 行勾选列的默认宽度。
 *
 * 勾选列的类型里 width 是可选的；不写就会变成「auto 列」，
 * 在固定表格布局下把剩余宽度独吞（见 {@link crmScrollX}）。
 */
const CRM_SELECTION_COLUMN_WIDTH = 48;

/**
 * 取一列的横向宽度（px）。
 *
 * 优先 width，没有就退到 minWidth —— 两者都缺时这列在固定布局下是 auto 列，
 * 会把表格的剩余宽度全部吃掉，所以算总宽时必须把它算进来。
 */
function crmColumnWidth<T>(column: DataTableColumns<T>[number]): number {
  if ('width' in column) {
    const parsed = crmParseLength(column.width);
    if (parsed !== null) return parsed;
  }
  if ('minWidth' in column) {
    const parsed = crmParseLength(column.minWidth);
    if (parsed !== null) return parsed;
  }
  if ('type' in column && column.type === 'selection') return CRM_SELECTION_COLUMN_WIDTH;
  return 0;
}

/** 把 '160px' / 160 这类长度解析成数字；解析不出来返回 null */
function crmParseLength(value: number | string | undefined | null): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * 按「当前实际显示的列」算表格的横向滚动宽度（scroll-x）。
 *
 * 20261103-chenweihua：之前每个列表页把 scroll-x 写死成一个**远大于实际列宽**的总数
 * （客户 2400、绩效 2600、商机 1800 …）。Naive UI 在 scroll-x 存在时给表格
 * `min-width: <scroll-x>px` + `table-layout: fixed`；而在固定布局下，
 * **没写 width 的那一列会被浏览器当成 auto 列，把所有剩余宽度独吞**。
 *
 * 实际后果（商机列表实测）：列宽之和被凑成 1800，其中「关联客户」只写了 minWidth，
 * 于是它吃下 1800 − 1004 = 796px，表格右边真正的「商机阶段 / 报价记录 / 报价总金额 /
 * 最后跟进 / 未跟进天数」被挤出屏幕 —— 页面上看就是「表格中间一大片空白，
 * 只剩第一列和最右边的操作列」。
 *
 * 宽度必须跟着**实际显示的列**走：用户在「列设置」里勾了可选列，表格就变宽，
 * scroll-x 也要跟着变，否则多出来的列会被裁掉而且滚不到。
 *
 * @param columns 该表格最终生效的列（含勾选列与操作列）
 */
export function crmScrollX<T>(columns: DataTableColumns<T> | undefined): number {
  if (!columns?.length) return 0;
  return columns.reduce((sum, column) => sum + crmColumnWidth(column), 0);
}

/**
 * 行内操作列的宽度。
 *
 * 20261103-chenweihua：之前按「按钮个数 × 固定值」估宽（客户列表 7 个按钮 = 7×68+16 = 492px），
 * 但这些按钮全是纯文字 ——「跟进」两个字宽，「移入公海」四个字宽 ——
 * 固定值估出来必然偏宽，客户列表的操作列因此占了小半屏，把真正的业务列挤出屏幕。
 *
 * 改成按文案长度估，列宽才和内容对得上；
 * 每个按钮留 16px 余量（文字按钮自身有内边距，估准了也不至于挤在一起）。
 */
export function crmActionColumnWidth(labels: string[]): number {
  const total = labels.reduce((sum, label) => sum + label.length * 14 + 16, 0);
  return total + 16;
}

/** 列设置状态：勾选集合 + 完整顺序 */
export interface CrmColumnState {
  /** 正在显示的列 key */
  visible: string[];
  /** 全部列的顺序（含未显示的） */
  order: string[];
}

/** 列定义（最小形态：表头 + 字段 key） */
export interface CrmColumnDef {
  /** 表头文案 */
  title: string;
  /** 字段 key */
  key: string;
}

/** localStorage key：模块名 + 列表名 */
export function crmColumnStorageKey(module: string, list: string): string {
  return `crms:column-setting:${module}-${list}`;
}

/**
 * 读取列设置状态。
 *
 * @param module 模块名
 * @param list 列表名
 * @param options.allKeys **全部可配置列**的 key（勾选框里能看到的那些）
 * @param options.visibleDefaults 默认可见的列；不传 = 全部列都默认显示
 */
export function loadCrmColumnState(
  module: string,
  list: string,
  options: { allKeys: string[]; visibleDefaults?: string[] }
): CrmColumnState {
  const { allKeys, visibleDefaults = options.allKeys } = options;
  try {
    const raw = localStorage.getItem(crmColumnStorageKey(module, list));
    if (!raw) return { visible: [...visibleDefaults], order: [...allKeys] };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { visible: [...visibleDefaults], order: [...allKeys] };
    const obj = parsed as Partial<CrmColumnState>;
    // 20261027-chenweihua：校验集是**全部可配置列**，不是默认可见列。
    // 早先这里传的是默认可见列，于是用户在列设置里勾上的「可选列」（默认不显示的那些）
    // 下次进页面就被当失效键丢掉 —— 表现为「勾了不生效，刷新就没」。
    const validVisible = Array.isArray(obj.visible)
      ? obj.visible.filter((key): key is string => typeof key === 'string' && allKeys.includes(key))
      : [];
    const validOrder = Array.isArray(obj.order)
      ? obj.order.filter((key): key is string => typeof key === 'string' && allKeys.includes(key))
      : [];
    // 旧版本只存了勾选集合（数组），这里兼容成「顺序 = 勾选顺序」
    if (!validOrder.length && Array.isArray(parsed)) {
      const legacy = (parsed as unknown[]).filter(
        (key): key is string => typeof key === 'string' && allKeys.includes(key)
      );
      return {
        visible: legacy.length ? legacy : [...visibleDefaults],
        order: legacy.length ? legacy : [...allKeys]
      };
    }
    const visible = validVisible.length ? validVisible : [...visibleDefaults];
    // 顺序里漏掉的列补到末尾：前端新增列后老用户也能看见
    const missing = allKeys.filter(key => !validOrder.includes(key));
    return { visible, order: [...validOrder, ...missing] };
  } catch {
    return { visible: [...visibleDefaults], order: [...allKeys] };
  }
}

/** 保存列设置状态 */
export function saveCrmColumnState(module: string, list: string, state: CrmColumnState): void {
  try {
    localStorage.setItem(crmColumnStorageKey(module, list), JSON.stringify(state));
  } catch {
    // 20261026-chenweihua：隐私模式 / 存储配额满时 localStorage 不可写，
    // 列设置退化成「本次会话有效」即可，不该因此让整页报错。
  }
}

/**
 * 行勾选列。
 *
 * 20261027-chenweihua：Naive UI 的勾选列没有 key，靠 {@link crmColumnKey} 取不到 ——
 * 但 {@link applyCrmColumnState} 现在会把无 key 的列原样留在最前面，
 * 所以这个列可以直接拼在基础列前面。
 *
 * @param generic 行类型占位（列本身与行类型无关，但 Naive UI 的列类型是泛型的）
 */
export function crmSelectionColumn<T>(): DataTableColumns<T>[number] {
  return { type: 'selection', fixed: 'left', width: 48 };
}

/**
 * 按列设置输出表格列。
 *
 * @param columns 表格列
 * @param state 列设置状态（勾选集合 + 顺序）
 * @param fixedKeys 固定显示的列（如操作列）：它们不参与列设置，但排在最后
 */
export function applyCrmColumnState<T>(
  columns: DataTableColumns<T>,
  state: CrmColumnState,
  fixedKeys: string[]
): DataTableColumns<T> {
  // 20261027-chenweihua：**没有 key 的列（Naive UI 的行勾选列）必须原样保留在最前面**。
  // 早先的写法按 key 建 Map，这些列取不到 key 就被丢掉了 ——
  // 表现是表格里没有勾选框，工具栏上的「全选 / 反选」和所有依赖勾选的动作
  // （转移客户 / 合并客户 / 批量提交审批）永远选不中行，等于做了个死按钮。
  const keyless = columns.filter(column => !crmColumnKey(column));
  const withKey = columns.filter(column => Boolean(crmColumnKey(column)));
  const fixed = withKey.filter(column => fixedKeys.includes(crmColumnKey(column)));
  const movable = withKey.filter(column => !fixedKeys.includes(crmColumnKey(column)));
  const byKey = new Map(movable.map(column => [crmColumnKey(column), column]));
  const ordered: DataTableColumns<T> = [];
  state.order.forEach(key => {
    const column = byKey.get(key);
    if (column && state.visible.includes(key)) {
      ordered.push(column);
      byKey.delete(key);
    }
  });
  // 新增但没进 order 的列兜底补在末尾
  byKey.forEach(column => {
    if (state.visible.includes(crmColumnKey(column))) ordered.push(column);
  });
  return [...keyless, ...ordered, ...fixed];
}

/**
 * 读旧格式的可见列（只存勾选数组，没有顺序）。
 *
 * 20261026-chenweihua：列设置升级成「勾选 + 顺序」后，仍有一批列表页没迁移，
 * 这里保留旧入口让它们先能编译 —— 新写的页面一律用 loadCrmColumnState。
 *
 * @deprecated 用 loadCrmColumnState 代替
 */
export function loadCrmVisibleColumns(module: string, list: string, defaults: string[]): string[] {
  return loadCrmColumnState(module, list, { allKeys: defaults }).visible;
}

/**
 * 存旧格式的可见列。
 *
 * @deprecated 用 saveCrmColumnState 代替
 */
export function saveCrmVisibleColumns(module: string, list: string, keys: string[]): void {
  saveCrmColumnState(module, list, { visible: keys, order: keys });
}

/**
 * 按可见列过滤表格列（不涉及顺序）。
 *
 * @deprecated 用 applyCrmColumnState 代替
 */
export function filterCrmColumns<T>(
  columns: DataTableColumns<T>,
  visibleKeys: string[],
  fixedKeys: string[]
): DataTableColumns<T> {
  return applyCrmColumnState(columns, { visible: visibleKeys, order: visibleKeys }, fixedKeys);
}
