/**
 * 超级表单实例表格的**草稿数据源**（新建实例时用）
 *
 * <p>
 * 20261109-chenweihua：新建实例时，实例还不存在，表格行没法直接写 ——
 * 表格的物理表（{@code fe_sf_tbl_<configId>}）每行都带 {@code instance_id}，没有实例就没有归属。
 * 所以新建弹框里的表格先用这个「草稿源」把行缓存在内存里，
 * 用户点「确定」时：先建实例拿到 ID，再把草稿行逐条写到真实实例上。
 *
 * <p>
 * 为什么不用另写一套表格 UI：avue 的运行时组件只认 {@link CrudDataSource} 契约，
 * 草稿源就是该契约的另一个实现，列定义、搜索栏、新增弹窗与 avue 预览页完全一致，
 * 通用组件一行都不用改。
 */
import { fetchCreateSuperFormTableRow } from '@/service/api/superForm';
import type { CrudDataSource, CrudOpResult, CrudPageParams, CrudPageResult } from '@/views/avuetable/crud/dataSource';

/** 一个表格的草稿（缓冲的行） */
export interface SuperFormDraftTable {
  /** 绑定的 avue 配置 ID（决定列定义与物理表名） */
  configId: string;
  /** 缓冲的行（顺序即用户添加顺序） */
  rows: Record<string, any>[];
  /**
   * 草稿行自增序号。
   * <p>
   * 20261109-chenweihua：不能用 `rows.length + 1` 当行号 ——
   * 删掉一行再新增，会算出与已有行重复的 id，
   * 后面按 id 更新/删除就会命中错的行。必须单调递增。
   */
  seq?: number;
}

/** 草稿行的本地主键前缀：真实行 ID 由后端生成，草稿阶段只需要能增删改 */
const DRAFT_ID_PREFIX = 'draft-';

/**
 * 构造一个表格的草稿数据源。
 * @param draft 该表格的草稿容器（同一个对象被多个调用方共享，改动即时可见）
 */
export function createSuperFormDraftTableDataSource(draft: SuperFormDraftTable): CrudDataSource {
  return {
    async page(params: CrudPageParams): Promise<CrudPageResult> {
      const rows = draft.rows;
      const start = (Math.max(1, params.page) - 1) * params.limit;
      return {
        records: rows.slice(start, start + params.limit),
        total: rows.length,
        summary: null,
        error: null
      };
    },

    async create(row: Record<string, any>): Promise<CrudOpResult> {
      // 行号单调递增：删行后 length 会变小，用 length+1 会撞上已有行的 id
      draft.seq = (draft.seq ?? 0) + 1;
      draft.rows.push({ ...row, id: `${DRAFT_ID_PREFIX}${draft.seq}` });
      return { error: null };
    },

    async update(rowId: string, row: Record<string, any>): Promise<CrudOpResult> {
      const idx = draft.rows.findIndex(item => String(item.id) === String(rowId));
      if (idx < 0) {
        return { error: { message: '草稿行不存在' } };
      }
      draft.rows[idx] = { ...draft.rows[idx], ...row };
      return { error: null };
    },

    async remove(rowIds: string[]): Promise<CrudOpResult> {
      draft.rows = draft.rows.filter(item => !rowIds.includes(String(item.id)));
      return { error: null };
    },

    async fetchAll(): Promise<Record<string, any>[]> {
      return [...draft.rows];
    },

    capabilities: {
      // 草稿阶段没有 avue 绑定关系：不参与自由流/流程发起分发
      useBindingBehavior: false,
      // 后端没有实例表导入接口
      importable: false
    }
  };
}

/**
 * 把草稿行落到真实实例上。
 * <p>
 * 调用时机：实例创建成功、拿到 instanceId 之后。
 * 返回失败原因（为空表示全部成功）——调用方要能把失败提示给用户，
 * 不能静默吞掉，否则用户以为表格数据存上了，其实没存。
 *
 * @param drafts    所有表格的草稿
 * @param instanceId 新建出来的实例 ID
 */
export async function flushSuperFormDraftTables(drafts: SuperFormDraftTable[], instanceId: string): Promise<string[]> {
  const failures: string[] = [];
  for (const draft of drafts) {
    for (const row of draft.rows) {
      // 草稿的本地主键不能带到后端（后端自己生成）
      const payload = { ...row };
      delete payload.id;
      // 串行回写：并发会让失败原因与行对不上
      // eslint-disable-next-line no-await-in-loop
      const { error } = await fetchCreateSuperFormTableRow(instanceId, draft.configId, payload);
      if (error) {
        failures.push(error.message || '表格数据保存失败');
      }
    }
  }
  return failures;
}
