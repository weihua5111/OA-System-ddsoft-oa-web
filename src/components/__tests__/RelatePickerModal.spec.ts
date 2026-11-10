/**
 * 关联数据选择器弹窗单测
 * 20261110-chenweihua:
 * 这个组件最容易出问题的地方不是渲染，而是「8 类接口的分页壳各长什么样」——
 * 壳取错时接口照样返回 200、页面也不报错，只是列表空着，人工点一遍很难当场发现。
 * 所以用例重心放在两件事：
 * 1）每个类型都按线上真实返回体 mock（list 壳 / rows 壳 / 裸数组），断言渲染出的行数与总数；
 * 2）分页与关键字按各接口自己的字段名传（page / pageNo / pageNum；日程压根没有 keyword）。
 * naive-ui 在本仓是构建期自动导入，单测没有挂 unplugin 插件，模板里的 N 组件会退化成按名解析，
 * 故这里用轻量 stub 接管行点击与分页事件，不去依赖 naive 的内部 DOM 结构。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { fetchTaskPage } from '@/service/api/collab-task';
import { fetchKeyResultPage, fetchObjectivePage } from '@/service/api/okr';
import { fetchProjectList, fetchScheduleList } from '@/service/api/project';
import { crmCustomerApi } from '@/service/api/crms';
import { fetchContractList } from '@/service/api/oa';
import { fetchInstanceList } from '@/service/api/workflow/instance';
import type { RelateType } from '../relate-picker/modules';
import RelatePickerModal from '../RelatePickerModal.vue';

// vi.mock 会被 vitest 提到文件最前面执行，写在 import 之后即可，不会真等到取数时才生效
vi.mock('@/service/api/collab-task', () => ({ fetchTaskPage: vi.fn() }));
vi.mock('@/service/api/okr', () => ({ fetchKeyResultPage: vi.fn(), fetchObjectivePage: vi.fn() }));
vi.mock('@/service/api/project', () => ({ fetchProjectList: vi.fn(), fetchScheduleList: vi.fn() }));
vi.mock('@/service/api/crms', () => ({ crmCustomerApi: { list: vi.fn(), page: vi.fn() } }));
vi.mock('@/service/api/oa', () => ({ fetchContractList: vi.fn() }));
vi.mock('@/service/api/workflow/instance', () => ({ fetchInstanceList: vi.fn() }));

const taskMock = fetchTaskPage as unknown as Mock;
const projectMock = fetchProjectList as unknown as Mock;
const keyResultMock = fetchKeyResultPage as unknown as Mock;
const objectiveMock = fetchObjectivePage as unknown as Mock;
const scheduleMock = fetchScheduleList as unknown as Mock;
const instanceMock = fetchInstanceList as unknown as Mock;
const contractMock = fetchContractList as unknown as Mock;
const customerMock = crmCustomerApi.page as unknown as Mock;

/** 类型 → 该类型的取数 mock，用例按类型取，省掉 8 份手写重复 */
const MOCK_BY_TYPE: Record<RelateType, Mock> = {
  task: taskMock,
  project: projectMock,
  keyResult: keyResultMock,
  objective: objectiveMock,
  schedule: scheduleMock,
  flowInstance: instanceMock,
  contract: contractMock,
  customer: customerMock
};

const NModalStub = {
  name: 'NModal',
  props: ['show', 'title', 'preset', 'bordered', 'segmented'],
  template:
    '<div class="modal-stub"><div class="modal-body"><slot /></div><div class="modal-foot"><slot name="footer" /></div></div>'
};

const NInputStub = {
  name: 'NInput',
  props: ['clearable', 'disabled', 'placeholder', 'value'],
  emits: ['update:value'],
  template:
    '<input class="input-stub" :value="value" :disabled="disabled" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />'
};

const NButtonStub = {
  name: 'NButton',
  props: ['disabled', 'loading', 'type'],
  template: '<button class="button-stub" :disabled="disabled"><slot /></button>'
};

const NEmptyStub = {
  name: 'NEmpty',
  props: ['description', 'size'],
  template: '<div class="empty-stub">{{ description }}</div>'
};

/**
 * 表格 stub 承担三件事：
 * 行点击要真的调用组件传的 row-props（选中就靠它）、分页要显示 remote 的 page/itemCount、
 * 翻页与改页长要按 naive 的方式发 update:page / update:page-size。
 */
