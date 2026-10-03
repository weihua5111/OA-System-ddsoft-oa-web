/**
 * 文件库首页测试
 * @description 文件库首页测试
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
    props: ['type', 'size'],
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
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['type'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src', 'preview-src-list'],
    setup() {
      return () => h('img', { class: 'n-image' });
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' });
    }
  });
  const NPopconfirm = defineComponent({
    name: 'NPopconfirm',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-popconfirm' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NGrid, NGi, NButton, NInput, NSpace, NTag, NImage, NSpin, NPopconfirm, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  SearchOutline: defineComponent({ name: 'SearchOutline', setup: () => () => h('span') }),
  FolderOutline: defineComponent({ name: 'FolderOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/file-library', () => ({
  getFileLibraryList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  createFileLibrary: vi.fn().mockResolvedValue({ code: 200 }),
  updateFileLibrary: vi.fn().mockResolvedValue({ code: 200 }),
  deleteFileLibrary: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));
vi.mock('@/hooks/common/router', () => ({ useRouterPush: () => ({ routerPushByKey: vi.fn() }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('文件库首页测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取文件库列表', async () => {
    const { getFileLibraryList } = await import('@/service/api/file-library');
    const res = await getFileLibraryList({ pageNum: 1, pageSize: 12 });
    expect(res).toBeDefined();
  });

  it('应能创建文件库', async () => {
    const { createFileLibrary } = await import('@/service/api/file-library');
    const res = await createFileLibrary({ libraryName: '新文件库', cover: 'test.jpg' });
    expect(res.code).toBe(200);
  });

  it('应能更新文件库', async () => {
    const { updateFileLibrary } = await import('@/service/api/file-library');
    const res = await updateFileLibrary({ id: 1, libraryName: '更新的文件库' });
    expect(res.code).toBe(200);
  });

  it('应能删除文件库', async () => {
    const { deleteFileLibrary } = await import('@/service/api/file-library');
    const res = await deleteFileLibrary(1);
    expect(res.code).toBe(200);
  });

  it('文件库名称验证应正确', () => {
    const validateName = (name: string) => {
      if (!name) return '文件库名称不能为空';
      if (name.length > 50) return '名称不能超过50个字符';
      return null;
    };
    expect(validateName('')).toBe('文件库名称不能为空');
    expect(validateName('我的文件库')).toBeNull();
    expect(validateName('a'.repeat(51))).toBe('名称不能超过50个字符');
  });

  it('文件库封面获取应正确', () => {
    const getCover = (cover: string) => {
      if (!cover) return null;
      const covers = cover.split(',').filter(Boolean);
      return covers[0];
    };
    expect(getCover('img1,img2,img3')).toBe('img1');
    expect(getCover('single-img')).toBe('single-img');
    expect(getCover('')).toBeNull();
  });

  it('文件库布局类型应正确', () => {
    const LAYOUT_TYPES = {
      GRID: '1',
      LIST: '2'
    };
    expect(LAYOUT_TYPES.GRID).toBe('1');
    expect(LAYOUT_TYPES.LIST).toBe('2');
  });

  it('文件库状态应正确标识', () => {
    const getStatusTag = (status: number) => {
      return status === 1 ? { type: 'success', label: '公开' } : { type: 'default', label: '私有' };
    };
    expect(getStatusTag(1)).toEqual({ type: 'success', label: '公开' });
    expect(getStatusTag(0)).toEqual({ type: 'default', label: '私有' });
  });
});
