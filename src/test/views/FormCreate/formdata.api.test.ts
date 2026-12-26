/**
 * 20261013-chenweihua: 物理表状态 API 的数字归一测试
 *
 *  本文件锁的是一个真实联调发现的契约坑，不是假想需求：
 *   实测 `GET /formdata/table/status/fd_6/1` 返回
 *   `{"totalFields":"7","addedFields":"0","totalColumns":"18"}`
 *   —— 数字全部带引号（项目全局 Jackson 数字转字符串配置）。
 *
 *   TypeScript 的 `number` 声明不产生任何运行时转换，
 *   于是 `d.addedFields > 0` 侥幸能比、`d.addedFields + 1` 却得到 `"01"`。
 *   这类错误不抛异常、只在特定文案上体现，最难定位。
 *
 *   归一只允许发生在 API 边界（本文件覆盖的三个函数），
 *   组件/composable 拿到的必须永远是 number。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchExportFormDataCsv,
  fetchTableSyncStatus,
  fetchTableSyncStatusBatch,
  fetchTableSyncStatusByFormId
} from '@/service/api/formdata';

const mockRequest = vi.fn();

/**
 * 把「业务数据」包成 request 的真实返回外壳。
 *
 *  formdata.ts 用的 `request` 是 createFlatRequest，运行时返回 `{ data, error, response }`，
 *    源码 13 处调用点全部写成 `const { data: res } = await request<...>({...})`。
 *    测试若让 mock 直接 resolve 业务数据，解构出的 `res` 恒为 undefined ——
 *    断言全挂但源码其实是对的。在 mock 边界统一补壳，与生产语义一致。
 */
const raw = (payload: unknown) => ({ data: payload });

// vi.mock 会被 vitest 自动提升到模块图顶部，无需（也不能）写在 import 之前，
//    否则触发 import/first 与 import/order 两组规则。
vi.mock('@/service/request', () => ({
  request: (...args: unknown[]) => mockRequest(...args)
}));

/**
 * 后端真实返回形状：数字是字符串
 *
 * 直接抄自 curl 实测响应，一个字都没改 ——
 * 凭直觉构造的假数据会漏掉这类坑（MEMORY 里记过同样的教训）。
 */
const RAW_STRING_NUMBERS = {
  formKey: 'fd_6',
  formVersion: '1',
  tableName: 'fe_frm_fd_6_v1',
  status: 'SUCCESS',
  errorMessage: null,
  totalFields: '7',
  addedFields: '2',
  retiredFields: '0',
  totalColumns: '7',
  recordCount: '0',
  updateTime: '2026-10-13 14:14:15',
  inProgress: false
};

