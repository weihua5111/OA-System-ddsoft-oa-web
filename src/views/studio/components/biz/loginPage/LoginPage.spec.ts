/**
 * 20261008-chenweihua
 * 登录页面业务组件（biz-loginPage）用例。
 *
 * 本组件按需求收窄成**只有一个登录框**（无左侧品牌区、无页脚），用例跟着只盯三件事：
 *   1. 登录框文案按配置渲染、缺字段落默认值；
 *   2. 配置变化即时刷到画布（节点是普通对象，配置读取一旦存副本就不刷新）；
 *   3. interactive 同时决定指针接管与 config 透传 —— 编辑态放开指针会让输入框
 *      抢走节点拖拽，预览态不放开则真实登录点不动。
 *
 * PwdLogin 依赖真实 router / auth / tab store，这里用同名 stub 顶掉：
 * 本用例验的是「登录框版式 + 配置契约」，不是登录实现本身。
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

/** 画布节点 props.config 的最小形态（默认值 + 字面量 type 收窄，与素材工厂产出一致） */
function configOf(patch: Record<string, unknown> = {}) {
  return { ...DEFAULT_LOGIN_PAGE_CONFIG, ...patch, type: 'loginPage' } as any;
}

describe('LoginPageViewer 登录框渲染', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('只有登录框：标题、副标题、真实登录表单，尺寸由画布给', () => {
    const wrapper = mount(LoginPageViewer, {
      props: { config: configOf(), width: 460, height: 620, interactive: false },
      ...stubPwd()
    });
    expect(wrapper.find('.lp-card__title').text()).toBe('登录到您的账户');
    expect(wrapper.find('.lp-card__sub').text()).toBe('欢迎回来，请输入您的账户信息');
    expect(wrapper.find('.pwd-stub').exists()).toBe(true);
    const style = wrapper.find('.lp-viewer').attributes('style') ?? '';
    expect(style).toContain('width: 460px');
    expect(style).toContain('height: 620px');
  });

  it('左侧品牌区与页脚都已移除（收窄后不再渲染）', () => {
    const wrapper = mount(LoginPageViewer, { props: { config: configOf(), interactive: false }, ...stubPwd() });
    expect(wrapper.find('.lp-hero').exists()).toBe(false);
    expect(wrapper.find('.lp-hero__logo-ph').exists()).toBe(false);
    expect(wrapper.find('.lp-card__footer').exists()).toBe(false);
  });

  it('配置变化即时反映到画布（computed 重读 props.config，不走缓存）', async () => {
    const wrapper = mount(LoginPageViewer, { props: { config: configOf(), interactive: true }, ...stubPwd() });
    expect(wrapper.find('.lp-card__sub').text()).toBe('欢迎回来，请输入您的账户信息');
    await wrapper.setProps({ config: configOf({ welcomeText: '你好' }) });
    expect(wrapper.find('.lp-card__sub').text()).toBe('你好，请输入您的账户信息');
  });

  it('interactive 同时控制指针接管与 config 透传', async () => {
    const wrapper = mount(LoginPageViewer, { props: { config: configOf(), interactive: true }, ...stubPwd() });
    expect(wrapper.find('.lp-viewer').attributes('style')).toContain('pointer-events: auto');
    expect(wrapper.find('.pwd-stub').attributes('data-interactive')).toBe('true');

    await wrapper.setProps({ interactive: false });
    expect(wrapper.find('.lp-viewer').attributes('style')).toContain('pointer-events: none');
    expect(wrapper.find('.pwd-stub').attributes('data-interactive')).toBe('false');
  });

  it('7 种样式各挂一个 is-* 根类，缺省落 system', async () => {
    const wrapper = mount(LoginPageViewer, { props: { config: configOf(), interactive: false }, ...stubPwd() });
    const classesOf = () => wrapper.find('.lp-viewer').classes();
    expect(classesOf()).toContain('is-system');

    // 逐个切样式（不写循环：eslint 的 no-await-in-loop 会拦）
    await wrapper.setProps({ config: configOf({ loginStyle: 'default' }) });
    expect(classesOf()).toContain('is-default');
    await wrapper.setProps({ config: configOf({ loginStyle: 'feishu' }) });
    expect(classesOf()).toContain('is-feishu');
    await wrapper.setProps({ config: configOf({ loginStyle: 'modern' }) });
    expect(classesOf()).toContain('is-modern');
    await wrapper.setProps({ config: configOf({ loginStyle: 'darktech' }) });
    expect(classesOf()).toContain('is-darktech');
    await wrapper.setProps({ config: configOf({ loginStyle: 'minimal' }) });
    expect(classesOf()).toContain('is-minimal');
    await wrapper.setProps({ config: configOf({ loginStyle: 'gradient' }) });
    expect(classesOf()).toContain('is-gradient');

    // 老数据没有 loginStyle 字段时也要落默认样式，不能渲染成裸卡片
    await wrapper.setProps({ config: { ...DEFAULT_LOGIN_PAGE_CONFIG, loginStyle: undefined, type: 'loginPage' } });
    expect(classesOf()).toContain('is-system');
  });

  it('间距走 CSS 变量：默认 12，可调，越界与脏值被夹紧', async () => {
    const wrapper = mount(LoginPageViewer, { props: { config: configOf(), interactive: false }, ...stubPwd() });
    const varOf = () => wrapper.find('.lp-viewer').attributes('style') ?? '';

    expect(varOf()).toContain('--lp-form-gap: 12px');

    await wrapper.setProps({ config: configOf({ formGap: 30 }) });
    expect(varOf()).toContain('--lp-form-gap: 30px');

    // 越界夹紧
    await wrapper.setProps({ config: configOf({ formGap: 999 }) });
    expect(varOf()).toContain('--lp-form-gap: 40px');
    await wrapper.setProps({ config: configOf({ formGap: -10 }) });
    expect(varOf()).toContain('--lp-form-gap: 0px');

    // 脏值（老数据/手改）落回默认，不能让 CSS 变量变成 NaN
    await wrapper.setProps({ config: configOf({ formGap: undefined }) });
    expect(varOf()).toContain('--lp-form-gap: 12px');
    await wrapper.setProps({ config: configOf({ formGap: 'abc' }) });
    expect(varOf()).toContain('--lp-form-gap: 12px');
  });
});

