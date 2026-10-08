/**
 * 20261008-chenweihua
 * 登录页面业务组件（biz-loginPage）用例。
 *
 * 覆盖两处「改坏了很难从画布上看出来」的行为：
 *   1. LoginPageViewer 的配置兜底与响应式刷新 —— 节点是普通对象，
 *      配置读取一旦存副本，设置面板改了配置画布不刷新；
 *   2. interactive 同时决定指针接管与 config 透传 —— 编辑态放开指针会让输入框
 *      抢走节点拖拽，预览态不放开则真实登录点不动。
 *
 * PwdLogin 依赖真实 router / auth / tab store，这里用同名 stub 顶掉：
 * 本用例验的是「登录页版式 + 配置契约」，不是登录实现本身。
 */
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LOGIN_PAGE_CONFIG } from '../../../types/business/loginPage';
import LoginPageConfigBlock from '../../panels/biz-configs/LoginPageConfigBlock.vue';
import LoginPageViewer from './LoginPageViewer.vue';

const PWD_STUB = {
  name: 'PwdLogin',
  props: ['loginConfig', 'interactive', 'hideTitle'],
  template: '<div class="pwd-stub" :data-interactive="String(interactive)" />'
};

function stubPwd() {
  return { global: { stubs: { PwdLogin: PWD_STUB } } };
}

/** 画布节点 props.config 的最小形态（type + 默认值） */
function configOf(patch: Record<string, unknown> = {}) {
  return { type: 'loginPage', ...DEFAULT_LOGIN_PAGE_CONFIG, ...patch } as any;
}

describe('LoginPageViewer 登录页面渲染', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('默认配置：品牌区、文案、页脚链接齐全，尺寸由画布给', () => {
    const wrapper = mount(LoginPageViewer, {
      props: { config: configOf(), width: 1440, height: 900, interactive: false },
      ...stubPwd()
    });
    expect(wrapper.find('.lp-hero__title').text()).toBe(DEFAULT_LOGIN_PAGE_CONFIG.systemName);
    expect(wrapper.find('.lp-hero__slogan').text()).toBe(DEFAULT_LOGIN_PAGE_CONFIG.welcomeText);
    expect(wrapper.find('.lp-form__title').text()).toBe('登录到您的账户');
    expect(wrapper.findAll('.lp-form__link')).toHaveLength(DEFAULT_LOGIN_PAGE_CONFIG.footerLinks!.length);
    const style = wrapper.find('.lp-viewer').attributes('style') ?? '';
    expect(style).toContain('width: 1440px');
    expect(style).toContain('height: 900px');
  });

  it('配置变化即时反映到画布（computed 重读 props.config，不走缓存）', async () => {
    const wrapper = mount(LoginPageViewer, {
      props: { config: configOf(), interactive: true },
      ...stubPwd()
    });
    await wrapper.setProps({ config: configOf({ systemName: '某某协同平台', welcomeText: '你好' }) });
    expect(wrapper.find('.lp-hero__title').text()).toBe('某某协同平台');
    expect(wrapper.find('.lp-hero__slogan').text()).toBe('你好');
    expect(wrapper.find('.lp-form__sub').text()).toBe('你好，请输入您的账户信息');
  });

  it('interactive 同时控制指针接管与 config 透传', async () => {
    const wrapper = mount(LoginPageViewer, {
      props: { config: configOf(), interactive: true },
      ...stubPwd()
    });
    expect(wrapper.find('.lp-viewer').attributes('style')).toContain('pointer-events: auto');
    expect(wrapper.find('.pwd-stub').attributes('data-interactive')).toBe('true');

    await wrapper.setProps({ interactive: false });
    expect(wrapper.find('.lp-viewer').attributes('style')).toContain('pointer-events: none');
    expect(wrapper.find('.pwd-stub').attributes('data-interactive')).toBe('false');
  });

  it('页脚链接为空时不渲染多余链接，页脚文字仍在', () => {
    const wrapper = mount(LoginPageViewer, {
      props: { config: configOf({ footerLinks: [] }), interactive: false },
      ...stubPwd()
    });
    expect(wrapper.findAll('.lp-form__link')).toHaveLength(0);
    expect(wrapper.find('.lp-form__footer').text()).toContain(DEFAULT_LOGIN_PAGE_CONFIG.footerText as string);
  });
});

describe('LoginPageConfigBlock 设置面板', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  function mountBlock(patch: Record<string, unknown> = {}) {
    return mount(LoginPageConfigBlock, { props: { config: configOf(patch) as any } });
  }

  it('回显：文本项与三个第三方开关按配置值渲染', () => {
    const wrapper = mountBlock({ systemName: '测试系统', weiboEnabled: true });
    expect(wrapper.find('.bcfg-block__title').text()).toBe('登录页面');
    expect(wrapper.findAll('input.bcfg-input').length).toBeGreaterThanOrEqual(20);
    expect((wrapper.find('input.bcfg-input').element as HTMLInputElement).value).toBe('测试系统');
    const checks = wrapper.findAll('input[type="checkbox"]');
    expect(checks).toHaveLength(3);
    expect((checks[2].element as HTMLInputElement).checked).toBe(true);
  });

  it('文本输入：更新本地态并只提交这一个字段', async () => {
    const wrapper = mountBlock();
    await wrapper.find('input.bcfg-input').setValue('新系统名');
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ systemName: '新系统名' });
    expect((wrapper.find('input.bcfg-input').element as HTMLInputElement).value).toBe('新系统名');
  });

  it('开关提交布尔值', async () => {
    const wrapper = mountBlock();
    await wrapper.findAll('input[type="checkbox"]')[0].setValue(false);
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ wechatEnabled: false });
  });

  it('页脚链接增 / 改 / 删都提交整份列表', async () => {
    const wrapper = mountBlock({ footerLinks: [{ text: 'A', link: '/a' }] });
    expect(wrapper.findAll('.lpc-link-row')).toHaveLength(1);

    await wrapper.findAll('.bcfg-list-add').at(-1)!.trigger('click');
    expect(wrapper.findAll('.lpc-link-row')).toHaveLength(2);
    expect((wrapper.emitted('commit')?.at(-1)?.[0] as any).footerLinks).toHaveLength(2);

    await wrapper.findAll('.lpc-link-row input')[0].setValue('B');
    expect((wrapper.emitted('commit')?.at(-1)?.[0] as any).footerLinks[0].text).toBe('B');

    await wrapper.find('.lpc-link-row .bcfg-list-action').trigger('click');
    expect(wrapper.findAll('.lpc-link-row')).toHaveLength(1);
  });

  it('外部整体替换 config 时本地态同步（换节点 / 撤销重做）', async () => {
    const wrapper = mountBlock({ systemName: 'A' });
    expect((wrapper.find('input.bcfg-input').element as HTMLInputElement).value).toBe('A');
    await wrapper.setProps({ config: configOf({ systemName: 'B', welcomeText: '哈喽' }) });
    await nextTick();
    expect((wrapper.find('input.bcfg-input').element as HTMLInputElement).value).toBe('B');
    expect(wrapper.findAll('input.bcfg-input').map(i => (i.element as HTMLInputElement).value)).toContain('哈喽');
  });
});
