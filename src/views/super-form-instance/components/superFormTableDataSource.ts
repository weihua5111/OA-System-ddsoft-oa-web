/**
 * 超级表单实例表格的**数据源实现**
 *
 * 20261108-chenweihua：把实例表格的数据读写从 avue 组件里搬到这里。
 *
 * <p>
 * 为什么要搬：原先 avue 运行时组件直接 import 超级表单的接口、用 `isInstanceMode`
 * 分支切换增删改查 —— 通用组件里写进了某个业务的需求，每接一个新场景就要改组件。
 * 现在 avue 组件只认 {@link CrudDataSource} 契约，本文件就是该契约的一个实现，
 * avue 组件本身不需要知道超级表单的存在。
 *
 * <p>
 * 业务数据落在超级表单域的**专属物理表**（`fe_sf_tbl_<configId>`），
 * 与 avue 的公共绑定表是两套数据；列定义仍复用 avue 配置（optionJson），
 * 所以表格外观、搜索栏、新增弹窗与 avue 预览页完全一致。
 */
import {
  fetchCreateSuperFormTableRow,
  fetchDeleteSuperFormTableRows,
  fetchSuperFormTablePage,
  fetchUpdateSuperFormTableRow
} from '@/service/api/superForm';
import type { CrudDataSource, CrudOpResult, CrudPageParams, CrudPageResult } from '@/views/avuetable/crud/dataSource';

/**
 * 构造实例表格的数据源。
 * @param instanceId 超级表单实例 ID
 * @param configId   绑定的 avue 配置 ID（决定列定义与专属物理表名）
 */
export function createSuperFormTableDataSource(instanceId: string, configId: string): CrudDataSource {
  return {
    async page(params: CrudPageParams): Promise<CrudPageResult> {
      const { data, error } = await fetchSuperFormTablePage(instanceId, configId, {
        page: params.page,
        limit: params.limit,
        sortField: params.sortField,
        sortOrder: params.sortOrder,
        // avue 搜索栏是按列生成的（不是关键字输入框），这里传「列名 → 值」，
        // 后端过列白名单后拼进 WHERE
        filters: params.filters
      });
      return {
        records: data?.records || [],
        total: data?.total || 0,
        // 实例表没有汇总列配置
        summary: null,
        // 失败时把 error 交回组件，由组件弹提示并保留原表格数据
        error
      };
    },

    async create(row: Record<string, any>): Promise<CrudOpResult> {
      const { error } = await fetchCreateSuperFormTableRow(instanceId, configId, row);
      return { error };
    },

    async update(rowId: string, row: Record<string, any>): Promise<CrudOpResult> {
      const { error } = await fetchUpdateSuperFormTableRow({
        instanceId,
        configId,
        rowId,
        data: row
      });
      return { error };
    },

    async remove(rowIds: string[]): Promise<CrudOpResult> {
      const { error } = await fetchDeleteSuperFormTableRows(instanceId, configId, rowIds);
      return { error };
    },

    /**
     * 导出用的全量取数：分页拉全量。
     * <p>
     * avue 原生的 fetchAllRows 走的是公共绑定表，实例表只能自己翻页；
     * 后端单页上限 200，这里按页循环直到取满 total。
     */
    async fetchAll(filters: Record<string, any>): Promise<Record<string, any>[]> {
      const rows: Record<string, any>[] = [];
      // 变量名避开外层的 page（avue 的分页 ref），同名会互相遮蔽
      let pageNo = 1;
      let total = 0;
      for (;;) {
        // 串行翻页是刻意的：并发请求会让导出的行序与总数对不上
        // eslint-disable-next-line no-await-in-loop
        const { data, error } = await fetchSuperFormTablePage(instanceId, configId, {
          page: pageNo,
          limit: 200,
          filters
        });
        if (error) {
          throw new Error(error.message || '导出失败');
        }
        const records = data?.records || [];
        rows.push(...records);
        total = data?.total || 0;
        if (records.length === 0 || rows.length >= total) {
          break;
        }
        pageNo += 1;
      }
      return rows;
    },

    capabilities: {
      // 实例表是独立物理表，没有 avue 绑定关系：不参与自由流/流程发起分发
      useBindingBehavior: false,
      // 后端没有实例表导入接口
      importable: false
    }
  };
}
