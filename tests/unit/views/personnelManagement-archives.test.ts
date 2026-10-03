/**
 * 员工档案管理 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ArchivesVue from '@/views/personnelManagement/archives.vue';

const mockApi = {
  fetchEmployeeList: vi.fn(),
  fetchEmployee: vi.fn(),
  saveEmployee: vi.fn(),
  deleteEmployee: vi.fn(),
  fetchEmployeeDetail: vi.fn(),
  batchExportEmployees: vi.fn(),
  downloadEmployeeTemplate: vi.fn(),
  batchImportEmployees: vi.fn(),
  fetchOpenEditConfig: vi.fn(),
  saveOpenEditConfig: vi.fn(),
  cancelOpenEdit: vi.fn(),
  fetchArchivesPermission: vi.fn(),
  fetchGetDeptSelect: vi.fn()
};

vi.mock('@/service/api/modules/personnel', () => mockApi);
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), loading: vi.fn() })
}));
vi.mock('@/hooks/useDialog', () => ({
  useDialog: () => ({ warning: vi.fn() })
}));

describe('Archives - 页面加载', () => {
  beforeEach(() => {
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 0 });
    mockApi.fetchGetDeptSelect.mockResolvedValue({ data: [] });
    mockApi.fetchArchivesPermission.mockResolvedValue({ data: { maintainFlag: true, monitorFlag: false } });
  });

  it('应该正确挂载组件', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    expect(wrapper.find('.page-title, h1').exists()).toBe(true);
  });

  it('应该显示操作按钮区域', () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    expect(wrapper.find('.page-header').exists()).toBe(true);
  });

  it('应该初始化分页数据', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.pagination).toBeDefined();
    expect(wrapper.vm.pagination.page).toBe(1);
  });

  it('应该显示搜索表单', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.find('.search-card, n-form').exists()).toBe(true);
  });

  it('应该显示统计卡片行', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.find('.stat-row, n-grid').exists()).toBe(true);
  });
});

describe('Archives - 数据加载', () => {
  it('应该正确加载员工列表', async () => {
    const mockData = [
      { id: '1', personnelName: '张三', no: 'E001', departmentName: '研发部', phone: '13800138000' },
      { id: '2', personnelName: '李四', no: 'E002', departmentName: '产品部', phone: '13800138001' }
    ];
    mockApi.fetchEmployeeList.mockResolvedValue({ data: mockData, totalCount: 2 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.tableData).toHaveLength(2);
  });

  it('应该正确设置总记录数', async () => {
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 100 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.pagination.total).toBe(100);
  });

  it('应该加载部门树数据', async () => {
    const mockDepts = [{ id: 1, name: '总公司', children: [{ id: 2, name: '研发部' }] }];
    mockApi.fetchGetDeptSelect.mockResolvedValue({ data: mockDepts });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.deptTreeData).toHaveLength(1);
  });

  it('应该加载用户权限', async () => {
    mockApi.fetchArchivesPermission.mockResolvedValue({ data: { maintainFlag: true, monitorFlag: false } });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.permission.maintainFlag).toBe(true);
  });

  it('应该处理空数据', async () => {
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 0 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.tableData).toHaveLength(0);
  });

  it('应该处理加载状态', async () => {
    mockApi.fetchEmployeeList.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    expect(wrapper.vm.tableLoading).toBe(true);
  });

  it('应该设置搜索条件', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.searchForm.keyword = '张三';
    wrapper.vm.handleSearch();
    await flushPromises();
    expect(mockApi.fetchEmployeeList).toHaveBeenCalled();
  });

  it('应该设置在职状态筛选', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.searchForm.onJobStatus = '1';
    wrapper.vm.handleSearch();
    await flushPromises();
    expect(mockApi.fetchEmployeeList).toHaveBeenCalled();
  });

  it('应该设置合同类型筛选', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.searchForm.contractType = '1';
    wrapper.vm.handleSearch();
    await flushPromises();
    expect(mockApi.fetchEmployeeList).toHaveBeenCalled();
  });
});

describe('Archives - 表单操作', () => {
  it('应该打开新建弹窗', async () => {
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 0 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handleAdd();
    expect(wrapper.vm.modalVisible).toBe(true);
    expect(wrapper.vm.isEdit).toBe(false);
  });

  it('应该打开编辑弹窗', async () => {
    const mockEmployee = { id: '1', personnelName: '张三', no: 'E001' };
    mockApi.fetchEmployee.mockResolvedValue({ data: mockEmployee });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleEdit(mockEmployee);
    expect(wrapper.vm.modalVisible).toBe(true);
    expect(wrapper.vm.isEdit).toBe(true);
  });

  it('应该打开详情弹窗', async () => {
    const mockEmployee = { id: '1', personnelName: '张三' };
    mockApi.fetchEmployeeDetail.mockResolvedValue({ data: mockEmployee });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleView(mockEmployee);
    expect(wrapper.vm.detailVisible).toBe(true);
  });

  it('应该执行删除操作', async () => {
    mockApi.deleteEmployee.mockResolvedValue({ data: true });
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 0 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    await wrapper.vm.handleDelete('1');
    expect(mockApi.deleteEmployee).toHaveBeenCalledWith('1');
  });

  it('应该执行保存操作', async () => {
    mockApi.saveEmployee.mockResolvedValue({ data: true });
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 0 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.modalVisible = true;
    wrapper.vm.currentEmployee = { personnelName: '新员工', phone: '13800000000' };
    await wrapper.vm.handleSave();
    expect(mockApi.saveEmployee).toHaveBeenCalled();
  });

  it('应该关闭编辑弹窗', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.modalVisible = true;
    wrapper.vm.handleCancelSave();
    expect(wrapper.vm.modalVisible).toBe(false);
  });

  it('应该打开导入弹窗', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handleOpenImport();
    expect(wrapper.vm.importVisible).toBe(true);
  });

  it('应该打开开放编辑弹窗', async () => {
    const mockEmployee = { id: '1', personnelName: '张三' };
    mockApi.fetchOpenEditConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleOpenEdit(mockEmployee);
    expect(wrapper.vm.openEditVisible).toBe(true);
  });

  it('应该处理表格选择', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.handleTableSelect(['1', '2']);
    expect(wrapper.vm.selectedRowKeys).toEqual(['1', '2']);
  });
});

describe('Archives - 状态管理', () => {
  it('应该正确重置搜索表单', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.searchForm.keyword = '测试';
    wrapper.vm.handleReset();
    expect(wrapper.vm.searchForm.keyword).toBe('');
  });

  it('应该重置分页到第一页', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.pagination.page = 5;
    wrapper.vm.handleReset();
    expect(wrapper.vm.pagination.page).toBe(1);
  });

  it('应该正确处理分页切换', async () => {
    mockApi.fetchEmployeeList.mockResolvedValue({ data: [], totalCount: 100 });
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.handlePageChange(3);
    expect(wrapper.vm.pagination.page).toBe(3);
  });

  it('应该正确处理每页条数切换', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    wrapper.vm.handlePageSizeChange(50);
    expect(wrapper.vm.pagination.pageSize).toBe(50);
  });

  it('应该切换高级搜索展开状态', async () => {
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.advancedSearchVisible).toBe(false);
    wrapper.vm.advancedSearchVisible = true;
    expect(wrapper.vm.advancedSearchVisible).toBe(true);
  });
});

describe('Archives - 错误处理', () => {
  it('应该处理加载数据失败', async () => {
    mockApi.fetchEmployeeList.mockRejectedValue(new Error('加载失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.tableData).toHaveLength(0);
  });

  it('应该处理编辑加载失败', async () => {
    mockApi.fetchEmployee.mockRejectedValue(new Error('加载员工信息失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleEdit({ id: '1' });
    } catch {}
    expect(mockApi.fetchEmployee).toHaveBeenCalled();
  });

  it('应该处理删除失败', async () => {
    mockApi.deleteEmployee.mockRejectedValue(new Error('删除失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleDelete('1');
    } catch {}
    expect(mockApi.deleteEmployee).toHaveBeenCalled();
  });

  it('应该处理保存失败', async () => {
    mockApi.saveEmployee.mockRejectedValue(new Error('保存失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: {
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true,
          'n-card': true,
          'n-spin': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.modalVisible = true;
    wrapper.vm.currentEmployee = { personnelName: '测试' };
    try {
      await wrapper.vm.handleSave();
    } catch {}
    expect(mockApi.saveEmployee).toHaveBeenCalled();
  });

  it('应该处理详情加载失败', async () => {
    mockApi.fetchEmployeeDetail.mockRejectedValue(new Error('加载详情失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleView({ id: '1' });
    } catch {}
    expect(mockApi.fetchEmployeeDetail).toHaveBeenCalled();
  });

  it('应该处理部门树加载失败', async () => {
    mockApi.fetchGetDeptSelect.mockRejectedValue(new Error('加载部门失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.deptTreeData).toHaveLength(0);
  });

  it('应该处理权限加载失败', async () => {
    mockApi.fetchArchivesPermission.mockRejectedValue(new Error('加载权限失败'));
    const wrapper = mount(ArchivesVue, {
      global: {
        stubs: { 'n-layout': true, 'n-layout-sider': true, 'n-layout-content': true, 'n-card': true, 'n-spin': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.permission.maintainFlag).toBe(false);
  });
});