const NDataTableStub = {
  name: 'NDataTable',
  props: [
    'columns',
    'data',
    'loading',
    'maxHeight',
    'pagination',
    'remote',
    'rowClassName',
    'rowKey',
    'rowProps',
    'singleLine',
    'size'
  ],
  emits: ['update:page', 'update:page-size'],
  template: `<div class="table-stub">
    <div
      v-for="(row, index) in data"
      :key="index"
      class="table-row"
      :class="rowClassName ? rowClassName(row) : ''"
      @click="rowProps(row).onClick()"
    >
      {{ row.title }}|{{ row.subtitle }}
    </div>
    <div v-if="!data.length" class="table-empty"><slot name="empty" /></div>
    <div class="table-pagination">{{ pagination.page }}/{{ pagination.itemCount }}</div>
    <button class="page-next" @click="$emit('update:page', pagination.page + 1)"></button>
    <button class="page-size-20" @click="$emit('update:page-size', 20)"></button>
  </div>`
};

type Wrapper = ReturnType<typeof mountModal>;

function mountModal(options: {
  modules: RelateType[];
  multiple?: boolean;
  show?: boolean;
  title?: string;
  excludeIds?: string[];
}) {
  return mount(RelatePickerModal, {
    props: { show: true, ...options },
    global: {
      stubs: {
        NButton: NButtonStub,
        NDataTable: NDataTableStub,
        NEmpty: NEmptyStub,
        NInput: NInputStub,
        NModal: NModalStub
      }
    }
  });
}

/** 让某个类型的接口按指定返回体出数据 */
function mockPayload(type: RelateType, payload: unknown) {
  MOCK_BY_TYPE[type].mockResolvedValue(payload);
}

/** 8 类接口全部先返回空壳：没参与断言的类型不会带出脏数据 */
function mockAllEmpty() {
  mockPayload('task', { code: 0, data: { list: [], total: 0 } });
  mockPayload('project', { code: 0, data: [] });
  mockPayload('keyResult', { code: 0, data: { rows: [], total: 0 } });
  mockPayload('objective', { code: 0, data: { rows: [], total: 0 } });
  mockPayload('schedule', { code: 0, data: [] });
  mockPayload('flowInstance', { data: { list: [], total: 0 } });
  mockPayload('contract', { data: { list: [], total: 0 } });
  mockPayload('customer', { rows: [], total: 0 });
}

function rowCount(wrapper: Wrapper) {
  return wrapper.findAll('.table-row').length;
}

function paginationText(wrapper: Wrapper) {
  return wrapper.find('.table-pagination').text();
}

function findButton(wrapper: Wrapper, label: string) {
  const target = wrapper.findAll('button').find(item => item.text() === label);
  if (!target) throw new Error(`找不到按钮：${label}`);
  return target;
}

async function searchByEnter(wrapper: Wrapper, value: string) {
  const input = wrapper.find('.input-stub');
  await input.setValue(value);
  await input.trigger('keyup', { key: 'Enter' });
  await flushPromises();
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAllEmpty();
});

describe('RelatePickerModal - 渲染与类型切换', () => {
  it('默认按 modules 第一项取数，左侧按传入顺序列出业务类型', async () => {
    mockPayload('task', {
      code: 0,
      data: {
        list: [
          { id: 1, title: '任务一', code: 'T-001', assigneeName: '张三' },
          { id: 2, title: '任务二', code: 'T-002', assigneeName: '李四' }
        ],
        total: 26
      }
    });
    const wrapper = mountModal({ modules: ['task', 'project', 'customer'] });
    await flushPromises();

    expect(wrapper.findAll('.relate-picker__type').map(item => item.text())).toEqual(['任务', '项目', '客户']);
    expect(rowCount(wrapper)).toBe(2);
    expect(paginationText(wrapper)).toBe('1/26');
    expect(taskMock).toHaveBeenCalledTimes(1);
    expect(taskMock).toHaveBeenCalledWith({ keyword: '', page: 1, pageSize: 10 });
    expect(projectMock).not.toHaveBeenCalled();
  });

  it('切换左侧类型调用对应 adapter 的取数函数，页码回到第一页', async () => {
    const wrapper = mountModal({ modules: ['task', 'customer'] });
    await flushPromises();

    await wrapper.findAll('.relate-picker__type')[1]!.trigger('click');
    await flushPromises();

    expect(customerMock).toHaveBeenCalledTimes(1);
    expect(customerMock).toHaveBeenCalledWith({ keyword: '', pageNum: 1, pageSize: 10 });
    expect(taskMock).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll('.relate-picker__type')[1]!.classes()).toContain('is-active');
  });

  it('modules 第一项就是默认选中项（换成合同页码字段要变 pageNo）', async () => {
    const wrapper = mountModal({ modules: ['contract', 'task'] });
    await flushPromises();

    expect(wrapper.findAll('.relate-picker__type')[0]!.classes()).toContain('is-active');
    expect(contractMock).toHaveBeenCalledWith({ keyword: '', pageNo: 1, pageSize: 10 });
    expect(taskMock).not.toHaveBeenCalled();
  });

  it('excludeIds 只隐藏行，不改后端下发的 total（前端不猜页数）', async () => {
    mockPayload('objective', {
      code: 0,
      data: {
        rows: [
          { id: 'o1', title: '要排除的自己', objectiveNo: 'O-001', ownerName: '赵六' },
          { id: 'o2', title: '别的目标', objectiveNo: 'O-002', ownerName: '钱七' }
        ],
        total: 26
      }
    });
    const wrapper = mountModal({ modules: ['objective'], excludeIds: ['o1'] });
    await flushPromises();

    expect(rowCount(wrapper)).toBe(1);
    expect(wrapper.text()).not.toContain('要排除的自己');
    expect(wrapper.find('.table-row').text()).toBe('别的目标|O-002 / 钱七');
    // 🔴 total 仍是后端的 26：把被排除的那条从总数里减掉会算出与后端不一致的页数，翻页就会出现空页
    expect(paginationText(wrapper)).toBe('1/26');
    expect(objectiveMock).toHaveBeenCalledTimes(1);
  });
});

