<script setup lang="ts">
/**
 * CRM线索管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NModal,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { convertLead, deleteLead, fetchLeadList, saveLead } from '../api';
import {
  CrmIndustryOptions,
  type CrmLead,
  type CrmLeadQuery,
  type CrmLeadStatus,
  CrmLeadStatusColors,
  CrmLeadStatusLabels
} from '../types';

defineOptions({ name: 'CrmLead' });

const message = useMessage();
const dialog = useDialog();

// ==================== 状态定义 ====================

const loading = ref(false);
const dataList = ref<CrmLead[]>([]);
const total = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 搜索筛选
const searchKeyword = ref('');
const filterStatus = ref<string | null>(null);
const filterIntention = ref<string | null>(null);

// 计算属性 - 替换模板中的filter方法调用
const convertedCount = computed(() => dataList.value.filter(l => l.status === 'converted').length);
const followingCount = computed(
  () => dataList.value.filter(l => l.status === 'contacted' || l.status === 'qualified').length
);
const aLevelCount = computed(() => dataList.value.filter(l => l.intentionLevel === 'A').length);
const lostCount = computed(() => dataList.value.filter(l => l.status === 'lost').length);

// 表单弹窗
const formVisible = ref(false);
const formData = ref<Partial<CrmLead>>({});
const isEdit = ref(false);
const formLoading = ref(false);

// 详情抽屉
const detailVisible = ref(false);
const currentLead = ref<CrmLead | null>(null);

// ==================== 表格列定义 ====================

const columns: DataTableColumns<CrmLead> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '线索名称',
    key: 'leadName',
    width: 160,
    fixed: 'left',
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'font-medium text-blue-600 cursor-pointer hover:underline' }, row.leadName);
    }
  },
  {
    title: '联系人',
    key: 'contactName',
    width: 100
  },
  {
    title: '联系电话',
    key: 'contactPhone',
    width: 130
  },
  {
    title: '公司',
    key: 'company',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      const color = CrmLeadStatusColors[row.status];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmLeadStatusLabels[row.status] }
      );
    }
  },
  {
    title: '意向度',
    key: 'intentionLevel',
    width: 80,
    align: 'center',
    render(row) {
      const colors: Record<string, string> = { A: '#ef4444', B: '#f59e0b', C: '#3b82f6', D: '#94a3b8' };
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: {
            backgroundColor: `${colors[row.intentionLevel]}15`,
            color: colors[row.intentionLevel],
            fontWeight: '600'
          }
        },
        { default: () => `${row.intentionLevel}级` }
      );
    }
  },
  {
    title: '预计金额',
    key: 'estimatedAmount',
    width: 120,
    sorter: (a, b) => a.estimatedAmount - b.estimatedAmount,
    render(row) {
      return h('span', { class: 'font-medium text-orange-600' }, formatCurrency(row.estimatedAmount));
    }
  },
  {
    title: '负责人',
    key: 'ownerName',
    width: 80
  },
  {
    title: '跟进次数',
    key: 'followCount',
    width: 90,
    align: 'center'
  },
  {
    title: '来源',
    key: 'source',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      const buttons = [];
      if (row.status === 'qualified' || row.status === 'contacted') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              ghost: true,
              onClick: () => handleConvert(row)
            },
            { default: () => '转化' }
          )
        );
      }
      buttons.push(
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
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', circle: true, tertiary: true },
                {
                  default: () => '...'
                }
              ),
            default: () =>
              h('div', { class: 'w-24' }, [
                h(
                  NButton,
                  { block: true, text: true, size: 'small', type: 'error', onClick: () => handleDelete(row) },
                  { default: () => '删除' }
                )
              ])
          }
        )
      );
      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
];

// ==================== 工具函数 ====================

function formatCurrency(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale());
}

// ==================== 数据加载 ====================

async function loadData() {
  loading.value = true;
  try {
    const params: CrmLeadQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      status: (filterStatus.value as CrmLeadStatus) || undefined,
      intentionLevel: filterIntention.value || undefined
    };
    const res = await fetchLeadList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载线索列表失败');
  } finally {
    loading.value = false;
  }
}

// ==================== 操作 ====================

function handleAdd() {
  formData.value = {
    leadName: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    company: '',
    position: '',
    industry: '',
    source: '线上推广',
    status: 'new',
    intentionLevel: 'C',
    estimatedAmount: 0,
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEdit(row: CrmLead) {
  formData.value = { ...row };
  isEdit.value = true;
  formVisible.value = true;
}

async function handleSave() {
  formLoading.value = true;
  try {
    await saveLead(formData.value);
    message.success(isEdit.value ? '修改成功' : '新建成功');
    formVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    formLoading.value = false;
  }
}

function handleDelete(row: CrmLead) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除线索"${row.leadName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteLead(row.id);
        message.success('删除成功');
        loadData();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

function handleConvert(row: CrmLead) {
  dialog.warning({
    title: '转化线索',
    content: `确定要将线索"${row.leadName}"转化为客户吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await convertLead(row.id);
        message.success('转化成功，已创建客户');
        loadData();
      } catch {
        message.error('转化失败');
      }
    }
  });
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterStatus.value = null;
  filterIntention.value = null;
  pagination.value.page = 1;
  loadData();
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="lead-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          线索管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理销售线索，将线索转化为客户</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-5 mb-4 gap-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <div class="text-xs text-gray-500">线索总数</div>
          <div class="text-2xl font-bold">{{ total }}</div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-green-500">
          <div class="text-xs text-gray-500">已转化</div>
          <div class="text-2xl text-green-600 font-bold">
            {{ convertedCount }}
          </div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <div class="text-xs text-gray-500">跟进中</div>
          <div class="text-2xl text-orange-600 font-bold">
            {{ followingCount }}
          </div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <div class="text-xs text-gray-500">A级线索</div>
          <div class="text-2xl text-purple-600 font-bold">
            {{ aLevelCount }}
          </div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-red-500">
          <div class="text-xs text-gray-500">已流失</div>
          <div class="text-2xl text-red-600 font-bold">
            {{ lostCount }}
          </div>
        </NCard>
      </div>

      <!-- 主内容卡片 -->
      <NCard>
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索线索名称、联系人..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="[
              { label: '新线索', value: 'new' },
              { label: '已联系', value: 'contacted' },
              { label: '已合格', value: 'qualified' },
              { label: '已转化', value: 'converted' },
              { label: '已流失', value: 'lost' }
            ]"
            placeholder="线索状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterIntention"
            :options="[
              { label: 'A级(高意向)', value: 'A' },
              { label: 'B级(中意向)', value: 'B' },
              { label: 'C级(低意向)', value: 'C' },
              { label: 'D级(无意向)', value: 'D' }
            ]"
            placeholder="意向度"
            clearable
            style="width: 130px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">新建线索</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmLead) => row.id"
          striped
          scroll-x="1600"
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
        <NEmpty v-if="!loading && dataList.length === 0" description="暂无线索数据" class="py-8" />
      </NCard>
    </div>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑线索' : '新建线索'"
      style="width: 90%; max-width: 700px"
      :mask-closable="false"
    >
      <NForm :model="formData" label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem class="col-span-2">
            <NFormItem label="线索名称" path="leadName" required>
              <NInput v-model:value="formData.leadName" placeholder="请输入线索名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="联系人" path="contactName" required>
              <NInput v-model:value="formData.contactName" placeholder="请输入联系人姓名" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="联系电话" path="contactPhone" required>
              <NInput v-model:value="formData.contactPhone" placeholder="请输入手机号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="电子邮箱" path="contactEmail">
              <NInput v-model:value="formData.contactEmail" placeholder="请输入邮箱" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="公司名称" path="company">
              <NInput v-model:value="formData.company" placeholder="请输入公司名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="职位" path="position">
              <NInput v-model:value="formData.position" placeholder="请输入职位" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="所属行业" path="industry">
              <NSelect
                v-model:value="formData.industry"
                :options="CrmIndustryOptions"
                placeholder="请选择"
                filterable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="线索来源" path="source">
              <NSelect
                v-model:value="formData.source"
                :options="[
                  { label: '线上推广', value: '线上推广' },
                  { label: '展会获客', value: '展会获客' },
                  { label: '客户推荐', value: '客户推荐' },
                  { label: '电话营销', value: '电话营销' },
                  { label: '网络推广', value: '网络推广' }
                ]"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="意向等级" path="intentionLevel">
              <NSelect
                v-model:value="formData.intentionLevel"
                :options="[
                  { label: 'A级(高意向)', value: 'A' },
                  { label: 'B级(中意向)', value: 'B' },
                  { label: 'C级(低意向)', value: 'C' },
                  { label: 'D级(无意向)', value: 'D' }
                ]"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预计金额" path="estimatedAmount">
              <NInput v-model:value="formData.estimatedAmount" placeholder="单位：元" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="备注" path="remark">
              <NInput v-model:value="formData.remark" type="textarea" :rows="3" placeholder="请输入备注信息" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">
            {{ isEdit ? '保存修改' : '创建线索' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.lead-container {
  height: 100%;
  overflow: auto;
  background: var(--fill-2, rgb(247, 248, 250));
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}
</style>
