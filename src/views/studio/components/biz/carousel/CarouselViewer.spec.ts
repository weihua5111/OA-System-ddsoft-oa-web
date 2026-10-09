/**
 * 20261009-chenweihua
 * CarouselViewer 渲染回归测试。
 *
 * 锁定 P0-2 修复：四种样式均以 `item.id || index` 作为 key，
 * 重复 src（无 id）时不再产生 key 冲突，列表项全部渲染。
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import CarouselViewer from './CarouselViewer.vue';

/** 无 id、src 重复的两张图：旧实现（key=src）会在控制台报 duplicate key */
const duplicateImages = [
  { src: '/img/a.png', title: '甲' },
  { src: '/img/a.png', title: '乙' },
  { src: '/img/b.png', title: '丙' }
];

describe('CarouselViewer 渲染', () => {
  it('grid 样式：重复 src 也全部渲染且无 key 冲突', () => {
    const errors: string[] = [];
    const onError = (msg: string) => errors.push(msg);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(onError);

    const wrapper = mount(CarouselViewer, {
      props: { config: { type: 'carousel', style: 'grid', images: duplicateImages } }
    });

    const items = wrapper.findAll('.carousel-viewer__grid-item');
    expect(items).toHaveLength(3);
    expect(wrapper.find('.carousel-viewer__grid').exists()).toBe(true);

    // 无 duplicate key 类告警
    expect(errors.some(e => /key/i.test(e))).toBe(false);
    consoleError.mockRestore();
  });

  it('list 样式：重复 src 的标题均渲染', () => {
    const wrapper = mount(CarouselViewer, {
      props: { config: { type: 'carousel', style: 'list', images: duplicateImages } }
    });
    const info = wrapper.findAll('.carousel-viewer__list-item h5');
    expect(info.map(el => el.text())).toEqual(['甲', '乙', '丙']);
  });
});
