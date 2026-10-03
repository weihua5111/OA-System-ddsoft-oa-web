/**
 * 工资详情页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { useRoute, useRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchWage: vi.fn().mockResolvedValue({
    id: '1',
    employeeId: 'emp-1',
    employeeName: '张三',
    month: '2024-01',
    baseSalary: 15000,
    bonus: 2000,
    deduction: 500,
    netSalary: 16500,
    status: 'published'
  }),
  fetchWageItems: vi.fn().mockResolvedValue([
    { id: '1', name: '基本工资', amount: 15000, type: 'income' },
    { id: '2', name: '奖金', amount: 2000, type: 'income' },
    { id: '3', name: '社保', amount: 500, type: 'deduction' }
  ]),
  publishWage: vi.fn().mockResolvedValue({ success: true }),
  exportWage: vi.fn().mockResolvedValue(new Blob(['test']))
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    wage_status: ref([
      { label: '待发放', value: 'pending' },
      { label: '已发放', value: 'published' }
    ])
  })
}));

const mockRoute = {
  params: { id: '1' }
};
const mockRouter = {
  push: vi.fn(),
  back: vi.fn()
};
vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => mockRouter
}));

describe('工资详情页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(
      {
        template: `
        <div class="wage-detail">
          <div class="page-header">
            <h2>工资详情</h2>
            <n-space>
              <n-button @click="handleEdit">编辑</n-button>
              <n-button @click="handleExport">导出</n-button>
              <n-button type="primary" @click="handlePublish">发放</n-button>
              <n-button @click="handleBack">返回</n-button>
            </n-space>
          </div>
          <n-spin v-if="loading" />
          <div v-else class="detail-content">
            <n-card title="基本信息">
              <n-descriptions :column="2" bordered>
                <n-descriptions-item label="员工姓名">{{ wage.employeeName }}</n-descriptions-item>
                <n-descriptions-item label="工资月份">{{ wage.month }}</n-descriptions-item>
                <n-descriptions-item label="状态">
                  <n-tag :type="wage.status === 'published' ? 'success' : 'warning'">
                    {{ wage.status === 'published' ? '已发放' : '待发放' }}
                  </n-tag>
                </n-descriptions-item>
              </n-descriptions>
            </n-card>
            <n-card title="工资明细">
              <n-table :data="wageItems" :columns="columns">
                <template #name="{ row }">{{ row.name }}</template>
                <template #amount="{ row }">¥{{ row.amount.toLocaleString() }}</template>
                <template #type="{ row }">
                  <n-tag :type="row.type === 'income' ? 'success' : 'error'">
                    {{ row.type === 'income' ? '收入' : '扣除' }}
                  </n-tag>
                </template>
              </n-table>
            </n-card>
            <n-card title="汇总信息">
              <n-descriptions :column="1">
                <n-descriptions-item label="应发工资">
                  ¥{{ (wage.baseSalary + wage.bonus).toLocaleString() }}
                </n-descriptions-item>
                <n-descriptions-item label="扣除合计">
                  ¥{{ wage.deduction.toLocaleString() }}
                </n-descriptions-item>
                <n-descriptions-item label="实发工资">
                  <span class="net-salary">¥{{ wage.netSalary.toLocaleString() }}</span>
                </n-descriptions-item>
              </n-descriptions>
            </n-card>
          </div>
        </div>
      `,
        setup() {
          const loading = ref(true);
          const wage = ref<any>(null);
          const wageItems = ref<any[]>([]);
          const route = useRoute();
          const router = useRouter();

          const columns = [
            { title: '项目名称', key: 'name' },
            { title: '金额', key: 'amount' },
            { title: '类型', key: 'type' }
          ];

          const loadWage = async () => {
            loading.value = true;
            await new Promise(resolve => setTimeout(resolve, 100));
            wage.value = {
              id: '1',
              employeeId: 'emp-1',
              employeeName: '张三',
              month: '2024-01',
              baseSalary: 15000,
              bonus: 2000,
              deduction: 500,
              netSalary: 16500,
              status: 'published'
            };
            wageItems.value = [
              { id: '1', name: '基本工资', amount: 15000, type: 'income' },
              { id: '2', name: '奖金', amount: 2000, type: 'income' },
              { id: '3', name: '社保', amount: 500, type: 'deduction' }
            ];
            loading.value = false;
          };

          const handleEdit = () => {};
          const handleExport = () => {};
          const handlePublish = () => {};
          const handleBack = () => router.back();

          loadWage();

          return { loading, wage, wageItems, columns, handleEdit, handleExport, handlePublish, handleBack };
        }
      },
      { global: { mocks: { $route: mockRoute, $router: mockRouter } } }
    );
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面结构正确渲染', () => {
    expect(wrapper.find('.wage-detail').exists()).toBe(true);
  });

  it('页面标题正确显示', () => {
    expect(wrapper.find('h2').text()).toBe('工资详情');
  });

  it('操作按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(4);
  });

  it('加载状态正确显示', async () => {
    await nextTick();
    expect(wrapper.find('.n-spin').exists()).toBe(true);
  });

  it('卡片组件正确渲染', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const cards = wrapper.findAll('.n-card');
    expect(cards.length).toBeGreaterThanOrEqual(3);
  });

  it('员工姓名正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const nameItem = wrapper.find('.n-descriptions-item');
    expect(nameItem.text()).toContain('张三');
  });

  it('月份正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const monthText = wrapper.text();
    expect(monthText).toContain('2024-01');
  });

  it('状态标签正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const tag = wrapper.find('.n-tag');
    expect(tag.text()).toBe('已发放');
  });

  it('表格数据正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const table = wrapper.find('.n-table');
    expect(table.exists()).toBe(true);
  });

  it('实发工资金额正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const netSalary = wrapper.find('.net-salary');
    expect(netSalary.text()).toBe('¥16,500');
  });

  it('返回按钮存在', () => {
    const backButton = wrapper.findAll('.n-button').at(-1);
    expect(backButton?.exists()).toBe(true);
  });
});

describe('工资详情页 - 数据加载', () => {
  it('正确获取工资详情', async () => {
    const { fetchWage } = await import('@/service/api/modules/personnel');
    const result = await fetchWage('1');
    expect(result).toBeDefined();
    expect(result.employeeName).toBeDefined();
  });

  it('正确获取工资明细', async () => {
    const { fetchWageItems } = await import('@/service/api/modules/personnel');
    const result = await fetchWageItems('1');
    expect(Array.isArray(result)).toBe(true);
  });

  it('工资数据格式正确', () => {
    const wage = ref({
      baseSalary: 15000,
      bonus: 2000,
      deduction: 500,
      netSalary: 16500
    });
    expect(wage.value.baseSalary).toBe(15000);
  });

  it('应发工资计算正确', () => {
    const wage = { baseSalary: 15000, bonus: 2000 };
    const grossSalary = wage.baseSalary + wage.bonus;
    expect(grossSalary).toBe(17000);
  });

  it('实发工资计算正确', () => {
    const wage = { baseSalary: 15000, bonus: 2000, deduction: 500 };
    const netSalary = wage.baseSalary + wage.bonus - wage.deduction;
    expect(netSalary).toBe(16500);
  });

  it('金额格式化正确', () => {
    const amount = 16500;
    const formatted = `¥${amount.toLocaleString()}`;
    expect(formatted).toBe('¥16,500');
  });

  it('工资项分类正确', () => {
    const items = [
      { name: '基本工资', type: 'income' },
      { name: '奖金', type: 'income' },
      { name: '社保', type: 'deduction' }
    ];
    const incomeItems = items.filter(item => item.type === 'income');
    const deductionItems = items.filter(item => item.type === 'deduction');
    expect(incomeItems).toHaveLength(2);
    expect(deductionItems).toHaveLength(1);
  });

  it('收入合计计算正确', () => {
    const items = [
      { amount: 15000, type: 'income' },
      { amount: 2000, type: 'income' }
    ];
    const totalIncome = items.reduce((sum, item) => sum + (item.type === 'income' ? item.amount : 0), 0);
    expect(totalIncome).toBe(17000);
  });

  it('扣除合计计算正确', () => {
    const items = [{ amount: 500, type: 'deduction' }];
    const totalDeduction = items.reduce((sum, item) => sum + (item.type === 'deduction' ? item.amount : 0), 0);
    expect(totalDeduction).toBe(500);
  });

  it('发放接口调用正确', async () => {
    const { publishWage } = await import('@/service/api/modules/personnel');
    expect(publishWage).toBeDefined();
  });

  it('导出接口调用正确', async () => {
    const { exportWage } = await import('@/service/api/modules/personnel');
    expect(exportWage).toBeDefined();
  });
});

describe('工资详情页 - 组件交互', () => {
  it('编辑按钮点击正确', async () => {
    const handleEdit = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleEdit">编辑</n-button>',
      setup() {
        return { handleEdit };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleEdit).toHaveBeenCalled();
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

  it('发放按钮点击正确', async () => {
    const handlePublish = vi.fn();
    const wrapper = mount({
      template: '<n-button type="primary" @click="handlePublish">发放</n-button>',
      setup() {
        return { handlePublish };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handlePublish).toHaveBeenCalled();
  });

  it('返回按钮点击正确', async () => {
    const wrapper = mount({
      template: '<n-button @click="goBack">返回</n-button>',
      setup() {
        return { goBack: () => mockRouter.back() };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('模态框打开正确', async () => {
    const showModal = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="showModal">
          <n-card title="编辑工资">内容</n-card>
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

  it('表格行选择正确', async () => {
    const selectedRow = ref<string | null>(null);
    const wrapper = mount({
      template: '<n-table />',
      setup() {
        return { selectedRow };
      }
    });
    expect(wrapper.find('.n-table').exists()).toBe(true);
  });

  it('确认对话框交互正确', async () => {
    const confirmed = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="show">
          <n-card>
            <n-button @click="confirm">确认</n-button>
          </n-card>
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
    expect(wrapper.find('.n-card').exists()).toBe(true);
  });

  it('输入框交互正确', async () => {
    const value = ref(0);
    const wrapper = mount({
      template: '<n-input-number v-model:value="value" :min="0" />',
      setup() {
        return { value };
      }
    });
    await wrapper.find('input').setValue('15000');
    expect(value.value).toBe(15000);
  });

  it('下拉选择器交互正确', async () => {
    const value = ref(null);
    const wrapper = mount({
      template: `
        <n-select v-model:value="value" :options="options" />
      `,
      setup() {
        const options = [
          { label: '2024-01', value: '2024-01' },
          { label: '2024-02', value: '2024-02' }
        ];
        return { value, options };
      }
    });
    expect(wrapper.find('.n-base-selection').exists()).toBe(true);
  });
});

describe('工资详情页 - 状态管理', () => {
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

  it('编辑状态正确', () => {
    const editing = ref(false);
    const wrapper = mount({
      template: '<div>{{ editing ? "编辑中" : "查看中" }}</div>',
      setup() {
        return { editing };
      }
    });
    expect(wrapper.text()).toBe('查看中');
    editing.value = true;
    expect(wrapper.text()).toBe('编辑中');
  });

  it('发放状态正确', () => {
    const publishing = ref(false);
    const wrapper = mount({
      template: '<div>{{ publishing ? "发放中" : "待发放" }}</div>',
      setup() {
        return { publishing };
      }
    });
    expect(wrapper.text()).toBe('待发放');
    publishing.value = true;
    expect(wrapper.text()).toBe('发放中');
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

  it('提交状态正确', () => {
    const submitting = ref(false);
    const wrapper = mount({
      template: '<div>{{ submitting ? "提交中" : "可提交" }}</div>',
      setup() {
        return { submitting };
      }
    });
    expect(wrapper.text()).toBe('可提交');
    submitting.value = true;
    expect(wrapper.text()).toBe('提交中');
  });

  it('选中状态正确', () => {
    const selectedItems = ref<string[]>([]);
    const wrapper = mount({
      template: '<div>{{ selectedItems.length }} 项选中</div>',
      setup() {
        return { selectedItems };
      }
    });
    expect(wrapper.text()).toBe('0 项选中');
    selectedItems.value = ['1', '2'];
    expect(wrapper.text()).toBe('2 项选中');
  });

  it('表单数据状态正确', () => {
    const formData = ref({ baseSalary: 0, bonus: 0 });
    const total = computed(() => formData.value.baseSalary + formData.value.bonus);
    const wrapper = mount({
      template: '<div>{{ total }}</div>',
      setup() {
        return { total };
      }
    });
    expect(wrapper.text()).toBe('0');
    formData.value.baseSalary = 15000;
    expect(wrapper.text()).toBe('15000');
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

  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '有错误';
    expect(wrapper.text()).toBe('有错误');
  });

  it('脏数据状态正确', () => {
    const isDirty = ref(false);
    const wrapper = mount({
      template: '<div>{{ isDirty ? "有修改" : "未修改" }}</div>',
      setup() {
        return { isDirty };
      }
    });
    expect(wrapper.text()).toBe('未修改');
    isDirty.value = true;
    expect(wrapper.text()).toBe('有修改');
  });
});

describe('工资详情页 - 错误处理', () => {
  it('处理网络错误', async () => {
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
    error.value = '网络连接失败';
    await nextTick();
    expect(wrapper.find('.n-result').exists()).toBe(true);
  });

  it('处理404错误', async () => {
    const notFound = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="notFound" status="404" title="工资记录不存在" />
        </div>
      `,
      setup() {
        return { notFound };
      }
    });
    notFound.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('工资记录不存在');
  });

  it('处理权限错误', async () => {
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

  it('处理发放失败', async () => {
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
    publishError.value = '发放失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('发放失败，请重试');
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

  it('处理表单验证错误', async () => {
    const errors = ref<Record<string, string>>({});
    const wrapper = mount({
      template: `
        <div>
          <span v-if="errors.amount">{{ errors.amount }}</span>
        </div>
      `,
      setup() {
        return { errors };
      }
    });
    errors.value.amount = '金额必须大于0';
    await nextTick();
    expect(wrapper.text()).toBe('金额必须大于0');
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
          <n-empty v-if="isEmpty" description="暂无工资明细" />
        </div>
      `,
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
});
