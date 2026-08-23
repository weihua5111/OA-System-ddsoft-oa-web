/**
 * 轮播图表格 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CarouselTable from '@/views/portal/carousel/modules/carousel-table.vue';

describe('CarouselTable - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    loading: false,
    data: [],
    pagination: { page: 1, pageSize: 20, total: 0 }
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselTable, {
      props: defaultProps,
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示数据表格', () => {
    wrapper = mount(CarouselTable, {
      props: defaultProps,
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    expect(wrapper.find('n-data-table').exists()).toBe(true);
  });
});

describe('CarouselTable - 数据渲染', () => {
  it('应该正确渲染数据行', () => {
    const testData = [
      { id: 1, title: '轮播图1', status: 1 },
      { id: 2, title: '轮播图2', status: 0 }
    ];
    const wrapper = mount(CarouselTable, {
      props: { ...defaultProps, data: testData },
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    expect(wrapper.vm.data).toHaveLength(2);
  });

  it('应该显示分页信息', () => {
    const wrapper = mount(CarouselTable, {
      props: { ...defaultProps, pagination: { page: 1, pageSize: 20, total: 100 } },
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    expect(wrapper.vm.pagination.total).toBe(100);
  });
});

describe('CarouselTable - 用户交互', () => {
  it('应该触发编辑事件', async () => {
    const testData = [{ id: 1, title: '轮播图1', status: 1 }];
    const wrapper = mount(CarouselTable, {
      props: { ...defaultProps, data: testData },
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    const editBtn = wrapper.find('button');
    await editBtn?.trigger('click');
    expect(wrapper.emitted('edit')).toBeTruthy();
  });

  it('应该触发删除事件', async () => {
    const testData = [{ id: 1, title: '轮播图1', status: 1 }];
    const wrapper = mount(CarouselTable, {
      props: { ...defaultProps, data: testData },
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    const deleteBtn = wrapper.findAll('button').at(1);
    await deleteBtn?.trigger('click');
    expect(wrapper.emitted('delete')).toBeTruthy();
  });
});

describe('CarouselTable - 分页操作', () => {
  it('应该触发分页变化', async () => {
    const wrapper = mount(CarouselTable, {
      props: defaultProps,
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    await wrapper.vm.handlePageChange(2);
    expect(wrapper.emitted('page-change')).toBeTruthy();
  });

  it('应该触发每页条数变化', async () => {
    const wrapper = mount(CarouselTable, {
      props: defaultProps,
      global: { stubs: { 'n-data-table': true, 'n-spin': true } }
    });
    await wrapper.vm.handlePageSizeChange(50);
    expect(wrapper.emitted('page-size-change')).toBeTruthy();
  });
});