describe('RelatePickerModal - 8 类分页壳归一', () => {
  // list 壳（任务 / 合同）、rows 壳（OKR / 工作流 / CRM）、裸数组（项目 / 日程）三种形态各给一份真实返回体
  const cases: Array<{ firstLine: string; payload: unknown; rows: number; total: number; type: RelateType }> = [
    {
      type: 'task',
      payload: {
        code: 0,
        data: { list: [{ id: 11, title: '任务甲', code: 'T-011', assigneeName: '张三' }], total: 37 }
      },
      rows: 1,
      total: 37,
      firstLine: '任务甲|T-011 / 张三'
    },
    {
      type: 'project',
      payload: { code: 0, data: [{ id: 12, title: '', name: '项目乙', leaderName: '李四', status: 'in_progress' }] },
      rows: 1,
      total: 1,
      firstLine: '项目乙|进行中 / 李四'
    },
    {
      type: 'keyResult',
      payload: { code: 0, data: { rows: [{ id: 13, title: 'KR丙', krNo: 'KR-013', ownerName: '王五' }], total: 5 } },
      rows: 1,
      total: 5,
      firstLine: 'KR丙|KR-013 / 王五'
    },
    {
      type: 'objective',
      payload: {
        code: 0,
        data: { rows: [{ id: 14, title: '目标丁', objectiveNo: 'O-014', ownerName: '赵六' }], total: 9 }
      },
      rows: 1,
      total: 9,
      firstLine: '目标丁|O-014 / 赵六'
    },
    {
      type: 'schedule',
      payload: {
        code: 0,
        data: [
          { id: 15, title: '日程戊', date: '2026-11-10', type: 'meeting' },
          { id: 16, title: '日程己', date: '2026-11-11', type: 'other' }
        ]
      },
      rows: 2,
      // 无分页壳但接口认 page/pageSize：本页没装满即视为到底，总数就是本页长度
      total: 2,
      firstLine: '日程戊|2026-11-10 / 会议'
    },
    {
      type: 'flowInstance',
      payload: { data: { rows: [{ id: 17, title: '流程庚', starterName: '孙七', status: 'running' }], total: 8 } },
      rows: 1,
      total: 8,
      firstLine: '流程庚|孙七 / 进行中'
    },
    {
      type: 'contract',
      payload: {
        data: { list: [{ id: 18, title: '', name: '合同辛', contractNo: 'C-018', signStatusName: '已签署' }], total: 2 }
      },
      rows: 1,
      total: 2,
      firstLine: '合同辛|C-018 / 已签署'
    },
    {
      type: 'customer',
      // crms 的 request 已在服务层拆过一层 data，这里拿到的就是分页壳本体
      payload: { rows: [{ id: 19, customerName: '客户壬', customerNo: 'CU-019', ownerName: '周八' }], total: 64 },
      rows: 1,
      total: 64,
      firstLine: '客户壬|CU-019 / 周八'
    }
  ];

  cases.forEach(item => {
    it(`${item.type}：返回体归一为 ${item.rows} 行 / 共 ${item.total} 条`, async () => {
      mockPayload(item.type, item.payload);
      const wrapper = mountModal({ modules: [item.type] });
      await flushPromises();

      expect(rowCount(wrapper)).toBe(item.rows);
      expect(paginationText(wrapper)).toBe(`1/${item.total}`);
      expect(wrapper.find('.table-row').text()).toBe(item.firstLine);
    });
  });

  it('工作流的数组字段换成 list 也取得到（两种壳后端都下发过）', async () => {
    mockPayload('flowInstance', {
      data: { list: [{ id: 20, title: '流程癸', starterName: '钱九', status: 'draft' }], total: 1 }
    });
    const wrapper = mountModal({ modules: ['flowInstance'] });
    await flushPromises();

    expect(rowCount(wrapper)).toBe(1);
    expect(paginationText(wrapper)).toBe('1/1');
  });

  it('项目返回超过一页时前端切片，total 用过滤后的数组长度', async () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      title: `项目${index + 1}`,
      leaderName: '李四'
    }));
    mockPayload('project', { code: 0, data: many });
    const wrapper = mountModal({ modules: ['project'] });
    await flushPromises();

    expect(rowCount(wrapper)).toBe(10);
    expect(paginationText(wrapper)).toBe('1/12');

    await wrapper.find('.page-next').trigger('click');
    await flushPromises();

    expect(rowCount(wrapper)).toBe(2);
    expect(paginationText(wrapper)).toBe('2/12');
  });

  it('id 为空的脏数据被丢弃，不会让 row-key 重复', async () => {
    mockPayload('task', {
      code: 0,
      data: {
        list: [
          { id: null, title: '脏数据', code: 'T-021' },
          { id: 22, title: '正常数据' }
        ],
        total: 2
      }
    });
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    expect(rowCount(wrapper)).toBe(1);
    expect(wrapper.find('.table-row').text()).toBe('正常数据|');
  });
});

