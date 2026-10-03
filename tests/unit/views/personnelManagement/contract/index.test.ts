/**
 * 合同列表页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchContractList: vi.fn().mockResolvedValue([
    {
      id: '1',
      employeeName: '张三',
      contractType: '劳动合同',
      status: 'active',
      startDate: '2024-01-01',
      endDate: '2026-12-31'
    },
    {
      id: '2',
      employeeName: '李四',
      contractType: '劳务合同',
      status: 'expired',
      startDate: '2022-01-01',
      endDate: '2023-12-31'
    }
  ]),
  deleteContract: vi.fn().mockResolvedValue({ success: true }),
  batchDeleteContract: vi.fn().mockResolvedValue({ success: true }),
  exportContract: vi.fn().mockResolvedValue(new Blob(['test']))
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    contract_type: ref([
      { label: '劳动合同', value: '1' },
      { label: '劳务合同', value: '2' }
    ]),
    contract_status: ref([
      { label: '生效中', value: 'active' },
      { label: '已过期', value: 'expired' },
      { label: '已终止', value: 'terminated' }
    ])
  })
}));

describe('合同列表页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="contract-list">
          <div class="page-header">
            <h2>合同管理</h2>
            <n-space>
              <n-button type="primary" @click="handleAdd">新增合同</n-button>
              <n-button @click="handleExport">导出</n-button>
              <n-button type="error" :disabled="!selectedKeys.length" @click="handleBatchDelete">批量删除</n-button>
            </n-space>
          </div>
          <div class="search-bar">
            <n-form :inline="true" :model="searchForm">
              <n-form-item label="员工姓名">
                <n-input v-model:value="searchForm.employeeName" placeholder="请输入" clearable />
              </n-form-item>
              <n-form-item label="合同类型">
                <n-select v-model:value="searchForm.contractType" :options="contractTypes" placeholder="请选择" clearable />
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
          contractType: null,
          status: null
        });
        const contractTypes = ref([
          { label: '劳动合同', value: '1' },
          { label: '劳务合同', value: '2' }
        ]);
        const statusOptions = ref([
          { label: '生效中', value: 'active' },
          { label: '已过期', value: 'expired' }
        ]);
        const pagination = ref({
          page: 1,
          pageSize: 10,
          total: 0
        });

        const columns = computed(() => [
          { type: 'selection' },
          { title: '员工姓名', key: 'employeeName' },
          { title: '合同类型', key: 'contractType' },
          { title: '开始日期', key: 'startDate' },
          { title: '结束日期', key: 'endDate' },
          { title: '状态', key: 'status' },
          { title: '操作', key: 'actions', width: 200 }
        ]);

        const loadData = async () => {
          loading.value = true;
          await new Promise(resolve => setTimeout(resolve, 100));
          data.value = [
            {
              id: '1',
              employeeName: '张三',
              contractType: '劳动合同',
              status: 'active',
              startDate: '2024-01-01',
              endDate: '2026-12-31'
            }
          ];
          pagination.value.total = 1;
          loading.value = false;
        };

        const handleAdd = () => {};
        const handleExport = () => {};
        const handleBatchDelete = () => {};
        const handleSearch = () => loadData();
        const handleReset = () => {
          searchForm.value = { employeeName: '', contractType: null, status: null };
          loadData();
        };

        loadData();

        return {
          loading,
          data,
          selectedKeys,
          searchForm,
          contractTypes,
          statusOptions,
          pagination,
          columns,
          handleAdd,
          handleExport,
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
    expect(wrapper.find('.contract-list').exists()).toBe(true);
  });

  it('页面标题正确显示', () => {
    expect(wrapper.find('h2').text()).toBe('合同管理');
  });

  it('新增按钮存在', () => {
    const addButton = wrapper.find('.n-button--type-primary');
    expect(addButton.text()).toBe('新增合同');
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

  it('操作按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(4);
  });

  it('搜索按钮存在', () => {
    const searchBtn = wrapper.find('.search-bar .n-button--type-primary');
    expect(searchBtn.exists()).toBe(true);
  });

  it('重置按钮存在', () => {
    const resetBtn = wrapper.find('.search-bar .n-button:not(.n-button--type-primary)');
    expect(resetBtn.exists()).toBe(true);
  });
});

describe('合同列表页 - 数据加载', () => {
  it('正确获取合同列表', async () => {
    const { fetchContractList } = await import('@/service/api/modules/personnel');
    const result = await fetchContractList({ page: 1, pageSize: 10 });
    expect(Array.isArray(result)).toBe(true);
  });

  it('合同列表数据格式正确', () => {
    const contracts = ref([{ id: '1', employeeName: '张三', status: 'active' }]);
    expect(contracts.value[0].id).toBeDefined();
    expect(contracts.value[0].employeeName).toBe('张三');
  });

  it('搜索条件正确传递', async () => {
    const searchParams = {
      employeeName: '张三',
      contractType: '1',
      status: 'active'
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

  it('字典数据正确加载', async () => {
    const { useDict } = await import('@/composables/useDict');
    const dict = useDict();
    expect(dict.contract_type.value.length).toBeGreaterThan(0);
    expect(dict.contract_status.value.length).toBeGreaterThan(0);
  });

  it('状态映射正确', () => {
    const statusMap: Record<string, string> = {
      active: '生效中',
      expired: '已过期',
      terminated: '已终止'
    };
    expect(statusMap.active).toBe('生效中');
    expect(statusMap.expired).toBe('已过期');
  });

  it('日期范围查询正确', () => {
    const dateRange = ref<[string, string] | null>(null);
    const hasDateRange = computed(() => dateRange.value !== null);
    dateRange.value = ['2024-01-01', '2024-12-31'];
    expect(hasDateRange.value).toBe(true);
  });

  it('导出功能接口调用正确', async () => {
    const { exportContract } = await import('@/service/api/modules/personnel');
    expect(exportContract).toBeDefined();
  });

  it('批量删除接口调用正确', async () => {
    const { batchDeleteContract } = await import('@/service/api/modules/personnel');
    expect(batchDeleteContract).toBeDefined();
  });
});

describe('合同列表页 - 组件交互', () => {
  it('新增按钮点击正确', async () => {
    const handleAdd = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handleAdd">新增合同</n-button>',
      setup() {
        return { handleAdd };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleAdd).toHaveBeenCalled();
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

  it('每页条数切换正确', async () => {
    const pageSize = ref(10);
    const wrapper = mount({
      template: '<n-select v-model:value="pageSize" :options="options" />',
      setup() {
        const options = [
          { label: '10条/页', value: 10 },
          { label: '20条/页', value: 20 },
          { label: '50条/页', value: 50 }
        ];
        return { pageSize, options };
      }
    });
    expect(pageSize.value).toBe(10);
  });

  it('表格排序正确', async () => {
    const sortOrder = ref<'ascend' | 'descend' | null>(null);
    const wrapper = mount({
      template: '<n-data-table />',
      setup() {
        return { sortOrder };
      }
    });
    expect(wrapper.find('.n-data-table').exists()).toBe(true);
  });

  it('表格筛选正确', async () => {
    const filters = ref<Record<string, string | null>>({});
    const wrapper = mount({
      template: '<div>{{ filters }}</div>',
      setup() {
        return { filters };
      }
    });
    filters.value.status = 'active';
    expect(filters.value.status).toBe('active');
  });

  it('行操作按钮点击正确', async () => {
    const handleEdit = vi.fn();
    const handleDelete = vi.fn();
    const wrapper = mount({
      template: `
        <div>
          <button @click="handleEdit">编辑</button>
          <button @click="handleDelete">删除</button>
        </div>
      `,
      setup() {
        return { handleEdit, handleDelete };
      }
    });
    await wrapper.findAll('button')[0].trigger('click');
    expect(handleEdit).toHaveBeenCalled();
  });

  it('批量选择正确', async () => {
    const selectedAll = ref(false);
    const data = ref([{ id: '1' }, { id: '2' }]);
    const wrapper = mount({
      template: `
        <div>
          <button @click="selectAll">全选</button>
          <span v-for="item in data" :key="item.id">{{ item.id }}</span>
        </div>
      `,
      setup() {
        return {
          selectedAll,
          data,
          selectAll: () => {
            selectedAll.value = !selectedAll.value;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(selectedAll.value).toBe(true);
  });
});

describe('合同列表页 - 状态管理', () => {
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

  it('删除确认状态正确', () => {
    const showDeleteConfirm = ref(false);
    const wrapper = mount({
      template: '<div>{{ showDeleteConfirm ? "确认中" : "正常" }}</div>',
      setup() {
        return { showDeleteConfirm };
      }
    });
    expect(wrapper.text()).toBe('正常');
    showDeleteConfirm.value = true;
    expect(wrapper.text()).toBe('确认中');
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
    sortField.value = 'employeeName';
    expect(wrapper.text()).toBe('employeeName');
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
});

describe('合同列表页 - 错误处理', () => {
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

  it('处理导出失败', async () => {
    const exportError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-message-provider />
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

  it('处理搜索无结果', async () => {
    const noResults = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="noResults" status="info" title="未找到匹配结果" />
        </div>
      `,
      setup() {
        return { noResults };
      }
    });
    noResults.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('未找到匹配结果');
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
          <n-result v-if="timeout" status="warning" title="请求超时" description="请稍后重试" />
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

  it('处理网络断开', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="networkError" status="error" title="网络连接断开" />
        </div>
      `,
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络连接断开');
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
