<script setup lang="ts">
/**
 * CRM联系人管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputGroup,
  NLayoutSider,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import {
  type CrmContact,
  type CrmContactStatus,
  CrmContactStatusOptions,
  CrmCustomerLevelLabels,
  type CrmDecisionInfluence,
  CrmDecisionInfluenceOptions
} from '../types';
import { allCustomers, allContacts as mockContacts } from '../mockData';
import { demoMode } from '../demo/mode';

defineOptions({ name: 'CrmContact' });

const message = useMessage();
const dialog = useDialog();

// ==================== 状态定义 ====================

const searchKeyword = ref('');
const filterGender = ref<string | null>(null);
const filterInfluence = ref<string | null>(null);
const filterStatus = ref<string | null>(null);
const filterCustomer = ref<string | null>(null);

const loading = ref(false);
const dataList = ref<(CrmContact & { customerName?: string })[]>([]);
const total = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const formVisible = ref(false);
const formData = ref<Partial<CrmContact>>({});
const isEdit = ref(false);
const formRef = ref<any>(null);

// 抽屉宽度 - 页面宽度的80%
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// ==================== 静态选项 ====================

const genderOptions = [
  { label: '男', value: 'male' },
  { label: '女', value: 'female' },
  { label: '未知', value: 'unknown' }
];

// 客户列表选项
const customerOptions = computed(() => {
  if (!demoMode.value) return [];
  return allCustomers.map(c => ({
    label: c.customerName,
    value: c.id
  }));
});

// ==================== 表格列定义 ====================

const columns: DataTableColumns<CrmContact & { customerName?: string }> = [
  { type: 'selection', width: 50 },
  {
    title: '姓名',
    key: 'name',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '性别',
    key: 'gender',
    width: 70,
    render: row => {
      const map: Record<string, string> = { male: '男', female: '女', unknown: '未知' };
      return map[row.gender] || '-';
    }
  },
  {
    title: '部门',
    key: 'department',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '职位',
    key: 'position',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '手机号',
    key: 'mobile',
    width: 130
  },
  {
    title: '邮箱',
    key: 'companyEmail',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '决策影响力',
    key: 'decisionInfluence',
    width: 100,
    render: row => {
      const opt = CrmDecisionInfluenceOptions.find(o => o.value === row.decisionInfluence);
      const colorMap: Record<string, string> = { high: '#ef4444', medium: '#f59e0b', low: '#3b82f6' };
      const color = colorMap[row.decisionInfluence] || '#94a3b8';
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => opt?.label || row.decisionInfluence }
      );
    }
  },
  {
    title: '所属客户',
    key: 'customerName',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => {
      return h('span', { class: 'text-blue-600' }, row.customerName || '-');
    }
  },
  {
    title: '默认联系人',
    key: 'isDefault',
    width: 100,
    render: row => {
      return h(
        NTag,
        {
          size: 'small',
          type: row.isDefault ? 'success' : 'default',
          bordered: false
        },
        { default: () => (row.isDefault ? '是' : '否') }
      );
    }
  },
  {
    title: '状态',
    key: 'contactStatus',
    width: 90,
    render: row => {
      const opt = CrmContactStatusOptions.find(o => o.value === row.contactStatus);
      const colorMap: Record<string, string> = { active: '#22c55e', resigned: '#ef4444', transferred: '#f59e0b' };
      const color = colorMap[row.contactStatus] || '#94a3b8';
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => opt?.label || row.contactStatus }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'error',
            ghost: true,
            onClick: () => handleDelete(row)
          },
          { default: () => '删除' }
        )
      ]);
    }
  }
];

// ==================== 数据加载 ====================

async function loadData() {
  loading.value = true;
  try {
    // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（联系人接口尚未接入后台）
    // 演示态直接取 mockData 预生成的联系人（CrmCustomer 本身不带 contactList，需按 customerId 回填客户名）
    const contactRows: (CrmContact & { customerName?: string })[] = [];
    if (demoMode.value) {
      const customerNameMap = new Map(allCustomers.map(customer => [customer.id, customer.customerName]));
      mockContacts.forEach(contact => {
        contactRows.push({ ...contact, customerName: customerNameMap.get(contact.customerId) });
      });
    }

    // 过滤
    let filtered = [...contactRows];

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        c =>
          c.name.toLowerCase().includes(keyword) ||
          c.mobile.includes(keyword) ||
          (c.customerName && c.customerName.toLowerCase().includes(keyword))
      );
    }

    if (filterGender.value) {
      filtered = filtered.filter(c => c.gender === filterGender.value);
    }

    if (filterInfluence.value) {
      filtered = filtered.filter(c => c.decisionInfluence === filterInfluence.value);
    }

    if (filterStatus.value) {
      filtered = filtered.filter(c => c.contactStatus === filterStatus.value);
    }

    if (filterCustomer.value) {
      filtered = filtered.filter(c => c.customerId === filterCustomer.value);
    }

    total.value = filtered.length;
    const startIndex = (pagination.value.page - 1) * pagination.value.pageSize;
    dataList.value = filtered.slice(startIndex, startIndex + pagination.value.pageSize);
  } catch {
    message.error('加载联系人列表失败');
  } finally {
    loading.value = false;
  }
}

// ==================== 搜索和重置 ====================

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterGender.value = null;
  filterInfluence.value = null;
  filterStatus.value = null;
  filterCustomer.value = null;
  pagination.value.page = 1;
  loadData();
}

// ==================== CRUD操作 ====================

function handleAdd() {
  formData.value = {
    customerId: '',
    name: '',
    gender: 'unknown',
    department: '',
    position: '',
    decisionInfluence: 'medium',
    mobile: '',
    landline: '',
    companyEmail: '',
    personalEmail: '',
    wechat: '',
    qq: '',
    birthday: '',
    communicationHabit: '',
    interestPreference: [],
    taboo: '',
    isDefault: false,
    contactStatus: 'active',
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEdit(row: CrmContact) {
  formData.value = { ...row };
  isEdit.value = true;
  formVisible.value = true;
}

async function handleSave() {
  // 模拟保存
  try {
    await new Promise<void>(resolve => setTimeout(resolve, 300));
    message.success(isEdit.value ? '修改成功' : '新建成功');
    formVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  }
}

function handleDelete(row: CrmContact) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除联系人"${row.name}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await new Promise<void>(resolve => setTimeout(resolve, 200));
        message.success('删除成功');
        loadData();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

function handleBatchDelete() {
  message.warning('请先选择要删除的联系人');
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="contact-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          联系人管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户联系人信息，维护客户关系</span>
        </h1>
      </div>

      <!-- 主内容卡片 -->
      <div class="rounded-xl bg-white p-6 shadow-sm">
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索姓名、手机号、客户名..."
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterGender"
            :options="genderOptions"
            placeholder="性别"
            clearable
            style="width: 100px"
          />
          <NSelect
            v-model:value="filterInfluence"
            :options="CrmDecisionInfluenceOptions"
            placeholder="决策影响力"
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="CrmContactStatusOptions"
            placeholder="状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterCustomer"
            :options="customerOptions"
            placeholder="所属客户"
            filterable
            clearable
            style="width: 180px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="error" ghost @click="handleBatchDelete">批量删除</NButton>
          <NButton type="primary" @click="handleAdd">新建联系人</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmContact & { customerName?: string }) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          scroll-x="1400"
          @update:checked-row-keys="(keys: any) => {}"
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
              loadData();
            }
          "
        />

        <!-- 空状态 -->
        <NEmpty v-if="!loading && dataList.length === 0" description="暂无联系人数据" class="py-8" />
      </div>
    </div>

    <!-- 编辑/新建抽屉 -->
    <NDrawer v-model:show="formVisible" :width="drawerWidth" placement="right">
      <NDrawerContent :title="isEdit ? '编辑联系人' : '新建联系人'" closable>
        <div class="px-4">
          <NForm ref="formRef" :model="formData" label-placement="top" require-mark-placement="right-hanging">
            <!-- 所属客户 -->
            <NGrid :cols="3" :x-gap="16" class="mb-3">
              <NGridItem class="col-span-3">
                <NFormItem label="所属客户" path="customerId" required>
                  <NSelect
                    v-model:value="formData.customerId"
                    :options="customerOptions"
                    placeholder="请选择所属客户"
                    filterable
                  />
                </NFormItem>
              </NGridItem>
            </NGrid>

            <!-- 基本信息 -->
            <div class="mb-3 text-sm text-gray-700 font-medium">基本信息</div>

            <NGrid :cols="3" :x-gap="16">
              <NGridItem>
                <NFormItem label="姓名" path="name" required>
                  <NInput v-model:value="formData.name" placeholder="请输入姓名" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="性别" path="gender">
                  <NSelect v-model:value="formData.gender" :options="genderOptions" placeholder="请选择性别" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="部门" path="department">
                  <NInput v-model:value="formData.department" placeholder="请输入部门" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="职位" path="position">
                  <NInput v-model:value="formData.position" placeholder="请输入职位" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="决策影响力" path="decisionInfluence">
                  <NSelect
                    v-model:value="formData.decisionInfluence"
                    :options="CrmDecisionInfluenceOptions"
                    placeholder="请选择影响力"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="状态" path="contactStatus">
                  <NSelect
                    v-model:value="formData.contactStatus"
                    :options="CrmContactStatusOptions"
                    placeholder="请选择状态"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem class="col-span-3">
                <NFormItem label="设为默认联系人">
                  <NSwitch v-model:value="formData.isDefault" />
                </NFormItem>
              </NGridItem>
            </NGrid>

            <!-- 联系方式 -->
            <div class="mb-3 mt-4 text-sm text-gray-700 font-medium">联系方式</div>

            <NGrid :cols="3" :x-gap="16">
              <NGridItem>
                <NFormItem label="手机号" path="mobile">
                  <NInput v-model:value="formData.mobile" placeholder="请输入手机号" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="座机" path="landline">
                  <NInput v-model:value="formData.landline" placeholder="请输入座机" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="公司邮箱" path="companyEmail">
                  <NInput v-model:value="formData.companyEmail" placeholder="请输入公司邮箱" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="个人邮箱" path="personalEmail">
                  <NInput v-model:value="formData.personalEmail" placeholder="请输入个人邮箱" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="微信" path="wechat">
                  <NInput v-model:value="formData.wechat" placeholder="请输入微信号" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="QQ" path="qq">
                  <NInput v-model:value="formData.qq" placeholder="请输入QQ号" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="生日" path="birthday">
                  <NInput v-model:value="formData.birthday" placeholder="请输入生日" />
                </NFormItem>
              </NGridItem>
            </NGrid>

            <!-- 沟通偏好 -->
            <div class="mb-3 mt-4 text-sm text-gray-700 font-medium">沟通偏好</div>

            <NGrid :cols="3" :x-gap="16">
              <NGridItem class="col-span-2">
                <NFormItem label="沟通习惯" path="communicationHabit">
                  <NInput
                    v-model:value="formData.communicationHabit"
                    type="textarea"
                    :rows="2"
                    placeholder="请输入沟通习惯"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="禁忌" path="taboo">
                  <NInput v-model:value="formData.taboo" type="textarea" :rows="2" placeholder="请输入沟通禁忌" />
                </NFormItem>
              </NGridItem>
            </NGrid>

            <!-- 备注 -->
            <div class="mb-3 mt-4 text-sm text-gray-700 font-medium">其他</div>

            <NGrid :cols="3" :x-gap="16">
              <NGridItem class="col-span-3">
                <NFormItem label="备注" path="remark">
                  <NInput v-model:value="formData.remark" type="textarea" :rows="3" placeholder="请输入备注信息" />
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NForm>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="formVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSave">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contact-container {
  height: 100%;
  overflow: auto;
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}

:deep(.n-form-item) {
  margin-bottom: 16px;
}

:deep(.n-grid) {
  margin-bottom: 8px;
}
</style>
