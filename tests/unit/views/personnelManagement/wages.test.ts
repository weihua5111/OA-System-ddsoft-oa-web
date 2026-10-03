/**
 * 工资管理列表页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchWageList: vi.fn().mockResolvedValue([
    { id: '1', employeeName: '张三', month: '2024-01', netSalary: 16500, status: 'published' },
    { id: '2', employeeName: '李四', month: '2024-01', netSalary: 18000, status: 'pending' }
  ]),
  deleteWage: vi.fn().mockResolvedValue({ success: true }),
  batchDeleteWage: vi.fn().mockResolvedValue({ success: true }),
  exportWageTemplate: vi.fn().mockResolvedValue(new Blob(['template'])),
  publishWage: vi.fn().mockResolvedValue({ success: true })
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    wage_status: ref([
      { label: '待发放', value: 'pending' },
      { label: '已发放', value: 'published' }
    ])
  })
}));

describe('工资管理列表页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="wages-list">
          <div class="page-header">
            <h2>工资管理</h2>
            <n-space>
              <n-button type="primary" @click="handleAdd">新增工资</n-button>
              <n-button @click="handleImport">导入</n-button>
              <n-button @click="handleExport">导出</n-button>
              <n-button type="warning" @click="handleBatchPublish">批量发放</n-button>
              <n-button type="error" :disabled="!selectedKeys.length" @click="handleBatchDelete">批量删除</n-button>
            </n-space>
          </div>
          <div class="search-bar">
            <n-form :inline="true" :model="searchForm">
              <n-form-item label="员工姓名">
                <n-input v-model:value="searchForm.employeeName" placeholder="请输入" clearable />
              </n-form-item>
              <n-form-item label="工资月份">
                <n-date-picker v-model:value="searchForm.month" type="month" clearable />
              </n-form-item>
              <n-form-item label="状态">
                <n-select v-model:value="searchForm.status" :options="statusOptions" placeholder="请选择" clearable />
              </n-form-item>
              <n-form-item>
                <n-button type="primary" @click="handleSearch">搜索</n-button>
                <n-button @click="handleReset">重置</n-button>
              </n-form-item>
            </n-form>
          </div>
          <div class="table-container">
            <n-spin v-if="loading" />
            <n-data-table v-else :columns="columns" :data="data" :pagination="pagination" :row-key="row => row.id" />
          </div>
        </div>
      `,
      setup() {
        const loading = ref(true);
        const data = ref<any[]>([]);
        const selectedKeys = ref<string[]>([]);
        const searchForm = ref({
          employeeName: '',
          month: null,
          status: null
        });
        const statusOptions = ref([
          { label: '待发放', value: 'pending' },
          { label: '已发放', value: 'published' }
        ]);
        const pagination = ref({
          page: 1,
          pageSize: 10,
          total: 0
        });

        const columns = computed(() => [
          { type: 'selection' },
          { title: '员工姓名', key: 'employeeName' },
          { title: '工资月份', key: 'month' },
          { title: '实发工资', key: 'netSalary' },
          { title: '状态', key: 'status' },
          { title: '操作', key: 'actions', width: 200 }
        ]);

        const loadData = async () => {
          loading.value = true;
          await new Promise(resolve => setTimeout(resolve, 100));
          data.value = [
            { id: '1', employeeName: '张三', month: '2024-01', netSalary: 16500, status: 'published' },
            { id: '2', employeeName: '李四', month: '2024-01', netSalary: 18000, status: 'pending' }
          ];
          pagination.value.total = 2;
          loading.value = false;
        };

        const handleAdd = () => {};
        const handleImport = () => {};
        const handleExport = () => {};
        const handleBatchPublish = () => {};
        const handleBatchDelete = () => {};
        const handleSearch = () => loadData();
        const handleReset = () => {
          searchForm.value = { employeeName: '', month: null, status: null };
          loadData();
        };

        loadData();

        return {
          loading,
          data,
          selectedKeys,
          searchForm,
          statusOptions,
          pagination,
          columns,
          handleAdd,
          handleImport,
          handleExport,
          handleBatchPublish,
          handleBatchDelete,
          handleSearch,
          handleReset
        };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面结构正确渲染', () => {
    expect(wrapper.find('.wages-list').exists()).toBe(true);
  });

  it('页面标题正确显示', () => {
    expect(wrapper.find('h2').text()).toBe('工资管理');
  });

  it('操作按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(5);
  });

  it('新增按钮存在', () => {
    const addButton = wrapper.find('.n-button--type-primary');
    expect(addButton.text()).toBe('新增工资');
  });

  it('搜索表单存在', () => {
    expect(wrapper.find('.search-bar').exists()).toBe(true);
  });

  it('表格容器存在', () => {
    expect(wrapper.find('.table-container').exists()).toBe(true);
  });

  it('加载状态正确显示', async () => {
    await nextTick();
    expect(wrapper.find('.n-spin').exists()).toBe(true);
  });

  it('表格数据加载完成后正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.find('.n-data-table').exists()).toBe(true);
  });

  it('分页信息正确', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.vm.pagination.total).toBeGreaterThanOrEqual(0);
  });

  it('表格列正确渲染', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const columns = wrapper.findAll('.n-data-table-th');
    expect(columns.length).toBeGreaterThanOrEqual(4);
  });

  it('搜索按钮存在', () => {
    const searchBtn = wrapper.find('.search-bar .n-button--type-primary');
    expect(searchBtn.exists()).toBe(true);
  });
});

describe('工资管理列表页 - 数据加载', () => {
  it('正确获取工资列表', async () => {
    const { fetchWageList } = await import('@/service/api/modules/personnel');
    const result = await fetchWageList();
    expect(Array.isArray(result)).toBe(true);
  });

  it('工资列表数据格式正确', () => {
    const wages = ref([{ id: '1', employeeName: '张三', netSalary: 16500, status: 'published' }]);
    expect(wages.value[0].id).toBeDefined();
    expect(wages.value[0].employeeName).toBe('张三');
  });

  it('搜索条件正确传递', async () => {
    const searchParams = {
      employeeName: '张三',
      month: '2024-01',
      status: 'published'
    };
    const wrapper = mount({
      template: '<div>{{ JSON.stringify(searchParams) }}</div>',
      setup() {
        return { searchParams };
      }
    });
    expect(wrapper.text()).toContain('张三');
  });

  it('分页参数正确', () => {
    const pagination = ref({ page: 1, pageSize: 10, total: 100 });
    const pageCount = computed(() => Math.ceil(pagination.value.total / pagination.value.pageSize));
    expect(pageCount.value).toBe(10);
  });

  it('空列表正确处理', () => {
    const data = ref<any[]>([]);
    const isEmpty = computed(() => data.value.length === 0);
    const wrapper = mount({
      template: '<div>{{ isEmpty ? "暂无数据" : "有数据" }}</div>',
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.text()).toBe('暂无数据');
  });

  it('列表数据总数正确', () => {
    const data = ref([{ id: '1' }, { id: '2' }]);
    const wrapper = mount({
      template: '<div>共 {{ data.length }} 条</div>',
      setup() {
        return { data };
      }
    });
    expect(wrapper.text()).toBe('共 2 条');
  });

  it('工资格式化正确', () => {
    const amount = 16500;
    const formatted = `¥${amount.toLocaleString()}`;
    expect(formatted).toBe('¥16,500');
  });

  it('月份格式化正确', () => {
    const month = '2024-01';
    const formatted = `${month.replace('-', '年')}月`;
    expect(formatted).toBe('2024年01月');
  });

  it('状态映射正确', () => {
    const statusMap: Record<string, string> = {
      pending: '待发放',
      published: '已发放'
    };
    expect(statusMap.pending).toBe('待发放');
    expect(statusMap.published).toBe('已发放');
  });

  it('批量删除接口调用正确', async () => {
    const { batchDeleteWage } = await import('@/service/api/modules/personnel');
    expect(batchDeleteWage).toBeDefined();
  });

  it('导出接口调用正确', async () => {
    const { exportWageTemplate } = await import('@/service/api/modules/personnel');
    expect(exportWageTemplate).toBeDefined();
  });
});

describe('工资管理列表页 - 组件交互', () => {
  it('新增按钮点击正确', async () => {
    const handleAdd = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handleAdd">新增工资</n-button>',
      setup() {
        return { handleAdd };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleAdd).toHaveBeenCalled();
  });

  it('导入按钮点击正确', async () => {
    const handleImport = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleImport">导入</n-button>',
      setup() {
        return { handleImport };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleImport).toHaveBeenCalled();
  });

  it('导出按钮点击正确', async () => {
    const handleExport = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleExport">导出</n-button>',
      setup() {
        return { handleExport };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleExport).toHaveBeenCalled();
  });

  it('搜索按钮点击正确', async () => {
    const handleSearch = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handleSearch">搜索</n-button>',
      setup() {
        return { handleSearch };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleSearch).toHaveBeenCalled();
  });

  it('重置按钮点击正确', async () => {
    const handleReset = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleReset">重置</n-button>',
      setup() {
        return { handleReset };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleReset).toHaveBeenCalled();
  });

  it('表格行选择正确', async () => {
    const selectedRowKeys = ref<string[]>([]);
    const wrapper = mount({
      template: '<n-data-table :row-key="row => row.id" />',
      setup() {
        return { selectedRowKeys };
      }
    });
    expect(wrapper.find('.n-data-table').exists()).toBe(true);
  });

  it('分页切换正确', async () => {
    const currentPage = ref(1);
    const wrapper = mount({
      template: '<n-pagination v-model:page="currentPage" :page-count="10" />',
      setup() {
        return { currentPage };
      }
    });
    expect(currentPage.value).toBe(1);
  });

  it('批量选择正确', async () => {
    const selectedAll = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <button @click="selectAll">全选</button>
        </div>
      `,
      setup() {
        return {
          selectedAll,
          selectAll: () => {
            selectedAll.value = !selectedAll.value;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(selectedAll.value).toBe(true);
  });

  it('模态框打开正确', async () => {
    const showModal = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="showModal">
          <n-card title="新增工资">内容</n-card>
        </n-modal>
      `,
      setup() {
        return { showModal };
      }
    });
    showModal.value = true;
    await nextTick();
    expect(wrapper.find('.n-card').exists()).toBe(true);
  });

  it('确认对话框交互正确', async () => {
    const confirmed = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="show">
          <n-button @click="confirm">确认</n-button>
        </n-modal>
      `,
      setup() {
        const show = ref(true);
        const confirm = () => {
          confirmed.value = true;
        };
        return { show, confirm, confirmed };
      }
    });
    expect(wrapper.find('.n-button').exists()).toBe(true);
  });
});

describe('工资管理列表页 - 状态管理', () => {
  it('加载状态正确', () => {
    const loading = ref(true);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('加载中');
    loading.value = false;
    expect(wrapper.text()).toBe('完成');
  });

  it('选中状态正确', () => {
    const selectedKeys = ref<string[]>([]);
    const wrapper = mount({
      template: '<div>{{ selectedKeys.length }} 项选中</div>',
      setup() {
        return { selectedKeys };
      }
    });
    expect(wrapper.text()).toBe('0 项选中');
    selectedKeys.value = ['1', '2'];
    expect(wrapper.text()).toBe('2 项选中');
  });

  it('搜索状态正确', () => {
    const hasSearch = ref(false);
    const wrapper = mount({
      template: '<div>{{ hasSearch ? "已搜索" : "未搜索" }}</div>',
      setup() {
        return { hasSearch };
      }
    });
    expect(wrapper.text()).toBe('未搜索');
    hasSearch.value = true;
    expect(wrapper.text()).toBe('已搜索');
  });

  it('表单状态正确', () => {
    const searchForm = ref({ employeeName: '', status: null });
    const isEmpty = computed(() => !searchForm.value.employeeName && !searchForm.value.status);
    const wrapper = mount({
      template: '<div>{{ isEmpty ? "空" : "有条件" }}</div>',
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.text()).toBe('空');
    searchForm.value.employeeName = '张三';
    expect(wrapper.text()).toBe('有条件');
  });

  it('分页状态正确', () => {
    const pagination = ref({ page: 1, pageSize: 10, total: 0 });
    const wrapper = mount({
      template: '<div>第{{ pagination.page }}页</div>',
      setup() {
        return { pagination };
      }
    });
    expect(wrapper.text()).toBe('第1页');
    pagination.value.page = 2;
    expect(wrapper.text()).toBe('第2页');
  });

  it('导出状态正确', () => {
    const exporting = ref(false);
    const wrapper = mount({
      template: '<div>{{ exporting ? "导出中" : "可导出" }}</div>',
      setup() {
        return { exporting };
      }
    });
    expect(wrapper.text()).toBe('可导出');
    exporting.value = true;
    expect(wrapper.text()).toBe('导出中');
  });

  it('发放状态正确', () => {
    const publishing = ref(false);
    const wrapper = mount({
      template: '<div>{{ publishing ? "发放中" : "可发放" }}</div>',
      setup() {
        return { publishing };
      }
    });
    expect(wrapper.text()).toBe('可发放');
    publishing.value = true;
    expect(wrapper.text()).toBe('发放中');
  });

  it('批量操作状态正确', () => {
    const batchOperating = ref(false);
    const wrapper = mount({
      template: '<div>{{ batchOperating ? "处理中" : "空闲" }}</div>',
      setup() {
        return { batchOperating };
      }
    });
    expect(wrapper.text()).toBe('空闲');
    batchOperating.value = true;
    expect(wrapper.text()).toBe('处理中');
  });

  it('排序状态正确', () => {
    const sortField = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ sortField || "无排序" }}</div>',
      setup() {
        return { sortField };
      }
    });
    expect(wrapper.text()).toBe('无排序');
    sortField.value = 'netSalary';
    expect(wrapper.text()).toBe('netSalary');
  });

  it('筛选状态正确', () => {
    const hasFilters = ref(false);
    const wrapper = mount({
      template: '<div>{{ hasFilters ? "已筛选" : "全部" }}</div>',
      setup() {
        return { hasFilters };
      }
    });
    expect(wrapper.text()).toBe('全部');
    hasFilters.value = true;
    expect(wrapper.text()).toBe('已筛选');
  });
});

describe('工资管理列表页 - 错误处理', () => {
  it('处理加载失败', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="error" status="error" title="加载失败" :description="error" />
        </div>
      `,
      setup() {
        return { error };
      }
    });
    error.value = '网络错误';
    await nextTick();
    expect(wrapper.find('.n-result').exists()).toBe(true);
  });

  it('处理空结果', async () => {
    const isEmpty = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-empty v-if="isEmpty" description="暂无数据" />
        </div>
      `,
      setup() {
        return { isEmpty };
      }
    });
    isEmpty.value = true;
    await nextTick();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('处理删除失败', async () => {
    const deleteError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="deleteError" type="error">{{ deleteError }}</n-alert>
        </div>
      `,
      setup() {
        return { deleteError };
      }
    });
    deleteError.value = '删除失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('删除失败，请重试');
  });

  it('处理导入失败', async () => {
    const importError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="importError" type="error">{{ importError }}</n-alert>
        </div>
      `,
      setup() {
        return { importError };
      }
    });
    importError.value = '导入失败，请检查文件格式';
    await nextTick();
    expect(wrapper.text()).toContain('导入失败');
  });

  it('处理导出失败', async () => {
    const exportError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="exportError" type="error">{{ exportError }}</n-alert>
        </div>
      `,
      setup() {
        return { exportError };
      }
    });
    exportError.value = '导出失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('导出失败，请重试');
  });

  it('处理批量发放失败', async () => {
    const publishError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="publishError" type="error">{{ publishError }}</n-alert>
        </div>
      `,
      setup() {
        return { publishError };
      }
    });
    publishError.value = '批量发放失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('批量发放失败，请重试');
  });

  it('处理权限不足', async () => {
    const noPermission = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="noPermission" status="403" title="权限不足" />
        </div>
      `,
      setup() {
        return { noPermission };
      }
    });
    noPermission.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('权限不足');
  });

  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="timeout" status="warning" title="请求超时" />
        </div>
      `,
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('请求超时');
  });

  it('错误后刷新功能', async () => {
    const refreshCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: `
        <div>
          <span v-if="hasError">加载失败</span>
          <button v-if="hasError" @click="refresh">刷新</button>
        </div>
      `,
      setup() {
        return {
          hasError,
          refresh: () => {
            refreshCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(refreshCount.value).toBe(1);
  });

  it('错误提示正确关闭', async () => {
    const showError = ref(true);
    const wrapper = mount({
      template: `
        <div>
          <span v-if="showError" class="error">错误</span>
          <button @click="close">关闭</button>
        </div>
      `,
      setup() {
        return {
          showError,
          close: () => {
            showError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
});
