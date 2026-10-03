<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NFormItem,
  NIcon,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NPagination,
  NSpace,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import formDesignApi from '@/service/api/formDesign';
import formDesignGroupApi from '@/service/api/formDesign/formGroup';
import applicationApi from '@/service/api/system/config';
import { useAutoHeight } from '@/composables/useAutoHeight';
import CreateTargetModal from './createTarget.vue';

defineOptions({ name: 'TargetList' });

const message = useMessage();
const dialog = useDialog();
const { enabled: autoHeightEnabled } = useAutoHeight();

const tableRef = ref();
const loading = ref(false);
const tableData = ref<any[]>([]);
const totalCount = ref(0);

const treeData = ref<any[]>([]);
const expandedKeys = ref<string[]>(['0']);
const selectedKeys = ref<string[]>([]);

const queryParam = reactive({
  pageNo: 1,
  pageSize: 10,
  formName: '',
  description: '',
  formGroup: undefined as string | undefined
});

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    queryParam.pageNo = page;
    loadTableData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    queryParam.pageSize = pageSize;
    queryParam.pageNo = 1;
    loadTableData();
  }
});

const createModalVisible = ref(false);
const editingForm = ref<any>(null);

const detailModalVisible = ref(false);
const detailColumns = ref<any[]>([]);
const detailTableData = ref<any[]>([]);

const industryOptions = ref<any[]>([]);
const typesOptions = ref<any[]>([]);
const marketClassOptions = ref<any[]>([]);

const columns: DataTableColumns<any> = [
  { type: 'seq', width: 60, title: '#' },
  { title: '指标ID', key: 'formId', width: 100 },
  { title: '指标名称', key: 'formName', minWidth: 120 },
  { title: '指标版本', key: 'formVersion', width: 80 },
  { title: '描述', key: 'description', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updateTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 300,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) }, () => '编辑'),
        h(NButton, { size: 'small', text: true, type: 'error', onClick: () => handleDelete(row) }, () => '删除'),
        h(
          NButton,
          { size: 'small', text: true, type: 'primary', onClick: () => handleFormDesign(row) },
          () => '设计指标'
        ),
        h(NButton, { size: 'small', text: true, onClick: () => handleAnalysis(row) }, () => '指标分析')
      ]);
    }
  }
];

async function loadTreeData() {
  try {
    const res = await formDesignGroupApi.getTreeData();
    if (res.code === 200) {
      treeData.value = res.data || [];
    }
  } catch (error) {
    message.error('加载分类树失败');
  }
}

async function loadTableData() {
  loading.value = true;
  try {
    const res = await formDesignApi.getFormDesignPage(queryParam);
    if (res.code === 200) {
      tableData.value = res.data?.records || res.data?.list || [];
      totalCount.value = res.data?.total || 0;
      (pagination as any).itemCount = totalCount.value;
    }
  } catch (error) {
    message.error('加载列表失败');
  } finally {
    loading.value = false;
  }
}

async function loadOptions() {
  try {
    const [industryRes, typesRes, marketRes] = await Promise.all([
      applicationApi.getSubclassListValue({ value: 'form_industry' }),
      applicationApi.getSubclassListValue({ value: 'form_types' }),
      applicationApi.getSubclassListValue({ value: 'form_market_classification' })
    ]);
    if (industryRes.code === 200) industryOptions.value = industryRes.data || [];
    if (typesRes.code === 200) typesOptions.value = typesRes.data || [];
    if (marketRes.code === 200) marketClassOptions.value = marketRes.data || [];
  } catch (error) {
    console.error('加载选项失败', error);
  }
}

function handleTreeSelect(keys: string[]) {
  selectedKeys.value = keys;
  queryParam.formGroup = keys[0] || undefined;
  queryParam.pageNo = 1;
  pagination.page = 1;
  loadTableData();
}

function handleExpand(keys: string[]) {
  expandedKeys.value = keys;
}

function handleSearch() {
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadTableData();
}

function handleReset() {
  queryParam.formName = '';
  queryParam.description = '';
  queryParam.formGroup = undefined;
  selectedKeys.value = [];
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadTableData();
}

function handleCreate() {
  editingForm.value = null;
  createModalVisible.value = true;
}

function handleEdit(row: any) {
  editingForm.value = { ...row };
  createModalVisible.value = true;
}

function handleDelete(row: any) {
  dialog.warning({
    title: '警告',
    content: '删除指标，将会删除所有与指标有关的数据，确定要删除吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await formDesignApi.deleteFormDesign({ formId: row.formId });
        if (res.code === 200) {
          message.success('删除成功');
          loadTableData();
        } else {
          message.error(res.message || '删除失败');
        }
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

function handleSuccess() {
  createModalVisible.value = false;
  loadTableData();
}

function handleFormDesign(row: any) {
  window.open(`/form-create/designer?formId=${row.formId}&formName=${row.formName}`);
}

function handleAnalysis(row: any) {
  window.open(`/formDesign/targetChart?formId=${row.formId}`, '_blank');
}

onMounted(() => {
  loadTreeData();
  loadTableData();
  loadOptions();
});
</script>

<template>
  <NLayout has-sider class="target-list-container">
    <NLayoutSider v-if="autoHeightEnabled" class="target-sider" :width="200" :native-scrollbar="false">
      <NTree
        :data="treeData"
        block-line
        expand-on-click
        :selected-keys="selectedKeys"
        :expanded-keys="expandedKeys"
        @update:selected-keys="handleTreeSelect"
        @update:expanded-keys="handleExpand"
      />
    </NLayoutSider>

    <NLayoutContent class="target-content">
      <div class="search-wrapper">
        <NSpace vertical :size="12">
          <NSpace align="center">
            <NFormItem label="指标名称" label-placement="left">
              <NInput
                v-model:value="queryParam.formName"
                placeholder="输入指标名称"
                clearable
                style="width: 150px"
                @keyup.enter="handleSearch"
              />
            </NFormItem>
            <NFormItem label="指标描述" label-placement="left">
              <NInput
                v-model:value="queryParam.description"
                placeholder="输入指标描述"
                clearable
                style="width: 150px"
                @keyup.enter="handleSearch"
              />
            </NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">查询</NButton>
              <NButton @click="handleReset">重置</NButton>
              <NButton type="primary" @click="handleCreate">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </NIcon>
                </template>
                新建
              </NButton>
            </NSpace>
          </NSpace>
        </NSpace>
      </div>

      <NDataTable
        ref="tableRef"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: any) => row.formId"
      />

      <!-- 数据明细弹窗 -->
      <NModal
        v-model:show="detailModalVisible"
        preset="card"
        title="数据明细"
        :style="{ width: '90vw', maxHeight: '90vh' }"
        :mask-closable="false"
      >
        <NDataTable :columns="detailColumns" :data="detailTableData" :bordered="true" :scroll-x="800" />
      </NModal>

      <!-- 创建/编辑目标弹窗 -->
      <CreateTargetModal
        v-model:visible="createModalVisible"
        :form-data="editingForm"
        :tree-data="treeData"
        :industry-options="industryOptions"
        :types-options="typesOptions"
        :market-class-options="marketClassOptions"
        @success="handleSuccess"
      />
    </NLayoutContent>
  </NLayout>
</template>

<style lang="scss" scoped>
.target-list-container {
  height: 100%;
}

.target-sider {
  background: #fff;
  border-radius: 12px;
  padding: 12px;
  height: calc(98vh);
  overflow: auto;
}

.target-content {
  background: #fff;
  border-radius: 12px;
  margin-left: 16px;
  padding: 16px;
}

.search-wrapper {
  padding-bottom: 16px;
}
</style>
