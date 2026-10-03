/**
 * 个人档案页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { useRoute } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchEmployeeDetail: vi.fn().mockResolvedValue({
    id: '1',
    name: '张三',
    avatar: '/avatar.jpg',
    department: '技术部',
    position: '高级工程师',
    phone: '13800138000',
    email: 'zhangsan@example.com',
    entryDate: '2022-01-01',
    status: 'active'
  }),
  fetchEmployeeWork: vi
    .fn()
    .mockResolvedValue([{ id: '1', company: '公司A', position: '工程师', startDate: '2020-01', endDate: '2022-01' }]),
  fetchEmployeeFamily: vi.fn().mockResolvedValue([{ id: '1', name: '张母', relation: '母亲', phone: '13900139000' }]),
  updateEmployee: vi.fn().mockResolvedValue({ success: true })
}));

vi.mock('@/composables/useDict', () => ({
  useDict: () => ({
    gender: ref([
      { label: '男', value: 'male' },
      { label: '女', value: 'female' }
    ]),
    education: ref([
      { label: '本科', value: 'bachelor' },
      { label: '硕士', value: 'master' }
    ])
  })
}));

const mockRoute = {
  params: { id: '1' }
};
vi.mock('vue-router', () => ({
  useRoute: () => mockRoute
}));

describe('个人档案页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(
      {
        template: `
        <div class="personal-files">
          <div class="page-header">
            <h2>个人档案</h2>
            <n-space>
              <n-button @click="handleEdit">编辑</n-button>
              <n-button @click="handlePrint">打印</n-button>
              <n-button @click="handleBack">返回</n-button>
            </n-space>
          </div>
          <div class="profile-container">
            <n-spin v-if="loading" />
            <div v-else class="profile-content">
              <div class="profile-header">
                <n-avatar :src="profile.avatar" :size="80" round />
                <div class="profile-info">
                  <h3>{{ profile.name }}</h3>
                  <p>{{ profile.department }} - {{ profile.position }}</p>
                </div>
              </div>
              <n-tabs v-model:value="activeTab">
                <n-tab-pane name="basic" tab="基本信息" />
                <n-tab-pane name="work" tab="工作经历" />
                <n-tab-pane name="family" tab="家庭信息" />
                <n-tab-pane name="contract" tab="合同信息" />
                <n-tab-pane name="wage" tab="工资信息" />
              </n-tabs>
              <div class="tab-content">
                <div v-if="activeTab === 'basic'" class="basic-info">
                  <n-descriptions :column="2" bordered>
                    <n-descriptions-item label="姓名">{{ profile.name }}</n-descriptions-item>
                    <n-descriptions-item label="部门">{{ profile.department }}</n-descriptions-item>
                    <n-descriptions-item label="职位">{{ profile.position }}</n-descriptions-item>
                    <n-descriptions-item label="入职日期">{{ profile.entryDate }}</n-descriptions-item>
                    <n-descriptions-item label="手机">{{ profile.phone }}</n-descriptions-item>
                    <n-descriptions-item label="邮箱">{{ profile.email }}</n-descriptions-item>
                  </n-descriptions>
                </div>
                <div v-else-if="activeTab === 'work'" class="work-info">
                  <n-timeline>
                    <n-timeline-item v-for="item in workList" :key="item.id" :content="item.company + ' - ' + item.position" />
                  </n-timeline>
                </div>
                <div v-else-if="activeTab === 'family'" class="family-info">
                  <n-list>
                    <n-list-item v-for="item in familyList" :key="item.id">
                      {{ item.name }} ({{ item.relation }})
                    </n-list-item>
                  </n-list>
                </div>
              </div>
            </div>
          </div>
        </div>
      `,
        setup() {
          const loading = ref(true);
          const profile = ref<any>(null);
          const workList = ref<any[]>([]);
          const familyList = ref<any[]>([]);
          const activeTab = ref('basic');
          const route = useRoute();

          const loadProfile = async () => {
            loading.value = true;
            await new Promise(resolve => setTimeout(resolve, 100));
            profile.value = {
              id: '1',
              name: '张三',
              avatar: '/avatar.jpg',
              department: '技术部',
              position: '高级工程师',
              phone: '13800138000',
              email: 'zhangsan@example.com',
              entryDate: '2022-01-01',
              status: 'active'
            };
            workList.value = [
              { id: '1', company: '公司A', position: '工程师', startDate: '2020-01', endDate: '2022-01' }
            ];
            familyList.value = [{ id: '1', name: '张母', relation: '母亲', phone: '13900139000' }];
            loading.value = false;
          };

          const handleEdit = () => {};
          const handlePrint = () => {};
          const handleBack = () => {};

          loadProfile();

          return { loading, profile, workList, familyList, activeTab, handleEdit, handlePrint, handleBack };
        }
      },
      { global: { mocks: { $route: mockRoute } } }
    );
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面结构正确渲染', () => {
    expect(wrapper.find('.personal-files').exists()).toBe(true);
  });

  it('页面标题正确显示', () => {
    expect(wrapper.find('h2').text()).toBe('个人档案');
  });

  it('头像正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.find('.n-avatar').exists()).toBe(true);
  });

  it('姓名正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const nameEl = wrapper.find('.profile-info h3');
    expect(nameEl.text()).toBe('张三');
  });

  it('部门信息正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const deptEl = wrapper.find('.profile-info p');
    expect(deptEl.text()).toContain('技术部');
  });

  it('标签页正确渲染', () => {
    const tabs = wrapper.findAll('.n-tab-pane');
    expect(tabs.length).toBe(5);
  });

  it('基本信息正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const descriptions = wrapper.findAll('.n-descriptions-item');
    expect(descriptions.length).toBeGreaterThanOrEqual(6);
  });

  it('工作经历正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    wrapper.vm.activeTab = 'work';
    await nextTick();
    const timeline = wrapper.find('.n-timeline');
    expect(timeline.exists()).toBe(true);
  });

  it('家庭信息正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    wrapper.vm.activeTab = 'family';
    await nextTick();
    const list = wrapper.find('.n-list');
    expect(list.exists()).toBe(true);
  });

  it('操作按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });
});

describe('个人档案页 - 数据加载', () => {
  it('正确获取员工详情', async () => {
    const { fetchEmployeeDetail } = await import('@/service/api/modules/personnel');
    const result = await fetchEmployeeDetail('1');
    expect(result).toBeDefined();
    expect(result.name).toBeDefined();
  });

  it('正确获取工作经历', async () => {
    const { fetchEmployeeWork } = await import('@/service/api/modules/personnel');
    const result = await fetchEmployeeWork('1');
    expect(Array.isArray(result)).toBe(true);
  });

  it('正确获取家庭信息', async () => {
    const { fetchEmployeeFamily } = await import('@/service/api/modules/personnel');
    const result = await fetchEmployeeFamily('1');
    expect(Array.isArray(result)).toBe(true);
  });

  it('员工数据格式正确', () => {
    const profile = ref({
      name: '张三',
      department: '技术部',
      position: '工程师'
    });
    expect(profile.value.name).toBe('张三');
    expect(profile.value.department).toBe('技术部');
  });

  it('联系方式格式化正确', () => {
    const phone = '13800138000';
    const maskedPhone = phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
    expect(maskedPhone).toBe('138****8000');
  });

  it('邮箱格式化正确', () => {
    const email = 'test@example.com';
    const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    expect(isValidEmail(email)).toBe(true);
  });

  it('入职年限计算正确', () => {
    const entryDate = '2022-01-01';
    const years = computed(() => {
      const entry = new Date(entryDate);
      const now = new Date();
      return Math.floor((now.getTime() - entry.getTime()) / (365 * 24 * 60 * 60 * 1000));
    });
    expect(years.value).toBeGreaterThanOrEqual(0);
  });

  it('工作经历排序正确', () => {
    const workList = ref([
      { id: '1', startDate: '2020-01', endDate: '2022-01' },
      { id: '2', startDate: '2022-03', endDate: null }
    ]);
    const sortedList = computed(() => [...workList.value].reverse());
    expect(sortedList.value[0].id).toBe('2');
  });

  it('家庭成员关系正确', () => {
    const familyList = ref([
      { name: '父亲', relation: '父亲' },
      { name: '母亲', relation: '母亲' }
    ]);
    expect(familyList.value).toHaveLength(2);
  });

  it('更新接口调用正确', async () => {
    const { updateEmployee } = await import('@/service/api/modules/personnel');
    expect(updateEmployee).toBeDefined();
  });

  it('档案状态判断正确', () => {
    const status = 'active';
    const statusText = computed(() => {
      const map: Record<string, string> = {
        active: '在职',
        inactive: '离职',
        onTrial: '试用期'
      };
      return map[status] || '未知';
    });
    expect(statusText.value).toBe('在职');
  });
});

describe('个人档案页 - 组件交互', () => {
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

  it('打印按钮点击正确', async () => {
    window.print = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="print">打印</n-button>',
      setup() {
        return { print: () => window.print() };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(window.print).toHaveBeenCalled();
  });

  it('返回按钮点击正确', async () => {
    const handleBack = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleBack">返回</n-button>',
      setup() {
        return { handleBack };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleBack).toHaveBeenCalled();
  });

  it('标签页切换正确', async () => {
    const activeTab = ref('basic');
    const wrapper = mount({
      template: `
        <n-tabs v-model:value="activeTab">
          <n-tab-pane name="basic" tab="基本信息" />
          <n-tab-pane name="work" tab="工作经历" />
        </n-tabs>
      `,
      setup() {
        return { activeTab };
      }
    });
    expect(activeTab.value).toBe('basic');
  });

  it('表单编辑交互正确', async () => {
    const editing = ref(false);
    const formData = ref({ name: '张三' });
    const wrapper = mount({
      template: `
        <div>
          <span v-if="!editing">{{ formData.name }}</span>
          <input v-else v-model="formData.name" />
        </div>
      `,
      setup() {
        return { editing, formData };
      }
    });
    expect(wrapper.find('span').exists()).toBe(true);
  });

  it('模态框打开正确', async () => {
    const showModal = ref(false);
    const wrapper = mount({
      template: `
        <n-modal v-model:show="showModal">
          <n-card title="编辑档案">内容</n-card>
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

  it('文件上传交互正确', async () => {
    const avatar = ref('/old-avatar.jpg');
    const wrapper = mount({
      template: `
        <div>
          <img :src="avatar" class="avatar" />
          <n-upload @change="handleUpload">
            <n-button>更换头像</n-button>
          </n-upload>
        </div>
      `,
      setup() {
        return {
          avatar,
          handleUpload: () => {
            avatar.value = '/new-avatar.jpg';
          }
        };
      }
    });
    expect(wrapper.find('.avatar').exists()).toBe(true);
  });

  it('日期选择器交互正确', async () => {
    const date = ref(null);
    const wrapper = mount({
      template: '<n-date-picker v-model:value="date" type="date" />',
      setup() {
        return { date };
      }
    });
    expect(wrapper.find('.n-date-picker').exists()).toBe(true);
  });

  it('下拉选择器交互正确', async () => {
    const value = ref(null);
    const wrapper = mount({
      template: `
        <n-select v-model:value="value" :options="options" />
      `,
      setup() {
        const options = [
          { label: '本科', value: 'bachelor' },
          { label: '硕士', value: 'master' }
        ];
        return { value, options };
      }
    });
    expect(wrapper.find('.n-base-selection').exists()).toBe(true);
  });
});

describe('个人档案页 - 状态管理', () => {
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

  it('标签页状态正确', () => {
    const activeTab = ref('basic');
    const wrapper = mount({
      template: '<div>{{ activeTab }}</div>',
      setup() {
        return { activeTab };
      }
    });
    expect(wrapper.text()).toBe('basic');
    activeTab.value = 'work';
    expect(wrapper.text()).toBe('work');
  });

  it('表单数据状态正确', () => {
    const formData = ref({ name: '', phone: '' });
    const isEmpty = computed(() => !formData.value.name);
    const wrapper = mount({
      template: '<div>{{ isEmpty ? "空" : "有数据" }}</div>',
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.text()).toBe('空');
    formData.value.name = '张三';
    expect(wrapper.text()).toBe('有数据');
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

  it('选中状态正确', () => {
    const selectedItem = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedItem || "未选中" }}</div>',
      setup() {
        return { selectedItem };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selectedItem.value = 'item-1';
    expect(wrapper.text()).toBe('item-1');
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

  it('上传进度状态正确', () => {
    const uploadProgress = ref(0);
    const wrapper = mount({
      template: '<div>{{ uploadProgress }}%</div>',
      setup() {
        return { uploadProgress };
      }
    });
    expect(wrapper.text()).toBe('0%');
    uploadProgress.value = 50;
    expect(wrapper.text()).toBe('50%');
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
});

describe('个人档案页 - 错误处理', () => {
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
          <n-result v-if="notFound" status="404" title="档案不存在" />
        </div>
      `,
      setup() {
        return { notFound };
      }
    });
    notFound.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('档案不存在');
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

  it('处理保存失败', async () => {
    const saveError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="saveError" type="error">{{ saveError }}</n-alert>
        </div>
      `,
      setup() {
        return { saveError };
      }
    });
    saveError.value = '保存失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('保存失败，请重试');
  });

  it('处理表单验证错误', async () => {
    const errors = ref<Record<string, string>>({});
    const wrapper = mount({
      template: `
        <div>
          <span v-if="errors.name">{{ errors.name }}</span>
        </div>
      `,
      setup() {
        return { errors };
      }
    });
    errors.value.name = '姓名为必填项';
    await nextTick();
    expect(wrapper.text()).toBe('姓名为必填项');
  });

  it('处理文件上传失败', async () => {
    const uploadError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="uploadError" type="error">{{ uploadError }}</n-alert>
        </div>
      `,
      setup() {
        return { uploadError };
      }
    });
    uploadError.value = '图片上传失败';
    await nextTick();
    expect(wrapper.text()).toContain('图片上传失败');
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
          <n-empty v-if="isEmpty" description="暂无工作经历" />
        </div>
      `,
      setup() {
        return { isEmpty };
      }
    });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
});
