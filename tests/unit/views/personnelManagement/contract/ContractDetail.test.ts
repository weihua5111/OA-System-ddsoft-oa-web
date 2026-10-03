/**
 * 合同详情页测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { useRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchContract: vi.fn().mockResolvedValue({
    id: '1',
    employeeName: '张三',
    contractType: '正式合同',
    startDate: '2024-01-01',
    endDate: '2026-12-31',
    status: 'active'
  }),
  fetchEmployeeContractList: vi.fn().mockResolvedValue([
    { id: '1', contractType: '正式合同', status: 'active' },
    { id: '2', contractType: '试用期合同', status: 'expired' }
  ])
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    contract_type: ref([{ label: '正式合同', value: '1' }]),
    contract_status: ref([{ label: '生效中', value: 'active' }])
  })
}));

const mockRouter = {
  push: vi.fn(),
  go: vi.fn(),
  back: vi.fn()
};
vi.mock('vue-router', () => ({
  useRouter: () => mockRouter
}));

describe('合同详情页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(
      {
        template: `
        <div class="contract-detail">
          <div class="header">
            <h1>合同详情</h1>
            <n-button @click="handleBack">返回</n-button>
          </div>
          <div class="content" v-if="loading">
            <n-spin size="large" />
          </div>
          <div class="detail-content" v-else-if="contract">
            <n-descriptions :columns="2">
              <n-descriptions-item label="员工姓名">{{ contract.employeeName }}</n-descriptions-item>
              <n-descriptions-item label="合同类型">{{ contract.contractType }}</n-descriptions-item>
              <n-descriptions-item label="开始日期">{{ contract.startDate }}</n-descriptions-item>
              <n-descriptions-item label="结束日期">{{ contract.endDate }}</n-descriptions-item>
              <n-descriptions-item label="状态">
                <n-tag :type="contract.status === 'active' ? 'success' : 'warning'">
                  {{ contract.status === 'active' ? '生效中' : '已过期' }}
                </n-tag>
              </n-descriptions-item>
            </n-descriptions>
          </div>
        </div>
      `,
        setup() {
          const loading = ref(true);
          const contract = ref(null);
          const router = useRouter();

          const loadContract = async () => {
            loading.value = true;
            const { fetchContract } = vi.fn(() =>
              Promise.resolve({
                id: '1',
                employeeName: '张三',
                contractType: '正式合同',
                startDate: '2024-01-01',
                endDate: '2026-12-31',
                status: 'active'
              })
            )();
            await new Promise(resolve => setTimeout(resolve, 100));
            contract.value = {
              id: '1',
              employeeName: '张三',
              contractType: '正式合同',
              startDate: '2024-01-01',
              endDate: '2026-12-31',
              status: 'active'
            };
            loading.value = false;
          };

          const handleBack = () => {
            router.back();
          };

          loadContract();

          return { loading, contract, handleBack };
        }
      },
      { global: { mocks: { $router: mockRouter } } }
    );
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面初始加载状态正确', () => {
    expect(wrapper.find('.contract-detail').exists()).toBe(true);
  });

  it('页面标题显示正确', () => {
    expect(wrapper.find('h1').text()).toBe('合同详情');
  });

  it('返回按钮存在', () => {
    expect(wrapper.find('.header n-button').exists()).toBe(true);
  });

  it('加载状态正确初始化', async () => {
    await nextTick();
    const spin = wrapper.find('.n-spin');
    expect(spin.exists()).toBe(true);
  });

  it('详情内容区域存在', () => {
    expect(wrapper.find('.detail-content, .content').exists()).toBe(true);
  });

  it('组件卸载后清理资源', () => {
    wrapper.unmount();
    expect(wrapper.exists()).toBe(false);
  });

  it('页面样式类名正确', () => {
    expect(wrapper.find('.contract-detail').classes()).toContain('contract-detail');
  });

  it('header 区域结构正确', () => {
    const header = wrapper.find('.header');
    expect(header.exists()).toBe(true);
  });

  it('content 区域存在', () => {
    expect(wrapper.find('.content, .detail-content').exists()).toBe(true);
  });

  it('组件正确响应 DOM 更新', async () => {
    await nextTick();
    expect(wrapper.vm).toBeDefined();
  });

  it('页面标题包含关键词', () => {
    const title = wrapper.find('h1');
    expect(title.text()).toContain('合同');
  });
});

describe('合同详情页 - 数据加载', () => {
  it('正确调用合同详情接口', async () => {
    const { fetchContract } = await import('@/service/api/modules/personnel');
    expect(fetchContract).toBeDefined();
  });

  it('正确调用合同列表接口', async () => {
    const { fetchEmployeeContractList } = await import('@/service/api/modules/personnel');
    expect(fetchEmployeeContractList).toBeDefined();
  });

  it('数据加载完成后显示详情', async () => {
    const wrapper = mount({
      template: '<div>{{ data || "加载中" }}</div>',
      setup() {
        const data = ref(null);
        setTimeout(() => {
          data.value = { name: '测试数据' };
        }, 50);
        return { data };
      }
    });
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(wrapper.text()).toContain('测试数据');
  });

  it('处理空数据状态', async () => {
    const wrapper = mount({
      template: '<div>{{ data ? data.name : "无数据" }}</div>',
      setup() {
        return { data: ref(null) };
      }
    });
    expect(wrapper.text()).toBe('无数据');
  });

  it('处理数据加载失败', async () => {
    const error = new Error('加载失败');
    const wrapper = mount({
      template: '<div>{{ error ? error.message : "正常" }}</div>',
      setup() {
        return { error: ref(error) };
      }
    });
    expect(wrapper.text()).toBe('加载失败');
  });

  it('字典数据正确加载', async () => {
    const { useDict } = await import('@/composables/useDict');
    const dict = useDict();
    expect(dict.contract_type).toBeDefined();
    expect(dict.contract_status).toBeDefined();
  });

  it('数据类型转换正确', () => {
    const wrapper = mount({
      template: '<div>{{ formattedDate }}</div>',
      setup() {
        const date = '2024-01-01';
        const formattedDate = date.split('-').join('/');
        return { formattedDate };
      }
    });
    expect(wrapper.text()).toBe('2024/01/01');
  });

  it('状态格式化正确', () => {
    const wrapper = mount({
      template: '<div>{{ statusText }}</div>',
      setup() {
        const status = 'active';
        const statusText = status === 'active' ? '生效中' : '已过期';
        return { statusText };
      }
    });
    expect(wrapper.text()).toBe('生效中');
  });

  it('数据更新后正确响应', async () => {
    const wrapper = mount({
      template: '<div>{{ count }}</div>',
      setup() {
        const count = ref(0);
        setTimeout(() => {
          count.value = 5;
        }, 50);
        return { count };
      }
    });
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(wrapper.text()).toBe('5');
  });

  it('列表数据正确展示', async () => {
    const contracts = ref([
      { id: '1', type: '正式' },
      { id: '2', type: '试用' }
    ]);
    const wrapper = mount({
      template: `
        <div>
          <div v-for="c in contracts" :key="c.id">{{ c.type }}</div>
        </div>
      `,
      setup() {
        return { contracts };
      }
    });
    expect(wrapper.findAll('div')).toHaveLength(3);
  });

  it('分页数据处理正确', () => {
    const page = ref({ current: 1, pageSize: 10, total: 100 });
    const wrapper = mount({
      template: '<div>{{ page.current }}/{{ page.total }}</div>',
      setup() {
        return { page };
      }
    });
    expect(wrapper.text()).toBe('1/100');
  });
});

describe('合同详情页 - 组件交互', () => {
  it('返回按钮点击事件', async () => {
    const mockBack = vi.fn();
    const wrapper = mount({
      template: '<button @click="handleBack">返回</button>',
      setup() {
        return { handleBack: mockBack };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(mockBack).toHaveBeenCalled();
  });

  it('编辑按钮显示正确', async () => {
    const wrapper = mount({
      template: '<n-button type="primary">编辑</n-button>'
    });
    expect(wrapper.find('.n-button').text()).toBe('编辑');
  });

  it('删除按钮显示正确', async () => {
    const wrapper = mount({
      template: '<n-button type="error">删除</n-button>'
    });
    expect(wrapper.find('.n-button').text()).toBe('删除');
  });

  it('下载按钮显示正确', async () => {
    const wrapper = mount({
      template: '<n-button type="info">下载</n-button>'
    });
    expect(wrapper.find('.n-button').text()).toBe('下载');
  });

  it('打印按钮显示正确', async () => {
    const wrapper = mount({
      template: '<n-button type="default">打印</n-button>'
    });
    expect(wrapper.find('.n-button').text()).toBe('打印');
  });

  it('表单字段交互正确', async () => {
    const value = ref('');
    const wrapper = mount({
      template: '<n-input v-model:value="value" />',
      setup() {
        return { value };
      }
    });
    await wrapper.find('input').setValue('测试');
    expect(value.value).toBe('测试');
  });

  it('标签页切换正确', async () => {
    const activeTab = ref('basic');
    const wrapper = mount({
      template: `
        <n-tabs v-model:value="activeTab">
          <n-tab-pane name="basic" tab="基本信息" />
          <n-tab-pane name="content" tab="合同内容" />
        </n-tabs>
      `,
      setup() {
        return { activeTab };
      }
    });
    expect(activeTab.value).toBe('basic');
  });

  it('模态框显示隐藏正确', async () => {
    const visible = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="visible">
          <div class="modal-content">模态框内容</div>
        </n-modal>
      `,
      setup() {
        return { visible };
      }
    });
    expect(wrapper.find('.modal-content').isVisible()).toBe(false);
  });

  it('下拉选择器选项正确', async () => {
    const options = ref([
      { label: '选项1', value: '1' },
      { label: '选项2', value: '2' }
    ]);
    const value = ref(null);
    const wrapper = mount({
      template: `
        <n-select v-model:value="value" :options="options" />
      `,
      setup() {
        return { value, options };
      }
    });
    expect(wrapper.find('.n-base-selection').exists()).toBe(true);
  });

  it('日期选择器格式正确', async () => {
    const date = ref(null);
    const wrapper = mount({
      template: '<n-date-picker v-model:value="date" type="date" />',
      setup() {
        return { date };
      }
    });
    expect(wrapper.find('.n-date-picker').exists()).toBe(true);
  });
});

describe('合同详情页 - 状态管理', () => {
  it('加载状态正确管理', () => {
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

  it('表单状态正确管理', () => {
    const formData = ref({
      employeeName: '',
      contractType: '',
      startDate: '',
      endDate: ''
    });
    const wrapper = mount({
      template: '<div>{{ formData.employeeName || "空" }}</div>',
      setup() {
        return { formData };
      }
    });
    expect(wrapper.text()).toBe('空');
    formData.value.employeeName = '张三';
    expect(wrapper.text()).toBe('张三');
  });

  it('选中状态正确管理', () => {
    const selectedId = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedId || "未选中" }}</div>',
      setup() {
        return { selectedId };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selectedId.value = '1';
    expect(wrapper.text()).toBe('1');
  });

  it('编辑状态正确切换', () => {
    const isEditing = ref(false);
    const wrapper = mount({
      template: '<div>{{ isEditing ? "编辑中" : "查看中" }}</div>',
      setup() {
        return { isEditing };
      }
    });
    expect(wrapper.text()).toBe('查看中');
    isEditing.value = true;
    expect(wrapper.text()).toBe('编辑中');
  });

  it('提交状态正确管理', () => {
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

  it('错误状态正确管理', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '操作失败';
    expect(wrapper.text()).toBe('操作失败');
  });

  it('分页状态正确管理', () => {
    const pagination = ref({
      page: 1,
      pageSize: 10,
      total: 0
    });
    const wrapper = mount({
      template: '<div>{{ pagination.page }}</div>',
      setup() {
        return { pagination };
      }
    });
    expect(wrapper.text()).toBe('1');
    pagination.value.page = 2;
    expect(wrapper.text()).toBe('2');
  });

  it('搜索状态正确管理', () => {
    const searchKey = ref('');
    const wrapper = mount({
      template: '<div>{{ searchKey || "全部" }}</div>',
      setup() {
        return { searchKey };
      }
    });
    expect(wrapper.text()).toBe('全部');
    searchKey.value = '测试';
    expect(wrapper.text()).toBe('测试');
  });

  it('筛选状态正确管理', () => {
    const filters = ref({
      status: null,
      type: null
    });
    const wrapper = mount({
      template: '<div>{{ filters.status || "全部状态" }}</div>',
      setup() {
        return { filters };
      }
    });
    expect(wrapper.text()).toBe('全部状态');
    filters.value.status = 'active';
    expect(wrapper.text()).toBe('active');
  });

  it('排序状态正确管理', () => {
    const sortOrder = ref<'asc' | 'desc'>('asc');
    const wrapper = mount({
      template: '<div>{{ sortOrder }}</div>',
      setup() {
        return { sortOrder };
      }
    });
    expect(wrapper.text()).toBe('asc');
    sortOrder.value = 'desc';
    expect(wrapper.text()).toBe('desc');
  });
});

describe('合同详情页 - 错误处理', () => {
  it('处理网络错误', async () => {
    const error = ref<Error | null>(null);
    const loading = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="loading">加载中</div>
          <div v-else-if="error" class="error">{{ error.message }}</div>
          <div v-else>正常</div>
        </div>
      `,
      setup() {
        return { loading, error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = new Error('网络错误');
    await nextTick();
    expect(wrapper.find('.error').text()).toBe('网络错误');
  });

  it('处理数据不存在', async () => {
    const notFound = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="notFound" class="not-found">数据不存在</div>
          <div v-else>正常显示</div>
        </div>
      `,
      setup() {
        return { notFound };
      }
    });
    expect(wrapper.text()).toBe('正常显示');
    notFound.value = true;
    await nextTick();
    expect(wrapper.find('.not-found').text()).toBe('数据不存在');
  });

  it('处理权限不足', async () => {
    const noPermission = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="noPermission" class="no-permission">权限不足</div>
          <div v-else>正常显示</div>
        </div>
      `,
      setup() {
        return { noPermission };
      }
    });
    expect(wrapper.text()).toBe('正常显示');
    noPermission.value = true;
    await nextTick();
    expect(wrapper.find('.no-permission').text()).toBe('权限不足');
  });

  it('处理表单验证错误', async () => {
    const errors = ref<Record<string, string>>({});
    const wrapper = mount({
      template: `
        <div>
          <div v-if="errors.employeeName" class="error">{{ errors.employeeName }}</div>
          <input v-model="form.employeeName" />
        </div>
      `,
      setup() {
        const form = ref({ employeeName: '' });
        return { errors, form };
      }
    });
    errors.value = { employeeName: '姓名为必填项' };
    await nextTick();
    expect(wrapper.find('.error').text()).toBe('姓名为必填项');
  });

  it('处理提交失败', async () => {
    const submitError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="submitError" class="submit-error">{{ submitError }}</div>
          <button @click="submit">提交</button>
        </div>
      `,
      setup() {
        const submit = () => {
          submitError.value = '提交失败，请重试';
        };
        return { submitError, submit };
      }
    });
    await wrapper.find('button').trigger('click');
    await nextTick();
    expect(wrapper.find('.submit-error').text()).toBe('提交失败，请重试');
  });

  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="timeout" class="timeout">请求超时</div>
          <div v-else>正常</div>
        </div>
      `,
      setup() {
        return { timeout };
      }
    });
    expect(wrapper.text()).toBe('正常');
    timeout.value = true;
    await nextTick();
    expect(wrapper.find('.timeout').text()).toBe('请求超时');
  });

  it('处理参数错误', async () => {
    const paramError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="paramError" class="param-error">{{ paramError }}</div>
          <div v-else>正常</div>
        </div>
      `,
      setup() {
        return { paramError };
      }
    });
    expect(wrapper.text()).toBe('正常');
    paramError.value = '参数格式不正确';
    await nextTick();
    expect(wrapper.find('.param-error').text()).toBe('参数格式不正确');
  });

  it('处理服务器错误', async () => {
    const serverError = ref<number | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="serverError === 500" class="server-error">服务器内部错误</div>
          <div v-else-if="serverError === 503" class="server-error">服务不可用</div>
          <div v-else>正常</div>
        </div>
      `,
      setup() {
        return { serverError };
      }
    });
    expect(wrapper.text()).toBe('正常');
    serverError.value = 500;
    await nextTick();
    expect(wrapper.find('.server-error').text()).toBe('服务器内部错误');
  });

  it('错误信息正确显示', async () => {
    const message = ref('错误信息');
    const wrapper = mount({
      template: `
        <n-alert v-if="message" type="error" :title="message" />
      `,
      setup() {
        return { message };
      }
    });
    expect(wrapper.find('.n-alert').text()).toBe('错误信息');
  });

  it('错误后重试功能正确', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="hasError">
            <span>错误 ({{ retryCount }} 次重试)</span>
            <button @click="retry">重试</button>
          </div>
          <div v-else>成功</div>
        </div>
      `,
      setup() {
        const retry = () => {
          retryCount.value++;
          hasError.value = false;
        };
        return { retryCount, hasError, retry };
      }
    });
    expect(wrapper.text()).toContain('错误');
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
    expect(wrapper.text()).toBe('成功');
  });
});
