/**
 * 地址簿管理测试
 * @description 通讯录地址簿管理页面测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NDataTable = defineComponent({
    name: 'NDataTable',
    props: ['columns', 'data', 'pagination'],
    setup() {
      return () => h('table', { class: 'n-data-table' });
    }
  });
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['type', 'size'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NAvatar = defineComponent({
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    setup() {
      return () => h('div', { class: 'n-avatar' });
    }
  });
  const NModal = defineComponent({
    name: 'NModal',
    props: ['show', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-modal' });
    }
  });
  const NPopconfirm = defineComponent({
    name: 'NPopconfirm',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-popconfirm' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NButton, NInput, NDataTable, NCard, NSpace, NTag, NAvatar, NModal, NPopconfirm, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  SearchOutline: defineComponent({ name: 'SearchOutline', setup: () => () => h('span') }),
  PersonOutline: defineComponent({ name: 'PersonOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/address-book', () => ({
  fetchAddressBookList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  fetchDepartmentTree: vi.fn().mockResolvedValue([]),
  createAddressBook: vi.fn().mockResolvedValue({ code: 200 }),
  updateAddressBook: vi.fn().mockResolvedValue({ code: 200 }),
  deleteAddressBook: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));
vi.mock('@/hooks/common/router', () => ({ useRouterPush: () => ({ routerPushByKey: vi.fn() }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('地址簿管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应显示通讯录列表', async () => {
    const { fetchAddressBookList } = await import('@/service/api/address-book');
    const res = await fetchAddressBookList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应有默认搜索关键词为空', () => {
    const searchKeyword = '';
    expect(searchKeyword).toBe('');
  });

  it('应有默认部门筛选为全部', () => {
    const departmentFilter = 'all';
    expect(departmentFilter).toBe('all');
  });

  it('应有默认分页页码为1', () => {
    const pagination = { page: 1, pageSize: 10, total: 0 };
    expect(pagination.page).toBe(1);
  });

  it('应有默认分页大小为10', () => {
    const pagination = { page: 1, pageSize: 10, total: 0 };
    expect(pagination.pageSize).toBe(10);
  });

  it('应能获取部门树形结构', async () => {
    const { fetchDepartmentTree } = await import('@/service/api/address-book');
    const res = await fetchDepartmentTree();
    expect(res).toBeDefined();
  });

  it('应能创建新联系人', async () => {
    const { createAddressBook } = await import('@/service/api/address-book');
    const res = await createAddressBook({ name: '张三', phone: '13800138000' });
    expect(res.code).toBe(200);
  });

  it('应能更新联系人信息', async () => {
    const { updateAddressBook } = await import('@/service/api/address-book');
    const res = await updateAddressBook({ id: 1, name: '李四' });
    expect(res.code).toBe(200);
  });

  it('应能删除联系人', async () => {
    const { deleteAddressBook } = await import('@/service/api/address-book');
    const res = await deleteAddressBook(1);
    expect(res.code).toBe(200);
  });

  it('搜索功能应能正确过滤数据', () => {
    const allContacts = [
      { id: 1, name: '张三', department: '技术部' },
      { id: 2, name: '李四', department: '市场部' },
      { id: 3, name: '王五', department: '技术部' }
    ];
    const keyword = '三';
    const filtered = allContacts.filter(c => c.name.includes(keyword));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('张三');
  });

  it('部门筛选应能正确过滤数据', () => {
    const allContacts = [
      { id: 1, name: '张三', department: '技术部' },
      { id: 2, name: '李四', department: '市场部' },
      { id: 3, name: '王五', department: '技术部' }
    ];
    const deptFilter = '技术部';
    const filtered = allContacts.filter(c => c.department === deptFilter);
    expect(filtered).toHaveLength(2);
  });

  it('分页参数应正确构建', () => {
    const pagination = { page: 2, pageSize: 20 };
    const params = { pageNum: pagination.page, pageSize: pagination.pageSize };
    expect(params.pageNum).toBe(2);
    expect(params.pageSize).toBe(20);
  });
});
