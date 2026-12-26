/**
 * 20261013-chenweihua: 字段生命周期 / 关联 / 查询 API 的数字归一测试
 *
 *  测试数据全部按后端 Java 源码的返回结构构造，
 *    并且数字一律写成字符串 —— 后端全局 Jackson 配了数字转字符串，
 *    运行时实例上实测 `GET /workflow/formdata/table/list` 返回
 *    `{"formVersion":"1","recordCount":"0"}`，B1/B5/B7 新接口同属一个
 *    进程、共享同一份配置。
 *
 *    凭直觉写 `formVersion: 1` 会让归一逻辑一行都没被测到，
 *    上线后才发现 `oldVersion + 1` 得到 `"21"`。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteFieldRename,
  fetchCrossVersionData,
  fetchFieldLineage,
  fetchFieldRenames,
  fetchFormDataList,
  fetchFormFields,
  fetchRealRowCount,
  fetchRetiredFields,
  saveFieldRename
} from '@/service/api/formdata';

const mockRequest = vi.fn();

/**
 * 把「业务数据」包成 request 的真实返回外壳。
 *
 *  为什么必须有这一层：formdata.ts 用的 `request` 是 createFlatRequest，
 *    运行时返回 `{ data, error, response }`（见 f823e8c4 提交的说明），
 *    源码里 13 处调用点全部写成 `const { data: res } = await request<...>({...})`。
 *    因此测试若让 mock 直接 resolve 业务数据，解构出来的 `res` 恒为 undefined ——
 *    表现为「断言全挂、但源码其实是对的」。
 *    在 mock 边界统一补壳，语义与生产一致，也让每处 mockResolvedValue 读起来仍是业务数据。
 */
const raw = (payload: unknown) => ({ data: payload });

vi.mock('@/service/request', () => ({
  request: (...args: unknown[]) => mockRequest(...args)
}));

/**
 * 后端 `RetiredFieldVO` 的真实形状（数字为字符串）
 *
 * 字段名/列名/类型取自 F5.1 任务卡给的示例；
 * createTime 是 ISO 8601（`T` 分隔），因为后端用的是
 * `DateTimeFormatter.ISO_LOCAL_DATE_TIME`。
 */
const RAW_RETIRED_FIELDS = [
  {
    formKey: 'fd_6',
    formVersion: '1',
    fieldName: 'Fabc',
    title: '备注',
    dbColumn: 'f_Fabc',
    dbType: 'VARCHAR(255)',
    lifecycle: 'RETIRED',
    recordCount: '128',
    createTime: '2026-09-01T10:22:31'
  },
  {
    formKey: 'fd_6',
    formVersion: '2',
    fieldName: 'Fabc2',
    title: '备注',
    dbColumn: 'f_Fabc2',
    dbType: 'VARCHAR(500)',
    lifecycle: 'RETIRED',
    recordCount: '0',
    createTime: '2026-10-01T08:00:00'
  },
  {
    // recordCount 为 null：后端统计失败时的真实形态
    formKey: 'fd_6',
    formVersion: '1',
    fieldName: 'Fxyz',
    title: '审批人',
    dbColumn: 'f_Fxyz',
    dbType: 'VARCHAR(64)',
    lifecycle: 'RETIRED',
    recordCount: null,
    createTime: '2026-08-15T13:45:02'
  }
];