describe('RelatePickerModal - 搜索', () => {
  it('回车把关键字带进取数入参', async () => {
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    await searchByEnter(wrapper, '需求');

    expect(taskMock).toHaveBeenLastCalledWith({ keyword: '需求', page: 1, pageSize: 10 });
    expect(taskMock).toHaveBeenCalledTimes(2);
  });

  it('点搜索按钮同样带关键字（OKR 用 pageNum）', async () => {
    const wrapper = mountModal({ modules: ['objective'] });
    await flushPromises();

    await wrapper.find('.input-stub').setValue('目标');
    await findButton(wrapper, '搜索').trigger('click');
    await flushPromises();

    expect(objectiveMock).toHaveBeenLastCalledWith({ keyword: '目标', pageNum: 1, pageSize: 10 });
  });

  it('搜索时翻到第 2 页后关键字仍然带着，页码回到 1', async () => {
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    await wrapper.find('.page-next').trigger('click');
    await flushPromises();
    expect(taskMock).toHaveBeenLastCalledWith({ keyword: '', page: 2, pageSize: 10 });

    await searchByEnter(wrapper, '需求');
    expect(taskMock).toHaveBeenLastCalledWith({ keyword: '需求', page: 1, pageSize: 10 });
  });

  it('日程没有 keyword 字段：搜索框禁用、提示写明、也不会把关键字传下去', async () => {
    const wrapper = mountModal({ modules: ['schedule'] });
    await flushPromises();

    expect(scheduleMock).toHaveBeenCalledWith({ page: 1, pageSize: 10 });
    expect((wrapper.find('.input-stub').element as HTMLInputElement).disabled).toBe(true);
    expect(wrapper.find('.relate-picker__hint').text()).toContain('暂不支持关键字搜索');

    await wrapper.find('.input-stub').setValue('假装搜索');
    await findButton(wrapper, '搜索').trigger('click');
    await flushPromises();

    expect(scheduleMock.mock.calls.at(-1)![0]).not.toHaveProperty('keyword');
  });

  it('切到别的类型会清掉上一个类型的关键字', async () => {
    const wrapper = mountModal({ modules: ['task', 'contract'] });
    await flushPromises();
    await searchByEnter(wrapper, '需求');

    await wrapper.findAll('.relate-picker__type')[1]!.trigger('click');
    await flushPromises();

    expect(contractMock).toHaveBeenLastCalledWith({ keyword: '', pageNo: 1, pageSize: 10 });
  });
});

