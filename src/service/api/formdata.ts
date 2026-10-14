/**
 * 20261013-chenweihua: 表单物理表数据 API
 *
 * 对接后端：flowengine-form-api/.../web/form/FormTableStatusController.java
 * 路径前缀：/formdata/table/status
 *
 * ⚠️ 铁律一：`request` 是 `createFlatRequest`，**运行时返回 `{ data, error, response }`**，
 *    必须解构 `data`。直接把返回值当业务数据用 ⇒ 恒为 undefined —— 表现是
 *    「接口 200、后端数据正确、页面空白、无任何报错」。
 *    （20261013 实测：本文件 13 处调用点全部漏了解构，表单数据页因此永远空表。）
 *
 * ⚠️ 铁律二：transform 已把后端 R 外壳剥掉一层（返回 `R.data`），
 *    所以解构出来的 `data` 就是业务体本身，**不要再写 `data.data`**。
 */
import { request } from '@/service/request';
import type {
  FieldRenameDeleted,
  FieldRenameSaved,
  FormDataQueryParams,
  FormDataQueryResult,
  FormDataRealCount,
  FormDataVersionStat,
  FormFieldLineage,
  RetiredField,
  TableSyncStatusInfo
} from '@/types/api/formdata';

/**
 * 20261013-chenweihua: 把后端序列化成字符串的数字字段归一为 number
 *
 * 🔴 为什么不直接信任后端类型：实测 `GET /formdata/table/status/fd_6/1`
 *    返回的是 `{"totalFields":"7","addedFields":"0","totalColumns":"18"}`
 *    —— **全部是带引号的字符串**（项目全局 Jackson 数字转字符串配置）。
 *    TypeScript 的 `number` 声明不会做任何运行时转换，
 *    于是 `d.addedFields > 0` 变成 `"0" > 0`（恰好还能用），
 *    但 `d.addedFields + 1` 会得到 `"01"`，模板插值也会拼出「新增 2 列」之外的怪值。
 *    这类问题不报错、只在特定文案上体现，最难查。
 *
 *    归一只放在这一层（API 边界），组件与 composable 拿到的永远是 number。
 */
function normalizeSyncStatus(raw: TableSyncStatusInfo | null): TableSyncStatusInfo | null {
  if (!raw) return null;
  const num = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  };
  return {
    ...raw,
    formVersion: num(raw.formVersion) ?? raw.formVersion,
    totalFields: num(raw.totalFields),
    addedFields: num(raw.addedFields),
    retiredFields: num(raw.retiredFields),
    totalColumns: num(raw.totalColumns),
    recordCount: num(raw.recordCount)
  };
}

/**
 * 查物理表同步状态（前端轮询入口）
 *
 * @param formKey 表单 key，如 "fd_6"
 * @param version 表单版本，从 1 开始
 * @returns 状态详情；**无记录时后端返回 null**（不是错误，表示「尚未开始」）
 */
export async function fetchTableSyncStatus(formKey: string, version: number) {
  const { data: res } = await request<TableSyncStatusInfo | null>({
    url: `/formdata/table/status/${formKey}/${version}`,
    method: 'get'
  });
  return normalizeSyncStatus(res);
}

/**
 * 按 formId 查物理表同步状态
 *
 * 优先用这个而不是 fetchTableSyncStatus：设计器页面手里只有 formId（URL 参数），
 * 让他自己拼 `fd_${formId}` 是重复推导，容易出错。
 *
 * @param formId 表单 ID
 * @param version 表单版本
 */
export async function fetchTableSyncStatusByFormId(formId: number | string, version: number) {
  const { data: res } = await request<TableSyncStatusInfo | null>({
    url: `/formdata/table/status/by-form-id/${formId}/${version}`,
    method: 'get'
  });
  return normalizeSyncStatus(res);
}

/**
 * 批量查物理表同步状态（表单列表页用）
 *
 * 🔴 返回的是 **Map<formKey, 状态对象>**，不是数组 —— 后端按 key 组织便于
 *    前端直接 `map[formKey]` 查。没有记录的 formKey 不会出现在结果里。
 *
 * @param formKeys 表单 key 列表，后端上限 200 个
 * @param version 表单版本
 */
export async function fetchTableSyncStatusBatch(formKeys: string[], version: number) {
  const { data: res } = await request<Record<string, TableSyncStatusInfo>>({
    url: '/formdata/table/status/batch',
    method: 'get',
    params: {
      formKeys: formKeys.join(','),
      version
    }
  });
  if (!res) return {} as Record<string, TableSyncStatusInfo>;
  const out: Record<string, TableSyncStatusInfo> = {};
  Object.entries(res).forEach(([k, v]) => {
    const n = normalizeSyncStatus(v);
    if (n) out[k] = n;
  });
  return out;
}