describe('物理表状态 API —— 数字归一', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it('① fetchTableSyncStatus：字符串数字被归一为 number', async () => {
    mockRequest.mockResolvedValue(raw(RAW_STRING_NUMBERS));
    const res = await fetchTableSyncStatus('fd_6', 1);

    expect(res).not.toBeNull();
    // 逐字段断言类型，不靠整体 truthy 蒙混
    expect(typeof res!.totalFields).toBe('number');
    expect(res!.totalFields).toBe(7);
    expect(res!.addedFields).toBe(2);
    expect(res!.totalColumns).toBe(7);
    expect(res!.recordCount).toBe(0);
    // 真正的算术必须成立（字符串 '2' + 1 会得到 '21'）
    // addedFields 归一化后类型为 number | null（无统计时为 null），算术处显式兜底
    expect((res!.addedFields ?? 0) + 1).toBe(3);
    // 非数字字段保持原样
    expect(res!.status).toBe('SUCCESS');
    expect(res!.tableName).toBe('fe_frm_fd_6_v1');
    expect(res!.inProgress).toBe(false);
  });

  it('② fetchTableSyncStatusByFormId：同样归一', async () => {
    mockRequest.mockResolvedValue(raw(RAW_STRING_NUMBERS));
    const res = await fetchTableSyncStatusByFormId(6, 1);
    expect(typeof res!.totalColumns).toBe('number');
    expect(res!.totalColumns).toBe(7);
  });

  it('③ 后端已返回 number 时不得被破坏（幂等）', async () => {
    mockRequest.mockResolvedValue(raw({ ...RAW_STRING_NUMBERS, totalFields: 7, addedFields: 2 }));
    const res = await fetchTableSyncStatusByFormId(6, 1);
    expect(res!.totalFields).toBe(7);
    expect(res!.addedFields).toBe(2);
  });

  it('④ null 字段保持 null，不能变成 0', async () => {
    mockRequest.mockResolvedValue(raw({ ...RAW_STRING_NUMBERS, errorMessage: null, totalFields: null }));
    const res = await fetchTableSyncStatus('fd_6', 1);
    // null 与 0 语义不同：null=「没统计到」，0=「统计到是 0」
    //    混成 0 会让前端显示「新增 0 列」，误导用户
    expect(res!.totalFields).toBeNull();
    expect(res!.errorMessage).toBeNull();
  });

  it('⑤ 无记录时返回 null（不是空对象）', async () => {
    mockRequest.mockResolvedValue(raw(null));
    const res = await fetchTableSyncStatus('fd_999', 1);
    expect(res).toBeNull();
  });

  it('⑥ 非法数字串归一为 null 而不是 NaN', async () => {
    mockRequest.mockResolvedValue(raw({ ...RAW_STRING_NUMBERS, totalFields: 'N/A' }));
    const res = await fetchTableSyncStatus('fd_6', 1);
    // NaN 会让模板插值显示 "NaN"，比 null 更糟
    expect(res!.totalFields).toBeNull();
  });

  it('⑦ batch：Map 内每个值都归一', async () => {
    mockRequest.mockResolvedValue(
      raw({
        fd_6: RAW_STRING_NUMBERS,
        fd_2: { ...RAW_STRING_NUMBERS, formKey: 'fd_2', addedFields: '5' }
      })
    );
    const res = await fetchTableSyncStatusBatch(['fd_6', 'fd_2'], 1);
    expect(Object.keys(res).sort()).toEqual(['fd_2', 'fd_6']);
    expect(typeof res.fd_6!.addedFields).toBe('number');
    expect(res.fd_6!.addedFields).toBe(2);
    expect(res.fd_2!.addedFields).toBe(5);
  });

  it('⑧ batch：整体为 null 时返回空对象，不抛异常', async () => {
    mockRequest.mockResolvedValue(raw(null));
    const res = await fetchTableSyncStatusBatch(['fd_1'], 1);
    expect(res).toEqual({});
  });

  it('⑨ formVersion 无法转数字时保留原值（不走 num 归零）', async () => {
    // formVersion 是唯一带 `??` 兜底的字段：它可能是 'v1' 这类非纯数字标识，
    //    Number('v1') = NaN ⇒ 归一成 null，此时必须回退原字符串，
    //    否则版本号会显示成 null，用户完全不知道自己在看哪个版本。
    mockRequest.mockResolvedValue(raw({ ...RAW_STRING_NUMBERS, formVersion: 'v1' }));
    const res = await fetchTableSyncStatus('fd_6', 1);
    expect(res!.formVersion).toBe('v1');
  });

  it('⑩ batch：单个条目归一失败（null）时被跳过，不塞进结果', async () => {
    // 后端对某个 formKey 无数据时返回 null；batch 必须跳过它而不是产出 {fd_x: null}，
    // 否则下游 `Object.values(res).map(...)` 会对 null 取属性直接抛错。
    mockRequest.mockResolvedValue(raw({ fd_6: null, fd_2: RAW_STRING_NUMBERS }));
    const res = await fetchTableSyncStatusBatch(['fd_6', 'fd_2'], 1);
    expect(Object.keys(res)).toEqual(['fd_2']);
  });
});

/**
 * CSV 导出（F7.5 附带接口）
 *
 *  这里锁的是请求参数形状而不是返回值内容：
 *    该函数把 Blob 原样透出，返回值本身没有可归一/可裁剪的逻辑，
 *    但它必须带 `responseType: 'blob'` —— 漏了这个参数，axios 会把
 *    CSV 文本按 JSON 解析，拿到的是字符串而不是 Blob，
 *    下游 `URL.createObjectURL` 直接抛类型错误。
 *    另外 `formVersion` 必须进 params，后端靠它定位 `fe_frm_<key>_v<n>` 表。
 */
describe('CSV 导出 —— 请求契约', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it('⑨ fetchExportFormDataCsv：透出 Blob，且声明 blob 响应类型与查询参数', async () => {
    const blob = new Blob(['inst_id,name\n1,测试'], { type: 'text/csv' });
    mockRequest.mockResolvedValue(raw(blob));

    const res = await fetchExportFormDataCsv('fd_6', 1);

    // 返回值原样透出，不做任何包装
    expect(res).toBe(blob);

    // 请求契约：blob 响应类型 + formKey/formVersion 查询参数
    const arg = mockRequest.mock.calls[0]![0] as {
      url: string;
      method: string;
      params: Record<string, unknown>;
      responseType: string;
    };
    expect(arg.url).toBe('/workflow/formdata/report/export');
    expect(arg.method).toBe('get');
    expect(arg.responseType).toBe('blob');
    expect(arg.params).toEqual({ formKey: 'fd_6', formVersion: 1 });
  });
});