describe('RelatePickerModal - 选中与确认', () => {
  beforeEach(() => {
    // 雪花 ID 在这个量级上仍然整得下，用来确认组件只走 String()、没有 Number() 折损
    mockPayload('task', {
      code: 0,
      data: {
        list: [
          { id: 1000000000000001, title: '任务一', code: 'T-001', assigneeName: '张三' },
          { id: 1000000000000002, title: '任务二', code: 'T-002', assigneeName: '李四' }
        ],
        total: 2
      }
    });
  });

  it('单选：点行高亮，确认按 RelatePickedItem 抛出长度为 1 的数组并关闭弹窗', async () => {
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    await wrapper.findAll('.table-row')[1]!.trigger('click');
    expect(wrapper.findAll('.table-row.is-picked')).toHaveLength(1);
    expect(wrapper.find('.relate-picker__count').text()).toBe('已选 1 项');

    await findButton(wrapper, '确认').trigger('click');

    expect(wrapper.emitted('confirm')).toHaveLength(1);
    expect(wrapper.emitted('confirm')![0]![0]).toEqual([
      { type: 'task', id: '1000000000000002', title: '任务二', subtitle: 'T-002 / 李四' }
    ]);
    expect(wrapper.emitted('update:show')![0]![0]).toBe(false);
  });

  it('单选：再点另一行是换选中而不是累加', async () => {
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    await wrapper.findAll('.table-row')[0]!.trigger('click');
    await wrapper.findAll('.table-row')[1]!.trigger('click');
    await findButton(wrapper, '确认').trigger('click');

    expect(wrapper.emitted('confirm')![0]![0]).toHaveLength(1);
    expect(wrapper.findAll('.table-row.is-picked')).toHaveLength(1);
  });

  it('multiple：跨行累加、再点同一行取消选中', async () => {
    const wrapper = mountModal({ modules: ['task'], multiple: true });
    await flushPromises();

    await wrapper.findAll('.table-row')[0]!.trigger('click');
    await wrapper.findAll('.table-row')[1]!.trigger('click');
    expect(wrapper.findAll('.table-row.is-picked')).toHaveLength(2);

    await wrapper.findAll('.table-row')[0]!.trigger('click');
    expect(wrapper.findAll('.table-row.is-picked')).toHaveLength(1);

    await findButton(wrapper, '确认').trigger('click');
    expect(wrapper.emitted('confirm')![0]![0]).toHaveLength(1);
  });

  it('一行都没选时确认不抛事件，按钮也是禁用态', async () => {
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    const confirm = findButton(wrapper, '确认');
    expect(confirm.attributes('disabled')).toBeDefined();
    await confirm.trigger('click');
    expect(wrapper.emitted('confirm')).toBeUndefined();
  });

  it('翻页 / 改每页条数按当前类型的页码字段传参', async () => {
    const wrapper = mountModal({ modules: ['contract'] });
    await flushPromises();

    await wrapper.find('.page-next').trigger('click');
    await flushPromises();
    expect(contractMock).toHaveBeenLastCalledWith({ keyword: '', pageNo: 2, pageSize: 10 });

    await wrapper.find('.page-size-20').trigger('click');
    await flushPromises();
    expect(contractMock).toHaveBeenLastCalledWith({ keyword: '', pageNo: 1, pageSize: 20 });
  });
});

describe('RelatePickerModal - 异常与显隐', () => {
  it('取数抛异常时不崩、列表清空并显示加载失败', async () => {
    keyResultMock.mockRejectedValue(new Error('网络异常'));
    const wrapper = mountModal({ modules: ['keyResult'] });
    await flushPromises();

    expect(rowCount(wrapper)).toBe(0);
    expect(wrapper.find('.table-empty').text()).toBe('加载失败');
    expect(wrapper.find('.relate-picker').exists()).toBe(true);
    expect(paginationText(wrapper)).toBe('1/0');
  });

  it('接口正常返回空数组时是暂无数据，不是加载失败', async () => {
    const wrapper = mountModal({ modules: ['task'] });
    await flushPromises();

    expect(wrapper.find('.table-empty').text()).toBe('暂无数据');
    expect(failedState(wrapper)).toBe(false);
  });

  it('关闭再打开回到 modules 第一项并重新取数', async () => {
    const wrapper = mountModal({ modules: ['task', 'customer'] });
    await flushPromises();

    await wrapper.findAll('.relate-picker__type')[1]!.trigger('click');
    await flushPromises();
    expect(customerMock).toHaveBeenCalledTimes(1);

    await wrapper.setProps({ show: false });
    await wrapper.setProps({ show: true });
    await flushPromises();

    expect(taskMock).toHaveBeenCalledTimes(2);
    expect(customerMock).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll('.relate-picker__type')[0]!.classes()).toContain('is-active');
  });

  /** 失败标记没有对外暴露，用空态文案反推即可 */
  function failedState(wrapper: Wrapper) {
    return wrapper.find('.table-empty').text() === '加载失败';
  }
});
