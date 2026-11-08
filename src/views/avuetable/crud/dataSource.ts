/**
 * avue 运行时表格的**数据源契约**
 *
 * 20261108-chenweihua：把 avue 组件里的「超级表单实例模式」收敛成通用的数据源适配器。
 *
 * <p>
 * 改造前：avue 组件（{@code views/avuetable/crud/index.vue}）里直接 import 超级表单的接口，
 * 并用 `if (isInstanceMode)` 分支切换增删改查。
 * 后果是 —— 每接一个新业务场景就要改一次 avue 组件，业务域与表格组件双向耦合，
 * 而且 `isInstanceMode` 这个名字把「某个业务的需求」写进了通用组件。
 *
 * <p>
 * 改造后：avue 组件只认一个 `dataSource` prop。
 * - 不传 → 用组件内置的公共数据源（avue 绑定表），行为与原来完全一致；
 * - 传了 → 增删改查全部走注入的数据源，组件内不再有任何业务判断。
 *
 * <p>
 * 于是「超级表单实例表格」只是这个契约的一个实现（见
 * {@code views/super-form-instance/components/superFormTableDataSource.ts}），
 * 以后再接 CRM 表格、流程表格同理，都不需要动 avue 组件。
 */
import type { SummaryMap } from '@/views/avuetable/summary';

/** 分页取数参数 */
export interface CrudPageParams {
  /** 页码，从 1 开始 */
  page: number;
  /** 每页条数 */
  limit: number;
  /** 排序字段（avue 的 sort.prop） */
  sortField: string;
  /** 排序方向：asc / desc，空表示不排序 */
  sortOrder: string;
  /**
   * 搜索条件。
   * <p>
   * avue 的搜索栏是**按列生成**的（`option.column[].search`），不是关键字输入框，
   * 所以这里传的是「列名 → 值」的映射，由数据源侧决定怎么翻译成查询条件。
   */
  filters: Record<string, any>;
}

/** 分页取数结果 */
export interface CrudPageResult {
  /** 当前页行数据 */
  records: Record<string, any>[];
  /** 总条数 */
  total: number;
  /** 汇总行（没有配置汇总列时为 null） */
  summary: SummaryMap | null;
  /**
   * 取数失败信息。
   * <p>
   * 20261108-chenweihua：公共数据源在业务失败时返回 { error }（不抛异常），
   * 组件按「有 error 就提示并中止」处理，且**保留原有表格数据**。
   * 数据源不返回 error 时视为成功。
   */
  error?: { message?: string } | null;
}

/** 增删改的结果：只有 error 字段，原组件统一按「有 error 就提示并中止」处理 */
export interface CrudOpResult {
  error?: { message?: string } | null;
}

/**
 * 数据源的能力声明。
 * <p>
 * 公共数据源（avue 绑定表）具备全部能力；独立数据源（如超级表单实例表）
 * 没有 avue 的绑定关系，也没有导入接口，按实际能力关掉即可。
 */
export interface CrudDataSourceCapabilities {
  /**
   * 是否参与 avue 的「绑定行为」分发（自由流选人 / 发起流程）。
   * <p>
   * 默认 true。独立数据源没有绑定记录，传 false → 新增按钮走直存，
   * 也不会去拉绑定信息。
   */
  useBindingBehavior?: boolean;
  /**
   * 是否提供 Excel 导入。
   * <p>
   * 默认 true。独立数据源若没有导入接口，传 false → 工具栏不显示「导入」按钮。
   */
  importable?: boolean;
}

/**
 * avue 运行时表格的数据源。
 * <p>
 * 组件内的分页、新增、编辑、删除、导出全部通过这个接口走，
 * 组件本身不认识任何具体业务。
 */
export interface CrudDataSource {
  /** 分页取数 */
  page(params: CrudPageParams): Promise<CrudPageResult>;
  /** 新增一行 */
  create(row: Record<string, any>): Promise<CrudOpResult>;
  /** 更新一行（按行主键） */
  update(rowId: string, row: Record<string, any>): Promise<CrudOpResult>;
  /** 删除若干行（按行主键） */
  remove(rowIds: string[]): Promise<CrudOpResult>;
  /** 导出用的全量取数（不受分页限制） */
  fetchAll(filters: Record<string, any>): Promise<Record<string, any>[]>;
  /** 能力声明；不传时按公共数据源处理 */
  capabilities?: CrudDataSourceCapabilities;
}