describe('LoginPageConfigBlock 设置面板', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  function mountBlock(patch: Record<string, unknown> = {}) {
    return mount(LoginPageConfigBlock, { props: { config: configOf(patch) as any } });
  }

  it('只暴露登录框相关项：13 个文本 + 3 个第三方开关 + 间距控件，无品牌/页脚项', () => {
    const wrapper = mountBlock({ weiboEnabled: true });
    expect(wrapper.find('.bcfg-block__title').text()).toBe('登录页面');
    // 只数文本输入：间距的数字框也带 .bcfg-input，用 type 收窄
    expect(wrapper.findAll('input.bcfg-input[type="text"]')).toHaveLength(13);
    expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(3);
    expect(wrapper.findAll('.lpc-style')).toHaveLength(7);
    expect(wrapper.findAll('input[type="range"]')).toHaveLength(1);

    const labels = wrapper.findAll('.bcfg-label, .bcfg-check span').map(n => n.text());
    expect(labels).toContain('登录框样式');
    expect(labels).toContain('输入框上下间距');
    expect(labels).toContain('欢迎语');
    expect(labels).toContain('登录按钮文字');
    expect(labels).not.toContain('系统名称');
    expect(labels).not.toContain('Logo 链接');
    expect(labels).not.toContain('页脚文字');
    expect(wrapper.find('.lpc-link-row').exists()).toBe(false);
    expect(wrapper.find('input[type="file"]').exists()).toBe(false);
  });

  it('输入框间距：默认回显 12，滑块与数字框都能提交', async () => {
    const wrapper = mountBlock();
    const num = wrapper.find('.lpc-gap__num');
    expect((num.element as HTMLInputElement).value).toBe('12');

    // 滑块拖动即提交（实时预览）
    await wrapper.find('input[type="range"]').setValue('30');
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ formGap: 30 });
    await nextTick();
    expect((wrapper.find('.lpc-gap__num').element as HTMLInputElement).value).toBe('30');

    // 数字框输入越界值要被夹紧
    await wrapper.find('.lpc-gap__num').setValue('999');
    await wrapper.find('.lpc-gap__num').trigger('change');
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ formGap: 40 });

    // 负数同样夹紧到下限
    await wrapper.find('.lpc-gap__num').setValue('-5');
    await wrapper.find('.lpc-gap__num').trigger('change');
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ formGap: 0 });
  });

  it('样式选择器：7 个选项，选中态跟随配置，点击提交 loginStyle', async () => {
    const wrapper = mountBlock();
    const styles = wrapper.findAll('.lpc-style');
    expect(styles).toHaveLength(7);
    // 默认 system 选中
    expect(styles[0].classes()).toContain('is-active');
    expect(styles[0].text()).toContain('系统当前版');

    await styles[5].trigger('click');
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ loginStyle: 'minimal' });
    await nextTick();
    expect(wrapper.findAll('.lpc-style')[5].classes()).toContain('is-active');
    expect(wrapper.findAll('.lpc-style')[0].classes()).not.toContain('is-active');
  });

  it('回显：缺字段落默认值，有值按配置显示', () => {
    const wrapper = mountBlock({ welcomeText: '测试欢迎语' });
    // 只看文本输入：间距的数字框排在最前且也带 .bcfg-input
    const inputs = wrapper.findAll('input.bcfg-input[type="text"]');
    expect((inputs[0].element as HTMLInputElement).value).toBe('测试欢迎语');
    expect((inputs[0].element as HTMLInputElement).placeholder).toBe('欢迎回来');
    // 未配置的项回显默认值，而不是空串
    expect((inputs[3].element as HTMLInputElement).value).toBe(DEFAULT_LOGIN_PAGE_CONFIG.loginButtonText);
  });

  it('文本输入：更新本地态并只提交这一个字段', async () => {
    const wrapper = mountBlock();
    const first = wrapper.find('input.bcfg-input[type="text"]');
    await first.setValue('新欢迎语');
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ welcomeText: '新欢迎语' });
    expect((first.element as HTMLInputElement).value).toBe('新欢迎语');
  });

  it('开关提交布尔值', async () => {
    const wrapper = mountBlock();
    await wrapper.findAll('input[type="checkbox"]')[0].setValue(false);
    expect(wrapper.emitted('commit')?.at(-1)?.[0]).toEqual({ wechatEnabled: false });
  });

  it('外部整体替换 config 时本地态同步（换节点 / 撤销重做）', async () => {
    const wrapper = mountBlock({ welcomeText: 'A', formGap: 20 });
    const selector = 'input.bcfg-input[type="text"]';
    expect((wrapper.find(selector).element as HTMLInputElement).value).toBe('A');
    expect((wrapper.find('.lpc-gap__num').element as HTMLInputElement).value).toBe('20');

    await wrapper.setProps({ config: configOf({ welcomeText: 'B', loginButtonText: '立即登录', formGap: 4 }) });
    await nextTick();
    expect((wrapper.find(selector).element as HTMLInputElement).value).toBe('B');
    expect(wrapper.findAll(selector).map(i => (i.element as HTMLInputElement).value)).toContain('立即登录');
    // 间距也要跟着换节点同步
    expect((wrapper.find('.lpc-gap__num').element as HTMLInputElement).value).toBe('4');
  });
});