describe('退役/字段元数据 API —— 数字归一', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it('① fetchRetiredFields：formVersion 与 recordCount 都被归一为 number', async () => {
    mockRequest.mockResolvedValue(raw(RAW_RETIRED_FIELDS));
    const res = await fetchRetiredFields('fd_6');

    expect(res).toHaveLength(3);
    expect(typeof res[0].formVersion).toBe('number');
    expect(res[0].formVersion).toBe(1);
    expect(res[0].recordCount).toBe(128);
    // 真正的算术必须成立（字符串 '1' + 1 会得到 '11'）
    // formVersion 类型允许 null（后端缺省），算术处显式兜底
    expect((res[0].formVersion ?? 0) + 1).toBe(2);
    expect(res[1].recordCount).toBe(0);
  });

  it('② recordCount 为 null 时保持 null，绝不能变成 0', async () => {
    mockRequest.mockResolvedValue(raw(RAW_RETIRED_FIELDS));
    const res = await fetchRetiredFields('fd_6');
    const unknown = res.find(f => f.fieldName === 'Fxyz');
    // null=「没统计到」，0=「统计到是 0」。混成 0 会让关联弹窗
    //    显示「已有 0 条数据」，用户会以为关联毫无风险
    expect(unknown!.recordCount).toBeNull();
  });

  it('③ 后端返回 number 时不得被破坏（幂等）', async () => {
    mockRequest.mockResolvedValue(raw(RAW_RETIRED_FIELDS.map(f => ({ ...f, formVersion: 1, recordCount: 128 }))));
    const res = await fetchRetiredFields('fd_6');
    expect(res[0].formVersion).toBe(1);
    expect(res[0].recordCount).toBe(128);
  });

  it('④ 非数字串归一为 null 而不是 NaN', async () => {
    mockRequest.mockResolvedValue(raw([{ ...RAW_RETIRED_FIELDS[0], recordCount: 'N/A' }]));
    const res = await fetchRetiredFields('fd_6');
    // NaN 会让模板插值渲染出 "NaN"
    expect(res[0].recordCount).toBeNull();
  });

  it('⑤ 后端返回 null / 非数组时返回空数组，不抛异常', async () => {
    mockRequest.mockResolvedValue(raw(null));
    await expect(fetchRetiredFields('fd_6')).resolves.toEqual([]);

    mockRequest.mockResolvedValue(raw(undefined));
    await expect(fetchFormFields('fd_6', 1)).resolves.toEqual([]);
  });

  it('⑥ 路径要带 formKey（跨版本查询，不带 version）', async () => {
    mockRequest.mockResolvedValue(raw([]));
    await fetchRetiredFields('fd_6');
    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/formdata/fields/retired/fd_6', method: 'get' })
    );

    await fetchFormFields('fd_6', 3);
    expect(mockRequest).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/formdata/fields/fd_6/3', method: 'get' })
    );
  });
});

describe('字段关联映射 API（F5.4）', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it('① 保存映射：id / oldVersion 归一为 number', async () => {
    mockRequest.mockResolvedValue(
      raw({
        id: '18',
        formKey: 'fd_6',
        newField: 'Fnew',
        oldField: 'Fabc',
        oldVersion: '1',
        oldDbColumn: 'f_Fabc'
      })
    );
    const res = await saveFieldRename({ formKey: 'fd_6', newField: 'Fnew', oldField: 'Fabc', oldVersion: 1 });

    expect(res!.id).toBe(18);
    expect(typeof res!.oldVersion).toBe('number');
    expect(res!.oldVersion).toBe(1);
    expect(res!.oldDbColumn).toBe('f_Fabc');
  });

  it('② 保存映射必须关掉 repeatSubmit（只读语义 + 高频可重复）', async () => {
    // 不关的话，用户 5s 内换了个 oldField 再点确定会被静默吞掉，
    //    表现是「点了没反应，也没报错」
    mockRequest.mockResolvedValue(raw({}));
    await saveFieldRename({ formKey: 'fd_6', newField: 'Fnew', oldField: 'Fabc', oldVersion: 1 });
    expect(mockRequest).toHaveBeenCalledWith(expect.objectContaining({ headers: { repeatSubmit: false } }));
  });

  it('②-1 保存映射：res 为 null 时返回 null，不返回空壳对象', async () => {
    // 后端校验失败/字段不存在时可能返回 null。返回 null 让调用方明确知道
    // 「没保存成功」，而不是拿到一个 id/oldVersion 全是 undefined 的对象后误以为成功。
    mockRequest.mockResolvedValue(raw(null));
    await expect(
      saveFieldRename({ formKey: 'fd_6', newField: 'Fnew', oldField: 'Fabc', oldVersion: 1 })
    ).resolves.toBeNull();
  });

  it('②-2 归一：传入 Infinity / NaN 这类「是 number 但不可用」的值一律归 null', async () => {
    // typeof NaN === 'number' 且 typeof Infinity === 'number'，
    //    直接原样透出会让表格显示 "Infinity"、让分页算成 NaN。
    //    归一必须用 isFinite 再兜一道，不能只看 typeof。
    mockRequest.mockResolvedValue(raw([{ ...RAW_RETIRED_FIELDS[0], recordCount: Infinity }]));
    const res = await fetchRetiredFields('fd_6');
    expect(res[0].recordCount).toBeNull();
  });

  it('③ 删除映射：removed 只有严格 true 才是 true', async () => {
    mockRequest.mockResolvedValue(raw({ removed: true }));
    await expect(deleteFieldRename('fd_6', 'Fnew')).resolves.toEqual({ removed: true });
    // 后端 Map.of("removed", false) 或字段缺失都不能当成删掉了
    mockRequest.mockResolvedValue(raw({ removed: false }));
    await expect(deleteFieldRename('fd_6', 'Fnew')).resolves.toEqual({ removed: false });

    mockRequest.mockResolvedValue(raw(null));
    await expect(deleteFieldRename('fd_6', 'Fnew')).resolves.toEqual({ removed: false });
  });

  it('④ 查已有映射：null 时返回空对象', async () => {
    mockRequest.mockResolvedValue(raw({ Fnew: 'Fabc' }));
    await expect(fetchFieldRenames('fd_6')).resolves.toEqual({ Fnew: 'Fabc' });

    mockRequest.mockResolvedValue(raw(null));
    await expect(fetchFieldRenames('fd_6')).resolves.toEqual({});
  });
});

