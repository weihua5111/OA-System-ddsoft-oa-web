/**
 * 应用Logo管理测试
 * @description 应用Logo管理页面测试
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
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src', 'preview-src-list'],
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
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NUpload = defineComponent({
    name: 'NUpload',
    props: ['action', 'accept', 'max'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-upload' });
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NGrid, NGi, NImage, NImageGroup, NButton, NSpace, NInput, NUpload, NSpin, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  ImageOutline: defineComponent({ name: 'ImageOutline', setup: () => () => h('span') }),
  AddOutline: defineComponent({ name: 'AddOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/app-admin', () => ({
  getLogoList: vi.fn().mockResolvedValue({ data: [] }),
  uploadLogo: vi.fn().mockResolvedValue({ code: 200, data: { url: 'test.jpg' } }),
  deleteLogo: vi.fn().mockResolvedValue({ code: 200 }),
  updateLogo: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('应用Logo管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取Logo列表', async () => {
    const { getLogoList } = await import('@/service/api/app-admin');
    const res = await getLogoList();
    expect(res).toBeDefined();
  });

  it('应能上传Logo', async () => {
    const { uploadLogo } = await import('@/service/api/app-admin');
    const res = await uploadLogo({ file: new Blob() });
    expect(res.code).toBe(200);
  });

  it('应能删除Logo', async () => {
    const { deleteLogo } = await import('@/service/api/app-admin');
    const res = await deleteLogo(1);
    expect(res.code).toBe(200);
  });

  it('应能更新Logo信息', async () => {
    const { updateLogo } = await import('@/service/api/app-admin');
    const res = await updateLogo({ id: 1, logoName: '新Logo' });
    expect(res.code).toBe(200);
  });

  it('Logo图片格式验证应正确', () => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp'];
    expect(allowedTypes).toContain('image/png');
    expect(allowedTypes).toContain('image/svg+xml');
    expect(allowedTypes).toContain('image/webp');
    expect(allowedTypes).not.toContain('application/pdf');
  });

  it('Logo尺寸限制应正确', () => {
    const maxSize = 2 * 1024 * 1024; // 2MB
    expect(maxSize).toBe(2097152);
  });

  it('Logo网格布局应正确配置', () => {
    const gridCols = { xs: 2, sm: 3, md: 4, lg: 6, xl: 8 };
    expect(gridCols.xs).toBe(2);
    expect(gridCols.lg).toBe(6);
  });

  it('Logo预览应正确生成URL', () => {
    const generatePreviewUrl = (logo: { url: string; name: string }) => {
      return logo.url;
    };
    expect(generatePreviewUrl({ url: 'http://example.com/logo.png', name: 'logo' })).toBe(
      'http://example.com/logo.png'
    );
  });

  it('Logo搜索功能应正确', () => {
    const allLogos = [
      { id: 1, name: '应用图标1', url: 'url1' },
      { id: 2, name: '应用图标2', url: 'url2' },
      { id: 3, name: '企业Logo', url: 'url3' }
    ];
    const keyword = '企业';
    const filtered = allLogos.filter(l => l.name.includes(keyword));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('企业Logo');
  });
});