// =====================================================================
// 20261013-chenweihua: 批次 B5（字段关联）/ B7（跨版本查询）/ B8（数据管理）
// =====================================================================

/**
 * 🔴 通用数字归一：把后端序列化成字符串的数字转成 number，转不动的一律 null
 *
 * 抽出来复用的原因：B5/B7/B8 的接口全都在同一个后端进程里，
 * 也就共享同一份全局 Jackson「数字转字符串」配置。
 * 每处各写一遍 `normalizeSyncStatus` 那种内联闭包只会越写越散。
 *
 * ⚠️ 返回 null 而非 NaN / 0：null = 没统计到，0 = 统计到是 0。
 * 混成 0 会让「新增 0 列」「无数据」这类文案把「没统计到」说成「确实是 0」。
 */
function toNumberOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

/** 归一单个退役/字段元数据条目 */
function normalizeRetiredField(raw: RetiredField): RetiredField {
  return {
    ...raw,
    formVersion: toNumberOrNull(raw.formVersion),
    recordCount: toNumberOrNull(raw.recordCount)
  };
}

/** 归一退役字段数组；后端对空结果返回 `[]`（不返回 null），这里做双保险 */
function normalizeRetiredFieldList(raw: RetiredField[] | null | undefined): RetiredField[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeRetiredField);
}

/**
 * 查某版本的全部字段元数据（F1.5）
 *
 * @param formKey     表单 key，如 fd_6
 * @param formVersion 版本号，从 1 开始
 */
export async function fetchFormFields(formKey: string, formVersion: number) {
  const { data: res } = await request<RetiredField[] | null>({
    url: `/formdata/fields/${formKey}/${formVersion}`,
    method: 'get'
  });
  return normalizeRetiredFieldList(res);
}

/**
 * 查某表单跨版本的全部退役字段（F1.5，B5 关联弹窗的候选来源）
 *
 * 后端 SQL 已按 `pt.form_version DESC, fm.ordinal ASC` 排序，
 * 前端不再二次排序（避免与后端口径不一致）。
 *
 * @param formKey 表单 key，如 fd_6
 */
export async function fetchRetiredFields(formKey: string) {
  const { data: res } = await request<RetiredField[] | null>({
    url: `/formdata/fields/retired/${formKey}`,
    method: 'get'
  });
  return normalizeRetiredFieldList(res);
}

/**
 * 保存字段关联映射（F5.4）
 *
 * 语义：新建同名字段时勾选「关联到历史字段」，本接口落一条
 * `fe_frm_field_rename` 记录；保存表单时后端解析 schema 会用
 * `old_field` 的列名，历史值立即可见（无需数据迁移）。
 *
 * 🔴 绝不能由前端自动调用：默认必须不关联（见 FieldAssociateDialog.vue 的 RK5 说明）。
 */
export async function saveFieldRename(data: {
  formKey: string;
  /** 新组件的 field 名 */
  newField: string;
  /** 关联到的历史退役字段的 field 名 */
  oldField: string;
  /** 历史字段所在版本 */
  oldVersion: number;
}) {
  const { data: res } = await request<FieldRenameSaved | null>({
    url: '/workflow/formdata/fields/rename',
    method: 'post',
    // 🔴 后端没标 @RepeatSubmit，本接口本就可重复调用（改关联对象、撤销后重建）。
    //    不关掉拦截器的话，用户在 5s 内换了个 oldField 再点确定会被静默吞掉，
    //    表现是「点了没反应，也没报错」。
    headers: { repeatSubmit: false },
    data
  });
  if (!res) return null;
  return {
    ...res,
    id: toNumberOrNull(res.id),
    oldVersion: toNumberOrNull(res.oldVersion)
  };
}

/** 删除（撤销）一条字段关联映射（F5.4） */
export async function deleteFieldRename(formKey: string, newField: string) {
  const { data: res } = await request<FieldRenameDeleted | null>({
    url: `/workflow/formdata/fields/rename/${formKey}/${newField}`,
    method: 'delete'
  });
  return { removed: res?.removed === true };
}

/**
 * 查某表单下已有的全部字段关联映射
 *
 * 后端返回 `Map<newField, oldField>`，无记录时返回空对象。
 */
export async function fetchFieldRenames(formKey: string) {
  const { data: res } = await request<Record<string, string> | null>({
    url: `/workflow/formdata/fields/rename/${formKey}`,
    method: 'get'
  });
  return res ?? {};
}

