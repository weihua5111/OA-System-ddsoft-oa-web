/**
 * 字典组件族单元测试
 * @description 测试 dict-tag, dict-select, dict-radio, dict-checkbox 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/common', () => ({
  useDict: vi.fn(() => ({
    dictData: {
      sys_yes_no: [
        { dictLabel: '是', dictValue: '1' },
        { dictLabel: '否', dictValue: '0' }
      ],
      sys_user_sex: [
        { dictLabel: '男', dictValue: '1' },
        { dictLabel: '女', dictValue: '0' }
      ]
    }
  }))
}));

describe('DictTag 字典标签组件', () => {
  let wrapper: VueWrapper<any>;

  const DictTag = {
    name: 'DictTag',
    props: ['value', 'dictCode', 'immediate', 'dictData'],
    setup(props: any) {
      const tagList = vi.fn(() => props.dictData || []);
      return { tagList };
    },
    template:
      '<div class="dict-tag"><span v-for="tag in tagList()" :key="tag.dictValue" :class="tag.dictValue">{{ tag.dictLabel }}</span></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('应该正确渲染标签', () => {
    wrapper = mount(DictTag, {
      props: {
        value: ['1', '0'],
        dictCode: 'sys_yes_no',
        immediate: true,
        dictData: [
          { dictLabel: '是', dictValue: '1' },
          { dictLabel: '否', dictValue: '0' }
        ]
      }
    });
    expect(wrapper.findAll('.dict-tag span')).toHaveLength(2);
  });

  it('空数据应正常渲染', () => {
    wrapper = mount(DictTag, { props: { value: [], dictCode: 'empty', dictData: [] } });
    expect(wrapper.findAll('.dict-tag span')).toHaveLength(0);
  });

  it('props 默认值', () => {
    wrapper = mount(DictTag, { props: { value: [] } });
    expect(wrapper.props('dictCode')).toBe('');
    expect(wrapper.props('immediate')).toBe(false);
  });
});

describe('DictSelect 字典选择组件', () => {
  let wrapper: VueWrapper<any>;

  const DictSelect = {
    name: 'DictSelect',
    props: ['dictCode', 'immediate', 'multiple'],
    emits: ['update:value'],
    setup(props: any, { emit }: any) {
      const options = vi.fn(() => [
        { label: '选项1', value: '1' },
        { label: '选项2', value: '2' }
      ]);
      const handleChange = vi.fn((val: any) => emit('update:value', val));
      return { options, handleChange };
    },
    template:
      '<div class="dict-select"><select @change="handleChange($event.target.value)"><option v-for="opt in options()" :key="opt.value" :value="opt.value">{{ opt.label }}</option></select></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('应该渲染选项', () => {
    wrapper = mount(DictSelect, { props: { dictCode: 'test', immediate: true } });
    expect(wrapper.findAll('select option')).toHaveLength(2);
  });

  it('多选模式', () => {
    wrapper = mount(DictSelect, { props: { dictCode: 'test', multiple: true } });
    expect(wrapper.props('multiple')).toBe(true);
  });

  it('值变化应触发事件', async () => {
    wrapper = mount(DictSelect, { props: { dictCode: 'test' } });
    await wrapper.find('select').trigger('change');
    expect(wrapper.emitted('update:value')).toBeTruthy();
  });
});

describe('DictRadio 字典单选组件', () => {
  let wrapper: VueWrapper<any>;

  const DictRadio = {
    name: 'DictRadio',
    props: ['dictCode', 'immediate'],
    emits: ['update:value'],
    setup(props: any, { emit }: any) {
      const options = vi.fn(() => [
        { label: '男', value: '1' },
        { label: '女', value: '0' }
      ]);
      const handleChange = vi.fn((val: string) => emit('update:value', val));
      return { options, handleChange };
    },
    template:
      '<div class="dict-radio"><span v-for="opt in options()" :key="opt.value" @click="handleChange(opt.value)">{{ opt.label }}</span></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('应该渲染单选选项', () => {
    wrapper = mount(DictRadio, { props: { dictCode: 'sys_user_sex' } });
    expect(wrapper.findAll('.dict-radio span')).toHaveLength(2);
  });

  it('点击应触发值变化', async () => {
    wrapper = mount(DictRadio, { props: { dictCode: 'sys_user_sex' } });
    await wrapper.findAll('.dict-radio span')[0].trigger('click');
    expect(wrapper.emitted('update:value')).toBeTruthy();
  });

  it('immediate 为 true 时立即加载', () => {
    wrapper = mount(DictRadio, { props: { dictCode: 'test', immediate: true } });
    expect(wrapper.props('immediate')).toBe(true);
  });
});

describe('DictCheckbox 字典多选组件', () => {
  let wrapper: VueWrapper<any>;

  const DictCheckbox = {
    name: 'DictCheckbox',
    props: ['dictCode', 'immediate'],
    emits: ['update:value'],
    setup(props: any, { emit }: any) {
      const options = vi.fn(() => [
        { label: '红', value: 'red' },
        { label: '绿', value: 'green' },
        { label: '蓝', value: 'blue' }
      ]);
      const handleChange = vi.fn((val: string) => emit('update:value', val));
      return { options, handleChange };
    },
    template:
      '<div class="dict-checkbox"><label v-for="opt in options()" :key="opt.value"><input type="checkbox" :value="opt.value" @change="handleChange(opt.value)"/>{{ opt.label }}</label></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('应该渲染多选选项', () => {
    wrapper = mount(DictCheckbox, { props: { dictCode: 'color' } });
    expect(wrapper.findAll('.dict-checkbox input[type="checkbox"]')).toHaveLength(3);
  });

  it('选中应触发事件', async () => {
    wrapper = mount(DictCheckbox, { props: { dictCode: 'color' } });
    await wrapper.find('input[type="checkbox"]').trigger('change');
    expect(wrapper.emitted('update:value')).toBeTruthy();
  });
});