describe('数据查询 API（F7.1 / F7.2）', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  /**
   * 后端 `FormDataCrossVersionQueryService.query` 的返回结构
   *
   * versionStats 是 `Map.of("version", version, "count", vr.total())`
   * ⇒ 数字也会被全局 Jackson 转成字符串。
   */
  const RAW_CROSS_VERSION = {
    rows: [
      { id: '11', form_key: 'fd_6', f_Fabc: '旧值', biz_key: 'standalone:abc' },
      { id: '12', form_key: 'fd_6', f_Fabc: null, biz_key: 'standalone:def' }
    ],
    total: '2',
    versionStats: [
      { version: '1', count: '1' },
      { version: '2', count: '1' }
    ],
    partial: false
  };

  it('① 跨版本查询：total 与 versionStats 里的数字全部归一', async () => {
    mockRequest.mockResolvedValue(raw(RAW_CROSS_VERSION));
    const res = await fetchCrossVersionData({ formKey: 'fd_6', versions: [1, 2], pageNum: 1, pageSize: 20 });

    expect(typeof res.total).toBe('number');
    expect(res.total).toBe(2);
    expect(res.versionStats).toHaveLength(2);
    expect(typeof res.versionStats[0].version).toBe('number');
    expect(res.versionStats[0].count).toBe(1);
    expect(res.partial).toBe(false);
    expect(res.rows).toHaveLength(2);
  });

  it('② partial 必须显式转 boolean（后端缺失时是 undefined）', async () => {
    // partial=undefined 时 `!partial` 为 true，
    //    但 `partial ? ... : ...` 走 falsy 分支 —— 语义对不上，
    //    必须归一成显式的 false，否则模板里的 v-if="partial" 判断不可靠
    mockRequest.mockResolvedValue(raw({ rows: [], total: '0', versionStats: [] }));
    const res = await fetchCrossVersionData({ formKey: 'fd_6' });
    expect(res.partial).toBe(false);

    mockRequest.mockResolvedValue(raw({ ...RAW_CROSS_VERSION, partial: true }));
    const res2 = await fetchCrossVersionData({ formKey: 'fd_6' });
    // partial=true 时 total 偏小，UI 必须提示，否则用户会误判「数据就这么少」
    expect(res2.partial).toBe(true);
  });

  it('③ 后端返回 null 时给出安全默认（空数组 + null total + 不 partial）', async () => {
    mockRequest.mockResolvedValue(raw(null));
    const res = await fetchCrossVersionData({ formKey: 'fd_6' });
    expect(res.rows).toEqual([]);
    expect(res.total).toBeNull();
    expect(res.versionStats).toEqual([]);
    expect(res.partial).toBe(false);
  });

  it('④ 查询 POST 也必须关掉 repeatSubmit（只读操作，可反复点）', async () => {
    mockRequest.mockResolvedValue(raw(RAW_CROSS_VERSION));
    await fetchCrossVersionData({ formKey: 'fd_6' });
    expect(mockRequest).toHaveBeenCalledWith(expect.objectContaining({ headers: { repeatSubmit: false } }));

    await fetchFormDataList({ formKey: 'fd_6', versions: [1] });
    expect(mockRequest).toHaveBeenLastCalledWith(expect.objectContaining({ headers: { repeatSubmit: false } }));
  });

  it('⑤ 单版本查询只取 rows / total，不带 versionStats', async () => {
    mockRequest.mockResolvedValue(raw({ rows: [{ id: '1', f_Fabc: 'x' }], total: '1' }));
    const res = await fetchFormDataList({ formKey: 'fd_6', versions: [1] });
    expect(res.total).toBe(1);
    expect(res.rows).toHaveLength(1);
  });

  it('⑥ 单版本查询：res 为 null 或 rows 非数组时退化为空结构，不抛异常', async () => {
    // 后端无数据/接口异常时可能返回 null。此时必须给出 {rows:[], total:null} 而不是崩掉：
    //    表格组件拿到 undefined 会在渲染期对 undefined.length 报错，整页白屏。
    mockRequest.mockResolvedValue(raw(null));
    const empty = await fetchFormDataList({ formKey: 'fd_6', versions: [1] });
    expect(empty.rows).toEqual([]);
    expect(empty.total).toBeNull();

    // rows 存在但不是数组（如后端误返对象）时同样走退化分支
    mockRequest.mockResolvedValue(raw({ rows: { bad: true }, total: null }));
    const malformed = await fetchFormDataList({ formKey: 'fd_6', versions: [1] });
    expect(malformed.rows).toEqual([]);
  });

  it('⑦ 血缘：res 不是数组时返回空数组（含 null）', async () => {
    mockRequest.mockResolvedValue(raw(null));
    expect(await fetchFieldLineage('fd_6', 'Fabc')).toEqual([]);

    // 后端返回单对象而非数组时也不能原样透出，否则下游 .map 直接抛错
    mockRequest.mockResolvedValue(raw({ version: '1' }));
    expect(await fetchFieldLineage('fd_6', 'Fabc')).toEqual([]);
  });
});

