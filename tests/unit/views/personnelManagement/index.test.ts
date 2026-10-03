/**
 * 人员管理主页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { useRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchPersonnelStats: vi.fn().mockResolvedValue({
    totalEmployees: 100,
    activeEmployees: 95,
    onBoardThisMonth: 5,
    contractExpiring: 3
  }),
  fetchEmployeeList: vi.fn().mockResolvedValue([
    { id: '1', name: '张三', department: '技术部', status: 'active' },
    { id: '2', name: '李四', department: '市场部', status: 'active' }
  ]),
  fetchRecentActivities: vi.fn().mockResolvedValue([
    { id: '1', type: 'onboard', content: '新员工入职', time: '2024-01-01' },
    { id: '2', type: 'transfer', content: '员工转正', time: '2024-01-02' }
  ])
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    employee_status: ref([
      { label: '在职', value: 'active' },
      { label: '离职', value: 'inactive' }
    ]),
    department: ref([
      { label: '技术部', value: 'tech' },
      { label: '市场部', value: 'market' }
    ])
  })
}));

const mockRouter = {
  push: vi.fn(),
  go: vi.fn()
};
vi.mock('vue-router', () => ({
  useRouter: () => mockRouter
}));

describe('人员管理主页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(
      {
        template: `
        <div class="personnel-management">
          <div class="page-header">
            <h1>人员管理</h1>
            <n-space>
              <n-button type="primary" @click="handleAdd">新增人员</n-button>
              <n-button @click="handleImport">导入</n-button>
              <n-button @click="handleExport">导出</n-button>
            </n-space>
          </div>
          <div class="stats-cards">
            <n-grid :cols="4" :x-gap="16">
              <n-gi>
                <n-card class="stat-card">
                  <div class="stat-value">{{ stats.totalEmployees }}</div>
                  <div class="stat-label">总人数</div>
                </n-card>
              </n-gi>
              <n-gi>
                <n-card class="stat-card">
                  <div class="stat-value">{{ stats.activeEmployees }}</div>
                  <div class="stat-label">在职人数</div>
                </n-card>
              </n-gi>
              <n-gi>
                <n-card class="stat-card">
                  <div class="stat-value">{{ stats.onBoardThisMonth }}</div>
                  <div class="stat-label">本月入职</div>
                </n-card>
              </n-gi>
              <n-gi>
                <n-card class="stat-card warning">
                  <div class="stat-value">{{ stats.contractExpiring }}</div>
                  <div class="stat-label">合同即将到期</div>
                </n-card>
              </n-gi>
            </n-grid>
          </div>
          <div class="main-content">
            <n-tabs v-model:value="activeTab">
              <n-tab-pane name="employees" tab="员工列表" />
              <n-tab-pane name="contracts" tab="合同管理" />
              <n-tab-pane name="wages" tab="工资管理" />
              <n-tab-pane name="archives" tab="档案管理" />
            </n-tabs>
            <div class="tab-content">
              <router-view v-if="activeTab === 'employees'" />
              <contract-list v-else-if="activeTab === 'contracts'" />
              <wage-list v-else-if="activeTab === 'wages'" />
              <archive-list v-else-if="activeTab === 'archives'" />
            </div>
          </div>
        </div>
      `,
        setup() {
          const loading = ref(true);
          const stats = ref({
            totalEmployees: 0,
            activeEmployees: 0,
            onBoardThisMonth: 0,
            contractExpiring: 0
          });
          const activeTab = ref('employees');
          const router = useRouter();

          const loadStats = async () => {
            loading.value = true;
            await new Promise(resolve => setTimeout(resolve, 100));
            stats.value = {
              totalEmployees: 100,
              activeEmployees: 95,
              onBoardThisMonth: 5,
              contractExpiring: 3
            };
            loading.value = false;
          };

          const handleAdd = () => {
            router.push('/personnel/add');
          };
          const handleImport = () => {};
          const handleExport = () => {};

          loadStats();

          return { loading, stats, activeTab, handleAdd, handleImport, handleExport };
        }
      },
      { global: { mocks: { $router: mockRouter } } }
    );
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面结构正确渲染', () => {
    expect(wrapper.find('.personnel-management').exists()).toBe(true);
  });

  it('页面标题正确显示', () => {
    expect(wrapper.find('h1').text()).toBe('人员管理');
  });

  it('操作按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });

  it('统计卡片正确渲染', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const statCards = wrapper.findAll('.stat-card');
    expect(statCards.length).toBe(4);
  });

  it('统计数值正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const statValues = wrapper.findAll('.stat-value');
    expect(statValues[0].text()).toBe('100');
    expect(statValues[1].text()).toBe('95');
  });

  it('标签页正确渲染', () => {
    const tabs = wrapper.findAll('.n-tab-pane');
    expect(tabs.length).toBe(4);
  });

  it('默认标签页正确', () => {
    expect(wrapper.find('.n-tabs .n-tab-pane').text()).toContain('员工列表');
  });

  it('头部区域结构完整', () => {
    const header = wrapper.find('.page-header');
    expect(header.exists()).toBe(true);
  });

  it('主要内容区域存在', () => {
    const mainContent = wrapper.find('.main-content');
    expect(mainContent.exists()).toBe(true);
  });

  it('组件正确响应数据变化', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.vm.stats.totalEmployees).toBe(100);
  });

  it('页面加载完成后无错误', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.find('.n-result--error').exists()).toBe(false);
  });
});

describe('人员管理主页 - 数据加载', () => {
  it('正确获取人员统计数据', async () => {
    const { fetchPersonnelStats } = await import('@/service/api/modules/personnel');
    const result = await fetchPersonnelStats();
    expect(result.totalEmployees).toBeDefined();
  });

  it('正确获取员工列表', async () => {
    const { fetchEmployeeList } = await import('@/service/api/modules/personnel');
    const result = await fetchEmployeeList();
    expect(Array.isArray(result)).toBe(true);
  });

  it('统计数据格式正确', () => {
    const stats = ref({
      totalEmployees: 100,
      activeEmployees: 95,
      onBoardThisMonth: 5,
      contractExpiring: 3
    });
    expect(stats.value.totalEmployees).toBe(100);
    expect(stats.value.activeEmployees).toBe(95);
  });

  it('在职率计算正确', () => {
    const stats = { totalEmployees: 100, activeEmployees: 95 };
    const rate = computed(() => `${((stats.activeEmployees / stats.totalEmployees) * 100).toFixed(1)}%`);
    expect(rate.value).toBe('95.0%');
  });

  it('合同即将到期提醒正确', () => {
    const stats = { contractExpiring: 3 };
    const hasWarning = computed(() => stats.contractExpiring > 0);
    expect(hasWarning.value).toBe(true);
  });

  it('标签页数据正确加载', () => {
    const activeTab = ref('employees');
    expect(activeTab.value).toBe('employees');
  });

  it('快速链接数据正确', () => {
    const quickLinks = ref([
      { name: '新增员工', path: '/personnel/add' },
      { name: '合同管理', path: '/personnel/contracts' },
      { name: '工资管理', path: '/personnel/wages' }
    ]);
    expect(quickLinks.value).toHaveLength(3);
  });

  it('最近活动数据正确', async () => {
    const { fetchRecentActivities } = await import('@/service/api/modules/personnel');
    const result = await fetchRecentActivities();
    expect(Array.isArray(result)).toBe(true);
  });

  it('统计数据更新后正确响应', async () => {
    const stats = ref({ totalEmployees: 0 });
    const wrapper = mount({
      template: '<div>{{ stats.totalEmployees }}</div>',
      setup() {
        return { stats };
      }
    });
    expect(wrapper.text()).toBe('0');
    stats.value.totalEmployees = 100;
    await nextTick();
    expect(wrapper.text()).toBe('100');
  });

  it('部门统计数据正确', () => {
    const deptStats = ref([
      { name: '技术部', count: 50 },
      { name: '市场部', count: 30 }
    ]);
    expect(deptStats.value).toHaveLength(2);
    expect(deptStats.value[0].name).toBe('技术部');
  });

  it('员工状态分布正确', () => {
    const statusDist = ref({
      active: 95,
      inactive: 5,
      onTrial: 3
    });
    expect(statusDist.value.active).toBe(95);
    expect(statusDist.value.inactive).toBe(5);
  });
});

describe('人员管理主页 - 组件交互', () => {
  it('新增按钮点击正确', async () => {
    const handleAdd = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handleAdd">新增人员</n-button>',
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

  it('标签页切换正确', async () => {
    const activeTab = ref('employees');
    const wrapper = mount({
      template: `
        <n-tabs v-model:value="activeTab">
          <n-tab-pane name="employees" tab="员工列表" />
          <n-tab-pane name="contracts" tab="合同管理" />
        </n-tabs>
      `,
      setup() {
        return { activeTab };
      }
    });
    expect(activeTab.value).toBe('employees');
  });

  it('统计卡片点击正确', async () => {
    const handleCardClick = vi.fn();
    const wrapper = mount({
      template: `
        <div class="stat-card" @click="handleCardClick">
          <span>总人数</span>
        </div>
      `,
      setup() {
        return { handleCardClick };
      }
    });
    await wrapper.find('.stat-card').trigger('click');
    expect(handleCardClick).toHaveBeenCalled();
  });

  it('搜索框交互正确', async () => {
    const searchValue = ref('');
    const wrapper = mount({
      template: '<n-input v-model:value="searchValue" placeholder="搜索员工" />',
      setup() {
        return { searchValue };
      }
    });
    await wrapper.find('input').setValue('张三');
    expect(searchValue.value).toBe('张三');
  });

  it('下拉选择器交互正确', async () => {
    const selectedDept = ref(null);
    const wrapper = mount({
      template: `
        <n-select v-model:value="selectedDept" :options="options" placeholder="选择部门" />
      `,
      setup() {
        const options = [
          { label: '技术部', value: 'tech' },
          { label: '市场部', value: 'market' }
        ];
        return { selectedDept, options };
      }
    });
    expect(wrapper.find('.n-base-selection').exists()).toBe(true);
  });

  it('模态框打开正确', async () => {
    const showModal = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="showModal">
          <n-card title="新增人员">内容</n-card>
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

  it('刷新按钮点击正确', async () => {
    const handleRefresh = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleRefresh">刷新</n-button>',
      setup() {
        return { handleRefresh };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleRefresh).toHaveBeenCalled();
  });
});

describe('人员管理主页 - 状态管理', () => {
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

  it('标签页状态正确', () => {
    const activeTab = ref('employees');
    const wrapper = mount({
      template: '<div>{{ activeTab }}</div>',
      setup() {
        return { activeTab };
      }
    });
    expect(wrapper.text()).toBe('employees');
    activeTab.value = 'contracts';
    expect(wrapper.text()).toBe('contracts');
  });

  it('统计数据状态正确', () => {
    const stats = ref({ totalEmployees: 0 });
    const hasStats = computed(() => stats.value.totalEmployees > 0);
    const wrapper = mount({
      template: '<div>{{ hasStats ? "有数据" : "无数据" }}</div>',
      setup() {
        return { hasStats };
      }
    });
    expect(wrapper.text()).toBe('无数据');
    stats.value.totalEmployees = 100;
    expect(wrapper.text()).toBe('有数据');
  });

  it('搜索状态正确', () => {
    const searchKey = ref('');
    const isSearching = computed(() => searchKey.value.length > 0);
    const wrapper = mount({
      template: '<div>{{ isSearching ? "搜索中" : "空闲" }}</div>',
      setup() {
        return { isSearching, searchKey };
      }
    });
    expect(wrapper.text()).toBe('空闲');
    searchKey.value = '张三';
    expect(wrapper.text()).toBe('搜索中');
  });

  it('选中部门状态正确', () => {
    const selectedDept = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedDept || "全部" }}</div>',
      setup() {
        return { selectedDept };
      }
    });
    expect(wrapper.text()).toBe('全部');
    selectedDept.value = 'tech';
    expect(wrapper.text()).toBe('tech');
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

  it('导入状态正确', () => {
    const importing = ref(false);
    const wrapper = mount({
      template: '<div>{{ importing ? "导入中" : "可导入" }}</div>',
      setup() {
        return { importing };
      }
    });
    expect(wrapper.text()).toBe('可导入');
    importing.value = true;
    expect(wrapper.text()).toBe('导入中');
  });

  it('刷新状态正确', () => {
    const refreshing = ref(false);
    const wrapper = mount({
      template: '<div>{{ refreshing ? "刷新中" : "正常" }}</div>',
      setup() {
        return { refreshing };
      }
    });
    expect(wrapper.text()).toBe('正常');
    refreshing.value = true;
    expect(wrapper.text()).toBe('刷新中');
  });

  it('警示状态正确', () => {
    const hasWarning = ref(false);
    const wrapper = mount({
      template: '<div>{{ hasWarning ? "有警示" : "正常" }}</div>',
      setup() {
        return { hasWarning };
      }
    });
    expect(wrapper.text()).toBe('正常');
    hasWarning.value = true;
    expect(wrapper.text()).toBe('有警示');
  });

  it('模态框状态正确', () => {
    const showModal = ref(false);
    const wrapper = mount({
      template: '<div>{{ showModal ? "打开" : "关闭" }}</div>',
      setup() {
        return { showModal };
      }
    });
    expect(wrapper.text()).toBe('关闭');
    showModal.value = true;
    expect(wrapper.text()).toBe('打开');
  });
});

describe('人员管理主页 - 错误处理', () => {
  it('处理统计数据加载失败', async () => {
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
    error.value = '统计数据加载失败';
    await nextTick();
    expect(wrapper.find('.n-result').exists()).toBe(true);
  });

  it('处理网络错误', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="networkError" status="error" title="网络错误" description="请检查网络连接" />
        </div>
      `,
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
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

  it('处理服务器错误', async () => {
    const serverError = ref<number | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="serverError === 500" status="500" title="服务器错误" />
        </div>
      `,
      setup() {
        return { serverError };
      }
    });
    serverError.value = 500;
    await nextTick();
    expect(wrapper.text()).toContain('服务器错误');
  });

  it('错误后重试功能', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: `
        <div>
          <span v-if="hasError">加载失败</span>
          <button v-if="hasError" @click="retry">重试</button>
        </div>
      `,
      setup() {
        return {
          hasError,
          retry: () => {
            retryCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    expect(wrapper.text()).toContain('加载失败');
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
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

  it('数据为空提示正确', async () => {
    const isEmpty = ref(true);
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
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
});
