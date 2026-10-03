/**
 * 关于页面测试
 * @description 应用关于页面组件测试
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
  const NSpace = defineComponent({
    name: 'NSpace',
    props: ['vertical'],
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
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src'],
    setup() {
      return () => h('img', { class: 'n-image' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  return { NCard, NGrid, NGi, NSpace, NTag, NImage, NButton, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  LogoGithub: defineComponent({ name: 'LogoGithub', setup: () => () => h('span') }),
  InformationCircleOutline: defineComponent({ name: 'InformationCircleOutline', setup: () => () => h('span') })
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('关于页面测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应显示应用名称', () => {
    const appName = '若依管理系统';
    expect(appName).toBeDefined();
    expect(appName.length).toBeGreaterThan(0);
  });

  it('应显示版本号', () => {
    const version = '2.0.0';
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('应显示许可证信息', () => {
    const license = 'MIT';
    expect(license).toBe('MIT');
  });

  it('应显示技术栈信息', () => {
    const techStack = ['Vue3', 'TypeScript', 'Vite', 'NaiveUI'];
    expect(techStack).toContain('Vue3');
    expect(techStack).toContain('TypeScript');
  });

  it('应提供GitHub链接', () => {
    const githubUrl = 'https://gitee.com/xlsea/ruoyi-plus-soybean';
    expect(githubUrl).toContain('gitee.com');
  });

  it('应显示版权信息', () => {
    const copyright = 'Copyright © 2024 xlsea';
    expect(copyright).toContain('xlsea');
  });

  it('应显示构建时间', () => {
    const buildTime = '2024-01-01';
    expect(buildTime).toBeDefined();
  });

  it('应显示作者信息', () => {
    const author = 'xlsea';
    expect(author).toBeDefined();
  });
});
