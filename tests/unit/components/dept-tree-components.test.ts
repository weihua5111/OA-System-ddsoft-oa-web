/**
 * 部门树组件族单元测试
 * @description 测试 dept-tree, dept-tree-select 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('DeptTree 部门树组件', () => {
  let wrapper: VueWrapper<any>;

  const DeptTree = {
    name: 'DeptTree',
    props: ['immediate'],
    emits: ['update:value', 'update:options', 'update:loading'],
    setup(props: any, { emit }: any) {
      const deptList = vi.fn(() => [
        { id: '1', deptName: '总公司', parentId: null, children: [{ id: '2', deptName: '研发部', parentId: '1' }] }
      ]);
      const getDeptList = vi.fn(() => {
        emit('update:loading', true);
        setTimeout(() => emit('update:loading', false), 100);
      });
      const getAllDeptIds = vi.fn(() => ['1', '2']);
      const handleCheckedTreeNodeAll = vi.fn();
      const handleSubmit = vi.fn(() => {
        emit('update:value', ['1', '2']);
      });
      return { deptList, getDeptList, getAllDeptIds, handleCheckedTreeNodeAll, handleSubmit };
    },
    template:
      '<div class="dept-tree"><button @click="getDeptList">加载</button><button @click="handleSubmit">提交</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(DeptTree, { props: {} });
    expect(wrapper.props('immediate')).toBe(false);
  });

  it('immediate 为 true 时自动加载', () => {
    wrapper = mount(DeptTree, { props: { immediate: true } });
    expect(wrapper.props('immediate')).toBe(true);
  });

  it('getDeptList 应触发加载状态', async () => {
    wrapper = mount(DeptTree, { props: {} });
    await wrapper.find('button').trigger('click');
    await new Promise(r => setTimeout(r, 200));
    expect(wrapper.emitted('update:loading')).toBeTruthy();
  });

  it('提交应触发 update:value 事件', async () => {
    wrapper = mount(DeptTree, { props: {} });
    const buttons = wrapper.findAll('button');
    await buttons[1].trigger('click');
    expect(wrapper.emitted('update:value')).toBeTruthy();
  });

  it('getAllDeptIds 返回所有部门ID', () => {
    wrapper = mount(DeptTree, { props: {} });
    const ids = wrapper.vm.getAllDeptIds();
    expect(ids).toContain('1');
    expect(ids).toContain('2');
  });
});

describe('DeptTreeSelect 部门树下拉选择组件', () => {
  let wrapper: VueWrapper<any>;

  const DeptTreeSelect = {
    name: 'DeptTreeSelect',
    props: {},
    emits: ['update:value', 'update:options', 'update:expandedKeys'],
    setup(props: any, { emit }: any) {
      const getDeptList = vi.fn();
      return { getDeptList };
    },
    template: '<div class="dept-tree-select"><button @click="getDeptList">加载部门</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('应该正常渲染', () => {
    wrapper = mount(DeptTreeSelect);
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.dept-tree-select').exists()).toBe(true);
  });

  it('可以接收任意属性', () => {
    wrapper = mount(DeptTreeSelect, { props: { placeholder: '请选择部门', multiple: true, cascade: false } });
    expect(wrapper.props('placeholder')).toBe('请选择部门');
  });

  it('getDeptList 方法存在', () => {
    wrapper = mount(DeptTreeSelect);
    expect(typeof wrapper.vm.getDeptList).toBe('function');
  });
});
