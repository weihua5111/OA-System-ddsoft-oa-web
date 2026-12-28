/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 剩余 Naive UI 缺件 13 类渲染器冒烟测试：逐一挂载、关键内容/结构、交互态切换与 DomNode 分派。
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { type B2UiType, B2_UI_GROUP, B2_UI_LABELS, B2_UI_TYPES, isB2UiType } from '../../core/ui/types';
import { b2UiDefaultProps } from '../../core/ui/meta';
import StudioB2Ui from './StudioB2Ui.vue';

/** jsdom 没有 ResizeObserver；Naive UI 部分组件挂载时会创建，补一个空实现 */
class ResizeObserverStub {
  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  observe() {
    // 尺寸变化不参与断言
  }

  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  unobserve() {
    // 尺寸变化不参与断言
  }

  // eslint-disable-next-line class-methods-use-this -- 替身不需要实例状态
  disconnect() {
    // 卸载时才调用
  }
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

/** jsdom 无 canvas 2d：watermark 画水印底图走 ctx 判空降级，不让 getContext 抛 not-implemented 噪音 */
vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

function makeNode(type: B2UiType, props?: Record<string, unknown>): ComponentSchema {
  return {
    id: `n-${type}`,
    type,
    left: 0,
    top: 0,
    width: 360,
    height: 180,
    rotate: 0,
    name: B2_UI_LABELS[type],
    zIndex: 1,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: { ...b2UiDefaultProps(type), ...(props ?? {}) }
  };
}

function mountUi(type: B2UiType, options: { interactive?: boolean; props?: Record<string, unknown> } = {}) {
  return mount(StudioB2Ui, {
    props: {
      node: makeNode(type, options.props),
      revision: 0,
      interactive: options.interactive ?? false
    }
  });
}

describe('StudioB2Ui 13 类渲染冒烟', () => {
  it('13 类均可挂载，根节点带类型 / 分组标记且内容非空', async () => {
    const mounted = B2_UI_TYPES.map(type => ({ type, wrapper: mountUi(type) }));
    await nextTick();
    for (const { type, wrapper } of mounted) {
      const root = wrapper.find('.studio-b2-ui');
      expect(root.exists(), `${type} 未渲染根节点`).toBe(true);
      expect(root.attributes('data-ui-type')).toBe(type);
      expect(root.attributes('data-ui-group')).toBe(B2_UI_GROUP[type]);
      expect(wrapper.html().length, `${type} 渲染内容为空`).toBeGreaterThan(120);
      wrapper.unmount();
    }
  });

  it('展示类：popselect / scrollbar / ellipsis / qrcode / watermark 关键结构', async () => {
    const popselect = mountUi('popselect');
    await nextTick();
    expect(popselect.find('.studio-b2-display-kit__popselect').exists()).toBe(true);
    expect(popselect.text()).toContain('请选择');
    popselect.unmount();

    const scrollbar = mountUi('scrollbar');
    await nextTick();
    expect(scrollbar.find('.n-scrollbar').exists()).toBe(true);
    expect(scrollbar.text()).toContain('第一行内容');
    expect(scrollbar.text()).toContain('第六行内容');
    scrollbar.unmount();

    const ellipsis = mountUi('ellipsis');
    await nextTick();
    expect(ellipsis.find('.studio-b2-display-kit__ellipsis').exists()).toBe(true);
    expect(ellipsis.text()).toContain('这是一段较长的文本内容');
    ellipsis.unmount();

    const qrcode = mountUi('qrcode');
    await nextTick();
    const qr = qrcode.find('.studio-b2-display-kit__qrcode');
    expect(qr.exists()).toBe(true);
    expect(qr.find('svg[role="img"]').exists()).toBe(true);
    expect(qr.find('canvas').exists()).toBe(false);
    qrcode.unmount();

    const qrcodeCanvas = mountUi('qrcode', { props: { type: 'canvas' } });
    await nextTick();
    expect(qrcodeCanvas.find('.studio-b2-display-kit__qrcode canvas').exists()).toBe(true);
    qrcodeCanvas.unmount();

    const watermark = mountUi('watermark');
    await nextTick();
    expect(watermark.find('.studio-b2-display-kit__watermark').exists()).toBe(true);
    expect(watermark.find('.studio-b2-display-kit__watermark-body').text()).toBe('受保护内容区域');
    watermark.unmount();
  });

  it('展示类：anchor / backTop / floatButton / affix 关键结构', async () => {
    const anchor = mountUi('anchor');
    await nextTick();
    expect(anchor.find('.n-anchor').exists()).toBe(true);
    expect(anchor.text()).toContain('基础信息');
    expect(anchor.text()).toContain('权限设置');
    anchor.unmount();

    const backTop = mountUi('backTop');
    await nextTick();
    expect(backTop.find('.studio-b2-display-kit__backtop').exists()).toBe(true);
    expect(backTop.find('.studio-b2-display-kit__backtop-anchor').exists()).toBe(true);
    await nextTick();
    expect(backTop.text()).toContain('回到顶部');
    backTop.unmount();

    const floatButton = mountUi('floatButton');
    await nextTick();
    expect(floatButton.find('.studio-b2-display-kit__float').exists()).toBe(true);
    expect(floatButton.find('.n-float-button').exists()).toBe(true);
    expect(floatButton.find('.studio-b2-display-kit__float-label').text()).toBe('新建');
    floatButton.unmount();

    const affix = mountUi('affix');
    await nextTick();
    expect(affix.find('.studio-b2-display-kit__affix').exists()).toBe(true);
    expect(affix.text()).toContain('固顶内容');
    affix.unmount();
  });

  it('表单类：mention / inputOtp 渲染受控控件', async () => {
    const mention = mountUi('mention', { interactive: true, props: { value: '你好 @张', prefix: '@' } });
    await nextTick();
    expect(mention.find('.n-mention').exists()).toBe(true);
    const mentionInput = mention.find('.n-mention input');
    expect(mentionInput.exists()).toBe(true);
    expect((mentionInput.element as HTMLInputElement).value).toBe('你好 @张');
    expect((mentionInput.element as HTMLInputElement).placeholder).toBe('输入 @ 提及成员');
    mention.unmount();

    const otp = mountUi('inputOtp', { interactive: true, props: { value: '12', length: 4 } });
    await nextTick();
    expect(otp.find('.n-input-otp').exists()).toBe(true);
    const otpInputs = otp.findAll('.n-input-otp input');
    expect(otpInputs).toHaveLength(4);
    expect((otpInputs[0].element as HTMLInputElement).value).toBe('1');
    expect((otpInputs[1].element as HTMLInputElement).value).toBe('2');
    expect((otpInputs[2].element as HTMLInputElement).value).toBe('');
    otp.unmount();
  });

  it('导航/其他类：menu / carousel 关键结构', async () => {
    const menu = mountUi('menu');
    await nextTick();
    expect(menu.find('.studio-b2-layout-kit__menu').exists()).toBe(true);
    expect(menu.find('.n-menu').exists()).toBe(true);
    expect(menu.text()).toContain('工作台');
    expect(menu.text()).toContain('项目管理');
    expect(menu.text()).toContain('系统设置');
    menu.unmount();

    const carousel = mountUi('carousel');
    await nextTick();
    expect(carousel.find('.n-carousel').exists()).toBe(true);
    expect(carousel.findAll('.studio-b2-layout-kit__slide').length).toBeGreaterThanOrEqual(3);
    expect(carousel.text()).toContain('轮播图 1');
    expect(carousel.text()).toContain('轮播图 3');
    carousel.unmount();
  });
});

describe('StudioB2Ui 编辑态 / 预览态与响应', () => {
  it('interactive=false 时根节点禁用指针', async () => {
    const wrapper = mountUi('menu', { interactive: false });
    await nextTick();
    const root = wrapper.find('.studio-b2-ui');
    expect(root.attributes('data-interactive')).toBe('0');
    expect(root.attributes('style')).toContain('pointer-events: none');
    wrapper.unmount();
  });

  it('interactive=true 时根节点恢复指针事件', async () => {
    const wrapper = mountUi('menu', { interactive: true });
    await nextTick();
    const root = wrapper.find('.studio-b2-ui');
    expect(root.attributes('data-interactive')).toBe('1');
    expect(root.attributes('style')).toContain('pointer-events: auto');
    wrapper.unmount();
  });

  it('节点 props / revision 变化时重新渲染', async () => {
    const wrapper = mountUi('floatButton');
    await nextTick();
    expect(wrapper.find('.studio-b2-display-kit__float-label').text()).toBe('新建');
    await wrapper.setProps({
      node: makeNode('floatButton', { label: '导出' }),
      revision: 1
    });
    await nextTick();
    expect(wrapper.find('.studio-b2-display-kit__float-label').text()).toBe('导出');
    wrapper.unmount();
  });
});

describe('B2 类型判定与 DomNode 分派', () => {
  it('isB2UiType 对 13 类全部成立，非 B2 类型为 false', () => {
    for (const type of B2_UI_TYPES) {
      expect(isB2UiType(type), `${type} 未被识别为 B2`).toBe(true);
    }
    expect(isB2UiType('rect')).toBe(false);
    expect(isB2UiType('pageHeader')).toBe(false);
    expect(isB2UiType('chart')).toBe(false);
  });

  it('DomNode.vue 通过 isB2UiType 分派到 StudioB2Ui 渲染分支', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const source = readFileSync(resolve(here, '../../engine/dom/DomNode.vue'), 'utf8');
    expect(source).toMatch(/function isB2UiNode\(\):\s*boolean\s*\{\s*return isB2UiType\(props\.node\.type\);/);
    expect(source).toContain('<StudioB2Ui v-else-if="isB2UiNode()"');
  });
});
