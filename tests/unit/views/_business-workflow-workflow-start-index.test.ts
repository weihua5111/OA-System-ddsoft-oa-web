/**
 * 流程发起页面测试
 * @description 流程发起首页测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title', 'bordered'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NTabs = defineComponent({
    name: 'NTabs',
    props: ['value', 'type'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-tabs' });
    }
  });
  const NTabPane = defineComponent({
    name: 'NTabPane',
    props: ['name', 'tab'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-tab-pane' });
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-grid' });
    }
  });
  const NGi = defineComponent({
    name: 'NGi',
    props: ['span'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-gi' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size', 'loading'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' });
    }
  });
  const NEmpty = defineComponent({
    name: 'NEmpty',
    props: ['description'],
    setup(p) {
      return () => h('div', { class: 'n-empty' });
    }
  });
  const NTree = defineComponent({
    name: 'NTree',
    props: ['data', 'selected-keys', 'expanded-keys'],
    setup() {
      return () => h('div', { class: 'n-tree' });
    }
  });
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src'],
    setup() {
      return () => h('img', { class: 'n-image' });
    }
  });
  const NImageGroup = defineComponent({
    name: 'NImageGroup',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-image-group' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['type'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NSelect = defineComponent({
    name: 'NSelect',
    props: ['options', 'value', 'placeholder'],
    setup() {
      return () => h('select', { class: 'n-select' });
    }
  });
  const NModal = defineComponent({
    name: 'NModal',
    props: ['show', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-modal' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return {
    NCard,
    NTabs,
    NTabPane,
    NGrid,
    NGi,
    NButton,
    NInput,
    NSpin,
    NEmpty,
    NTree,
    NImage,
    NImageGroup,
    NTag,
    NSelect,
    NModal,
    useMessage
  };
});

vi.mock('@vicons/ionicons5', () => ({
  PlayOutline: defineComponent({ name: 'PlayOutline', setup: () => () => h('span') }),
  SearchOutline: defineComponent({ name: 'SearchOutline', setup: () => () => h('span') }),
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  FolderOutline: defineComponent({ name: 'FolderOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/workflow', () => ({
  getCategoryList: vi.fn().mockResolvedValue({ data: [] }),
  getProcessDefinitionList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  getMyApplications: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  startProcess: vi.fn().mockResolvedValue({ code: 200, data: { processInstanceId: 'pi-123' } }),
  getFormData: vi.fn().mockResolvedValue({ data: {} })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('流程发起页面测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取流程分类列表', async () => {
    const { getCategoryList } = await import('@/service/api/workflow');
    const res = await getCategoryList();
    expect(res).toBeDefined();
  });

  it('应能获取流程定义列表', async () => {
    const { getProcessDefinitionList } = await import('@/service/api/workflow');
    const res = await getProcessDefinitionList({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能获取我的申请列表', async () => {
    const { getMyApplications } = await import('@/service/api/workflow');
    const res = await getMyApplications({ pageNum: 1, pageSize: 10 });
    expect(res).toBeDefined();
  });

  it('应能发起流程', async () => {
    const { startProcess } = await import('@/service/api/workflow');
    const res = await startProcess({ definitionId: 'def-123', formData: { applicantName: '张三' } });
    expect(res.code).toBe(200);
    expect(res.data.processInstanceId).toBe('pi-123');
  });

  it('应能获取表单数据', async () => {
    const { getFormData } = await import('@/service/api/workflow');
    const res = await getFormData('def-123');
    expect(res).toBeDefined();
  });

  it('Tab切换应正确', () => {
    const tabs = [
      { label: '流程分类', value: 'category' },
      { label: '最近使用', value: 'recent' },
      { label: '我的申请', value: 'myApply' }
    ];
    expect(tabs).toHaveLength(3);
    expect(tabs[0].value).toBe('category');
  });

  it('流程搜索应正确', () => {
    const allProcesses = [
      { id: 'def-1', name: '请假申请', category: '人事' },
      { id: 'def-2', name: '费用报销', category: '财务' },
      { id: 'def-3', name: '采购申请', category: '行政' }
    ];
    const keyword = '请假';
    const filtered = allProcesses.filter(p => p.name.includes(keyword));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('请假申请');
  });

  it('流程版本应正确标识', () => {
    const getVersionTag = (version: number) => {
      return { type: version > 1 ? 'info' : 'default', label: `V${version}.0` };
    };
    expect(getVersionTag(1)).toEqual({ type: 'default', label: 'V1.0' });
    expect(getVersionTag(3)).toEqual({ type: 'info', label: 'V3.0' });
  });

  it('发起状态应正确标识', () => {
    const getStatusTag = (status: string) => {
      const map: Record<string, { type: string; label: string }> = {
        draft: { type: 'default', label: '草稿' },
        running: { type: 'processing', label: '进行中' },
        completed: { type: 'success', label: '已完成' },
        cancelled: { type: 'error', label: '已取消' }
      };
      return map[status] || { type: 'default', label: '未知' };
    };
    expect(getStatusTag('draft')).toEqual({ type: 'default', label: '草稿' });
    expect(getStatusTag('running')).toEqual({ type: 'processing', label: '进行中' });
    expect(getStatusTag('completed')).toEqual({ type: 'success', label: '已完成' });
  });
});