describe('字段血缘 / 真实行数（F7.4 / F7.5）', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  it('① 血缘：version / rowCount 归一，exists 严格转 boolean', async () => {
    mockRequest.mockResolvedValue(
      raw([
        {
          version: '1',
          tableName: 'fe_frm_fd_6_v1',
          lifecycle: 'RETIRED',
          exists: true,
          dbColumn: 'f_Fabc',
          rowCount: '128'
        },
        { version: '3', tableName: null, lifecycle: null, exists: false, dbColumn: null, rowCount: '0' },
        // exists 缺失：必须按 false 处理，把「不确定」当成「存在」
        //    会让用户去查一条根本查不到的字段
        { version: '4', tableName: null, lifecycle: null, dbColumn: null, rowCount: '0' }
      ])
    );
    const res = await fetchFieldLineage('fd_6', 'Fabc');
    expect(res).toHaveLength(3);
    expect(res[0].version).toBe(1);
    expect(res[0].rowCount).toBe(128);
    expect(res[0].exists).toBe(true);
    expect(res[2].exists).toBe(false);
  });

  it('② 真实行数归一；后端 404/未上线时返回 null 而不是 0', async () => {
    mockRequest.mockResolvedValue(raw({ formKey: 'fd_6', formVersion: '1', realCount: '31' }));
    const res = await fetchRealRowCount('fd_6', 1);
    expect(res!.realCount).toBe(31);
    expect(res!.formVersion).toBe(1);

    mockRequest.mockResolvedValue(raw(null));
    await expect(fetchRealRowCount('fd_6', 1)).resolves.toBeNull();
  });
});
