// src/views/hr/components/__tests__/hr-sensitive.spec.ts
// 20261115-chenweihua：R19 回归——「明文查看需授权且留痕」意味着每次明文展示都必须由一次
// 新的点击产生并 emit('view')。值换人 / 授权变化后若沿用旧 revealed，明文会免点击复显且不留痕。
import { mount } from '@vue/test-utils';
import { NButton } from 'naive-ui';
import { describe, expect, it } from 'vitest';
import HrSensitive from '../hr-sensitive.vue';
import { maskPhone } from '../../demo/logic';

// vitest 只挂 @vitejs/plugin-vue，没有 unplugin-vue-components，模板里自动按需的 NButton
// 解析不到（组件本体按 R6 不手动 import）。仅在本测试文件显式注册真组件，走真实点击契约。
const globalConfig = { components: { NButton } };

type SensitiveProps = { value: string; kind: 'idCard' | 'phone' | 'bank'; canView: boolean };

function mountSensitive(props: SensitiveProps) {
  return mount(HrSensitive, { props, global: globalConfig });
}

describe('HrSensitive', () => {
  it('canView=true 初始显示掩码，点击查看后显示明文并留痕一次', async () => {
    const wrapper = mountSensitive({ value: '13812345678', kind: 'phone', canView: true });
    expect(wrapper.text()).toContain(maskPhone('13812345678'));
    expect(wrapper.text()).not.toContain('13812345678');

    await wrapper.find('button').trigger('click');
    expect(wrapper.text()).toContain('13812345678');
    expect(wrapper.emitted('view')).toHaveLength(1);
  });

  it('明文态换 value 后回掩码，再点查看累计留痕两次（R19）', async () => {
    const wrapper = mountSensitive({ value: '13812345678', kind: 'phone', canView: true });
    await wrapper.find('button').trigger('click');
    expect(wrapper.text()).toContain('13812345678');

    await wrapper.setProps({ value: '13987654321' });
    expect(wrapper.text()).toContain(maskPhone('13987654321'));
    expect(wrapper.text()).not.toContain('13987654321');

    await wrapper.find('button').trigger('click');
    expect(wrapper.text()).toContain('13987654321');
    expect(wrapper.emitted('view')).toHaveLength(2);
  });

  it('明文态授权收回再恢复（角色切走再切回）后回掩码，需重新点击并再次留痕（R19）', async () => {
    const wrapper = mountSensitive({ value: '13812345678', kind: 'phone', canView: true });
    await wrapper.find('button').trigger('click');
    expect(wrapper.text()).toContain('13812345678');

    await wrapper.setProps({ canView: false });
    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('13812345678');

    await wrapper.setProps({ canView: true });
    expect(wrapper.text()).toContain(maskPhone('13812345678'));
    expect(wrapper.text()).not.toContain('13812345678');

    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('view')).toHaveLength(2);
  });

  it('canView=false 不渲染查看按钮且始终掩码', () => {
    const wrapper = mountSensitive({ value: '13812345678', kind: 'phone', canView: false });
    expect(wrapper.find('button').exists()).toBe(false);
    expect(wrapper.text()).toContain(maskPhone('13812345678'));
    expect(wrapper.text()).not.toContain('13812345678');
    expect(wrapper.emitted('view')).toBeUndefined();
  });
});
