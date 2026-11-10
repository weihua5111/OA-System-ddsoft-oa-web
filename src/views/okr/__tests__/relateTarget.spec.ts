/**
 * OKR 通用关联「类型翻译 + 标题补全」单测
 *
 * 20261110-chenweihua：这个文件钉的是三件**静默故障**的事，接口都返回 200、页面也不报错，
 * 只有用户在关联清单里看不出自己关联了什么：
 * 1. 两套类型码（后端下划线 `key_result` / 前端驼峰 `keyResult`）来回映射必须全覆盖，
 *    漏一档就会把 `undefined` 存进库；未知码必须返回 null，不许兜底成 `task` 造出假关联。
 * 2. 深链地址：没有按 id 详情页的类型（日程、流程实例）必须给 null，否则点了就是白屏。
 * 3. `loadRelateTitles` 的取标题：三种返回壳都要认、失败要吞、日程不能白发请求、
 *    同一个 id 在不同类型下必须是两个键（否则「项目 8001」会把「合同 8001」的标题盖掉）。
 *
 * 各业务域的详情端点在此全部打桩：被测的是本文件的映射与装配逻辑，不是那 7 个接口本身。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RelateType } from '@/components/relate-picker/modules';
import {
  OKR_RELATE_MODULES,
  RELATE_ALL_TYPES,
  fromRelateTargetCode,
  loadRelateTitles,
  relateFallbackTitle,
  relateKey,
  relateTargetRoute,
  relateTypeLabel,
  toRelateTargetCode
} from '@/views/okr/utils/relateTarget';

/**
 * 各域「按 id 取详情」的替身。
 * vi.hoisted 是必须的：`vi.mock` 工厂会被提到 import 之前执行，普通 const 那时还没初始化。
 */
const api = vi.hoisted(() => ({
  taskDetail: vi.fn(),
  projectDetail: vi.fn(),
  keyResultById: vi.fn(),
  objectiveById: vi.fn(),
  instanceDetail: vi.fn(),
  contractDetail: vi.fn(),
  customerDetail: vi.fn(),
  customerPage: vi.fn()
}));

// 每个模块把 relateTarget.ts 与 relate-picker/modules.ts 两侧用到的导出都补齐：
// 少了任何一个具名导出，被 mock 的模块在 import 时就是 undefined，adapter 一被调用就会炸在测试之外
vi.mock('@/service/api/collab-task', () => ({ fetchTaskDetail: api.taskDetail, fetchTaskPage: vi.fn() }));
vi.mock('@/service/api/project', () => ({
  fetchProjectDetail: api.projectDetail,
  fetchProjectList: vi.fn(),
  fetchScheduleList: vi.fn()
}));
vi.mock('@/service/api/okr', () => ({
  fetchKeyResultById: api.keyResultById,
  fetchObjectiveById: api.objectiveById,
  fetchKeyResultPage: vi.fn(),
  fetchObjectivePage: vi.fn()
}));
vi.mock('@/service/api/oa', () => ({ fetchContractDetail: api.contractDetail, fetchContractList: vi.fn() }));
vi.mock('@/service/api/workflow/instance', () => ({
  fetchInstanceDetail: api.instanceDetail,
  fetchInstanceList: vi.fn()
}));
vi.mock('@/service/api/crms', () => ({ crmCustomerApi: { detail: api.customerDetail, page: api.customerPage } }));

describe('relateTarget - 前后端类型码互转', () => {
  /** 八类逐条钉死落库写法：这一张表是 fe_okr_relation.target_type 的唯一口径 */
  const CODE_BY_TYPE: Array<[RelateType, string]> = [
    ['task', 'task'],
    ['project', 'project'],
    ['schedule', 'schedule'],
    ['flowInstance', 'flow_instance'],
    ['contract', 'contract'],
    ['customer', 'customer'],
    ['objective', 'objective'],
    ['keyResult', 'key_result']
  ];

  it.each(CODE_BY_TYPE)('%s ↔ %s 两个方向都能对上', (type, code) => {
    expect(toRelateTargetCode(type)).toBe(code);
    expect(fromRelateTargetCode(code)).toBe(type);
  });

  it('未知值返回 null，绝不兜底成任意一档', () => {
    expect(fromRelateTargetCode('unknown_type')).toBeNull();
    // 大小写与驼峰写法都不认：库里只有下划线口径，认错等于把脏数据写成合法关联
    expect(fromRelateTargetCode('keyResult')).toBeNull();
    expect(fromRelateTargetCode('')).toBeNull();
    expect(toRelateTargetCode('nope' as RelateType)).toBeNull();
  });

  it('中文标签取自选择器同一张字典，八类都有', () => {
    expect(RELATE_ALL_TYPES).toHaveLength(8);
    expect(relateTypeLabel('keyResult')).toBe('关键结果');
    expect(relateTypeLabel('flowInstance')).toBe('流程实例');
    RELATE_ALL_TYPES.forEach(type => expect(relateTypeLabel(type)).toBeTruthy());
  });

  it('目标侧的 modules 是八类去掉任务（任务的关联表只有 keyResultId）', () => {
    expect(OKR_RELATE_MODULES).toHaveLength(7);
    expect(OKR_RELATE_MODULES).not.toContain('task');
    expect(OKR_RELATE_MODULES.every(type => RELATE_ALL_TYPES.includes(type))).toBe(true);
  });
});