/** 归一跨版本/单版本查询结果 */
function normalizeQueryResult(raw: FormDataQueryResult | null | undefined): FormDataQueryResult {
  const stats: FormDataVersionStat[] = Array.isArray(raw?.versionStats)
    ? raw.versionStats.map(s => ({
        version: toNumberOrNull(s.version),
        count: toNumberOrNull(s.count)
      }))
    : [];
  return {
    rows: Array.isArray(raw?.rows) ? raw.rows : [],
    total: toNumberOrNull(raw?.total),
    versionStats: stats,
    // 🔴 显式转 boolean：后端 partial 缺失时是 undefined，模板里 `!partial` 才判得对
    partial: raw?.partial === true
  };
}

/**
 * 跨版本查询（F7.1）
 *
 * ⚠️ 默认只查当前激活版本：要让用户看历史版本必须显式传 `versions`。
 * 多版本时有 3s/版本 的超时保护，超时后 `partial=true` 且 `total` 偏小。
 *
 * @param params 查询条件，详见 `FormDataQueryParams`
 */
export async function fetchCrossVersionData(params: FormDataQueryParams) {
  const { data: res } = await request<FormDataQueryResult | null>({
    url: '/workflow/formdata/query/cross-version',
    method: 'post',
    // 🔴 查询是只读的，且用户反复点「刷新」/来回切版本是正常操作 ——
    //    相同入参在 5s 内重复提交必须放行，否则第二次查询会静默无响应。
    headers: { repeatSubmit: false },
    data: params
  });
  return normalizeQueryResult(res);
}

/**
 * 单版本分页查询（F7.2 / F7.3）
 *
 * 与跨版本接口的差别：后端会**裁掉 RETIRED 字段**并注入数据权限，
 * 单版本场景下不需要 UNION，用这个更省。返回体不含 versionStats/partial。
 *
 * @param params 查询条件；`versions` **必填且只取第一个**
 */
export async function fetchFormDataList(params: FormDataQueryParams & { versions: number[] }) {
  const { data: res } = await request<Omit<FormDataQueryResult, 'versionStats' | 'partial'> | null>({
    url: '/workflow/formdata/query/list',
    method: 'post',
    headers: { repeatSubmit: false },
    data: params
  });
  return {
    rows: Array.isArray(res?.rows) ? res.rows : [],
    total: toNumberOrNull(res?.total)
  };
}

/**
 * 查某字段的跨版本血缘（F7.4）
 *
 * @param formKey 表单 key
 * @param field   字段名（form-create 的 field 值，如 Fabc123）
 */
export async function fetchFieldLineage(formKey: string, field: string) {
  const { data: res } = await request<FormFieldLineage[] | null>({
    url: '/formdata/fields/lineage',
    method: 'get',
    params: { formKey, field }
  });
  if (!Array.isArray(res)) return [];
  return res.map(item => ({
    ...item,
    version: toNumberOrNull(item.version),
    rowCount: toNumberOrNull(item.rowCount),
    // 🔴 exists 缺失时按 false 处理：不存在比存在更保守，
    //    把「不确定」当成「存在」会显示一条查不到数据的血缘
    exists: item.exists === true
  }));
}

/**
 * 查某张物理表的实时行数（F7.5）
 *
 * 🔴 这是行数的唯一可信来源 —— `fe_frm_physical_table.record_count`
 *    长期为 0 不可信（实测元数据 0、实际 31 行）。
 */
export async function fetchRealRowCount(formKey: string, version: number) {
  const { data: res } = await request<FormDataRealCount | null>({
    url: `/workflow/formdata/table/${formKey}/${version}/real-count`,
    method: 'get'
  });
  if (!res) return null;
  return {
    ...res,
    formVersion: toNumberOrNull(res.formVersion),
    realCount: toNumberOrNull(res.realCount)
  };
}

/**
 * 导出某张物理表的数据为 CSV（F7.5 附带的 `/workflow/formdata/report/export`）
 *
 * 🔴 不用 `/database/export/*`：那是 SQL 编辑器的接口，要传
 *    `connectionId` + 手写 SQL，面向的是「连了哪台数据库」的通用场景，
 *    与「按 formKey 导出表单数据」不是一回事。
 *
 * ⚠️ 后端是一次性把 CSV 写进 ByteArrayOutputStream（>50MB 只是打日志），
 *    所以这里拿到的 Blob 是全量的，大表单导出前应提示用户。
 */
export async function fetchExportFormDataCsv(formKey: string, formVersion: number) {
  const { data } = await request<Blob>({
    url: '/workflow/formdata/report/export',
    method: 'get',
    params: { formKey, formVersion },
    responseType: 'blob'
  });
  return data;
}
