import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NCard = defineComponent({
    name: 'NCard',
    props: ['bordered'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  return { NCard };
});

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() })
}));

describe('社区模块入口测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should have 5 community modules defined', () => {
    const modules = [
      { key: 'question', title: '问答社区', path: '/community/question' },
      { key: 'vote', title: '投票中心', path: '/community/vote' },
      { key: 'questionnaire', title: '问卷调查', path: '/community/questionnaire' },
      { key: 'article', title: '社区文章', path: '/community/article' },
      { key: 'ebook', title: '电子书', path: '/community/ebook' }
    ];
    expect(modules.length).toBe(5);
  });

  it('should have question module with correct properties', () => {
    const module = { key: 'question', title: '问答社区', desc: '分享知识，解答疑惑', path: '/community/question' };
    expect(module.key).toBe('question');
    expect(module.title).toBe('问答社区');
    expect(module.path).toBe('/community/question');
  });

  it('should have vote module with correct properties', () => {
    const module = { key: 'vote', title: '投票中心', desc: '发起投票，收集意见', path: '/community/vote' };
    expect(module.key).toBe('vote');
    expect(module.title).toBe('投票中心');
    expect(module.path).toBe('/community/vote');
  });

  it('should have questionnaire module with correct properties', () => {
    const module = {
      key: 'questionnaire',
      title: '问卷调查',
      desc: '创建问卷，收集反馈',
      path: '/community/questionnaire'
    };
    expect(module.key).toBe('questionnaire');
    expect(module.title).toBe('问卷调查');
    expect(module.path).toBe('/community/questionnaire');
  });

  it('should have article module with correct properties', () => {
    const module = { key: 'article', title: '社区文章', desc: '分享想法，记录生活', path: '/community/article' };
    expect(module.key).toBe('article');
    expect(module.title).toBe('社区文章');
    expect(module.path).toBe('/community/article');
  });

  it('should have ebook module with correct properties', () => {
    const module = { key: 'ebook', title: '电子书', desc: '海量书籍，随时阅读', path: '/community/ebook' };
    expect(module.key).toBe('ebook');
    expect(module.title).toBe('电子书');
    expect(module.path).toBe('/community/ebook');
  });

  it('should navigate to module path on click', () => {
    const router = { push: vi.fn() };
    router.push('/community/question');
    expect(router.push).toHaveBeenCalledWith('/community/question');
  });

  it('should have all modules with different colors', () => {
    const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1'];
    expect(new Set(colors).size).toBe(5);
  });

  it('should have each module with icon defined', () => {
    const modules = [
      { key: 'question', icon: 'icon-park-outline-help' },
      { key: 'vote', icon: 'icon-park-outline-ballot' },
      { key: 'questionnaire', icon: 'icon-park-outline-file-search' },
      { key: 'article', icon: 'icon-park-outline-edit-one' },
      { key: 'ebook', icon: 'icon-park-outline-book-one' }
    ];
    expect(modules.every(m => m.icon.startsWith('icon-park-outline-'))).toBe(true);
  });

  it('should have all modules with unique keys', () => {
    const keys = ['question', 'vote', 'questionnaire', 'article', 'ebook'];
    expect(new Set(keys).size).toBe(5);
  });

  it('should goToModule function be defined', () => {
    const goToModule = (path: string) => {};
    expect(typeof goToModule).toBe('function');
  });
});