describe('relateTarget - 深链地址', () => {
  it('有按 id 详情页的类型给出路径，客户与 OKR 详情用 query 传 id', () => {
    expect(relateTargetRoute('task', '123')).toEqual({ path: '/collab-task/report/detail/123' });
    expect(relateTargetRoute('project', '123')).toEqual({ path: '/project/management/detail/123' });
    expect(relateTargetRoute('contract', '123')).toEqual({ path: '/oa/contract/detail/123' });
    expect(relateTargetRoute('customer', '123')).toEqual({ path: '/crms/customer/detail', query: { id: '123' } });
    expect(relateTargetRoute('objective', '123')).toEqual({ path: '/okr/objective/detail', query: { id: '123' } });
    expect(relateTargetRoute('keyResult', '123')).toEqual({
      path: '/okr/key-result/detail',
      query: { id: '123' }
    });
  });

  it('🔴 日程与流程实例返回 null：它们没有按 id 的详情页，给了链接就是白屏', () => {
    expect(relateTargetRoute('schedule', '123')).toBeNull();
    expect(relateTargetRoute('flowInstance', '123')).toBeNull();
  });
});

describe('relateTarget - 兜底文案与身份键', () => {
  it('取不到标题时显示「类型 · #id 尾号」', () => {
    expect(relateFallbackTitle('项目', '100000000000000008')).toBe('项目 · #000008');
    // id 不足 6 位时 slice 不会报错，整串就是尾号
    expect(relateFallbackTitle('合同', '7')).toBe('合同 · #7');
  });

  it('身份键带类型：同一 id 在不同类型下是两个对象', () => {
    expect(relateKey('project', '8001')).toBe('project:8001');
    expect(relateKey('contract', '8001')).toBe('contract:8001');
    expect(relateKey('project', '8001')).not.toBe(relateKey('contract', '8001'));
  });
});

describe('relateTarget - loadRelateTitles 批量补标题', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('三种返回壳都能取到标题，字段名按各域自己的名单读', async () => {
    // ApiResult / flat 壳：认 data
    api.taskDetail.mockResolvedValue({ code: 0, data: { title: '任务甲' } });
    api.projectDetail.mockResolvedValue({ data: { name: '项目乙' } });
    // title 空串回退到 name（合同与项目的 title 在后端可能没填）
    api.contractDetail.mockResolvedValue({ data: { title: '   ', name: '合同辛' } });
    // crms 在服务层已剥过一层 data，返回体本身就是对象
    api.customerDetail.mockResolvedValue({ customerName: '客户壬' });
    api.objectiveById.mockResolvedValue({ data: { title: '  带首尾空格的目标  ' } });
    api.keyResultById.mockResolvedValue({ data: { title: 'KR丙' } });

    const titles = await loadRelateTitles([
      { type: 'task', id: 't1' },
      { type: 'project', id: 'p1' },
      { type: 'contract', id: 'c1' },
      { type: 'customer', id: 'cu1' },
      { type: 'objective', id: 'o1' },
      { type: 'keyResult', id: 'kr1' }
    ]);

    expect(titles.get(relateKey('task', 't1'))).toBe('任务甲');
    expect(titles.get(relateKey('project', 'p1'))).toBe('项目乙');
    expect(titles.get(relateKey('contract', 'c1'))).toBe('合同辛');
    expect(titles.get(relateKey('customer', 'cu1'))).toBe('客户壬');
    expect(titles.get(relateKey('objective', 'o1'))).toBe('带首尾空格的目标');
    expect(titles.get(relateKey('keyResult', 'kr1'))).toBe('KR丙');
  });

  it('接口抛异常的对象不进结果，也不向外抛（关联清单不能被一条脏数据带崩）', async () => {
    api.projectDetail.mockResolvedValue({ data: { name: '项目乙' } });
    api.instanceDetail.mockRejectedValue(new Error('404'));

    const titles = await loadRelateTitles([
      { type: 'project', id: 'p1' },
      { type: 'flowInstance', id: 'f1' }
    ]);

    expect(titles.get(relateKey('project', 'p1'))).toBe('项目乙');
    expect(titles.has(relateKey('flowInstance', 'f1'))).toBe(false);
    expect(titles.size).toBe(1);
  });

  it('返回体没有可用标题字段时不进结果', async () => {
    api.taskDetail.mockResolvedValue({ code: 0, data: null });
    api.contractDetail.mockResolvedValue({ data: { title: '', name: '' } });

    const titles = await loadRelateTitles([
      { type: 'task', id: 't1' },
      { type: 'contract', id: 'c1' }
    ]);

    expect(titles.size).toBe(0);
  });

  it('🔴 日程不发任何请求（后端没有按 id 的端点，调了也只是多一个失败）', async () => {
    const titles = await loadRelateTitles([{ type: 'schedule', id: 's1' }]);
    expect(titles.size).toBe(0);
    expect(api.customerDetail).not.toHaveBeenCalled();
    expect(api.instanceDetail).not.toHaveBeenCalled();
  });

  it('同一 (类型, id) 去重后再取，不同 id 并发发出', async () => {
    api.projectDetail.mockResolvedValue({ data: { name: '项目乙' } });

    const titles = await loadRelateTitles([
      { type: 'project', id: 'p1' },
      { type: 'project', id: 'p1' },
      { type: 'project', id: 'p2' }
    ]);

    expect(api.projectDetail).toHaveBeenCalledTimes(2);
    expect(api.projectDetail).toHaveBeenCalledWith('p1');
    expect(api.projectDetail).toHaveBeenCalledWith('p2');
    expect(titles.size).toBe(2);
  });

  it('空清单一个请求都不发', async () => {
    const titles = await loadRelateTitles([]);
    expect(titles.size).toBe(0);
    expect(api.taskDetail).not.toHaveBeenCalled();
    expect(api.projectDetail).not.toHaveBeenCalled();
  });

  it('空 id 直接跳过：不给后端送一条 /detail/ 空参数的请求', async () => {
    const titles = await loadRelateTitles([{ type: 'customer', id: '' }]);
    expect(titles.size).toBe(0);
    expect(api.customerDetail).not.toHaveBeenCalled();
  });
});
