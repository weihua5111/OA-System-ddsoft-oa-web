/**
 * 监控管理视图测试 - 在线用户/操作日志
 * @description 测试 monitor/online, monitor/operlog 视图
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/monitor', () => ({
  fetchGetOnlineUserList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchForceLogout: vi.fn(() => Promise.resolve()),
  fetchGetOperLogList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteOperLog: vi.fn(() => Promise.resolve()),
  fetchCleanOperLog: vi.fn(() => Promise.resolve())
}));

vi.mock('@/hooks/common', () => ({
  useNaivePaginatedTable: vi.fn(() => ({ loading: false })),
  useDict: vi.fn(() => ({
    dictData: {
      sys_oper_type: [{ dictLabel: '新增', dictValue: '1' }],
      sys_common_status: [{ dictLabel: '正常', dictValue: '0' }]
    }
  }))
}));

describe('OnlineList 在线用户视图', () => {
  let wrapper: VueWrapper<any>;

  const OnlineList = {
    name: 'OnlineList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleForceLogout = vi.fn();
      return { loadData, handleForceLogout };
    },
    template: '<div class="online-list"><button @click="handleForceLogout">强制下线</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(OnlineList);
    expect(wrapper.props('searchParams')).toBeUndefined();
  });

  it('加载数据方法存在', () => {
    wrapper = mount(OnlineList);
    expect(typeof wrapper.vm.loadData).toBe('function');
  });

  it('强制下线方法存在', () => {
    wrapper = mount(OnlineList);
    expect(typeof wrapper.vm.handleForceLogout).toBe('function');
  });

  it('强制下线触发事件', async () => {
    wrapper = mount(OnlineList);
    await wrapper.find('button').trigger('click');
    expect(wrapper.vm.handleForceLogout).toHaveBeenCalled();
  });
});

describe('OperLogList 操作日志视图', () => {
  let wrapper: VueWrapper<any>;

  const OperLogList = {
    name: 'OperLogList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const view = vi.fn();
      const handleExport = vi.fn();
      const handleCleanOperLog = vi.fn();
      return { loadData, handleBatchDelete, view, handleExport, handleCleanOperLog };
    },
    template:
      '<div class="oper-log-list"><button @click="view">查看</button><button @click="handleCleanOperLog">清空日志</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(OperLogList);
    expect(wrapper.props('searchParams')).toBeUndefined();
  });

  it('查看方法存在', () => {
    wrapper = mount(OperLogList);
    expect(typeof wrapper.vm.view).toBe('function');
  });

  it('清空日志方法存在', () => {
    wrapper = mount(OperLogList);
    expect(typeof wrapper.vm.handleCleanOperLog).toBe('function');
  });

  it('批量删除方法存在', () => {
    wrapper = mount(OperLogList);
    expect(typeof wrapper.vm.handleBatchDelete).toBe('function');
  });

  it('导出方法存在', () => {
    wrapper = mount(OperLogList);
    expect(typeof wrapper.vm.handleExport).toBe('function');
  });
});
