<template>
  <div class="reporting-container">
    <n-card :bordered="false" class="page-card">
      <template #header>
        <div class="card-header">
          <span class="page-title">报表系统管理</span>
          <n-space>
            <n-input
              v-model:value="searchKeyword"
              placeholder="搜索报表名称..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <n-icon :component="SearchOutline" aria-hidden="true" />
              </template>
            </n-input>
            <n-select
              v-model:value="filterType"
              :options="reportTypeOptions"
              placeholder="筛选分类"
              clearable
              style="width: 150px"
              @update:value="handleFilterChange"
            />
            <n-select
              v-model:value="viewMode"
              :options="viewModeOptions"
              style="width: 120px"
            />
            <n-button type="primary" @click="handleAdd">
              <template #icon><n-icon :component="AddOutline" aria-hidden="true" /></template>
              新建
            </n-button>
          </n-space>
        </div>
      </template>

      <!-- 批量操作栏 -->
      <transition name="fade">
        <div v-if="showBatchBar" class="batch-bar">
          <n-icon :component="InformationCircleOutline" aria-hidden="true" />
          <span>已选择 {{ selectedRows.length }} 项</span>
          <n-button text type="primary" @click="handleBatchEdit">编辑</n-button>
          <n-button text type="error" @click="handleBatchDelete">删除</n-button>
          <n-button text @click="handleCancelBatch">取消</n-button>
        </div>
      </transition>

      <!-- 列表视图 -->
      <report-list
        v-if="viewMode === 'list'"
        ref="reportListRef"
        :keyword="searchKeyword"
        :type="filterType"
        :selected-rows="selectedRows"
        @selection-change="handleSelectionChange"
        @edit="handleEdit"
        @delete="handleDelete"
        @preview="handlePreview"
        @copy="handleCopy"
        @designer="handleDesigner"
      />

      <!-- 宫格视图 -->
      <report-grid
        v-else
        ref="reportGridRef"
        :keyword="searchKeyword"
        :type="filterType"
        :selected-rows="selectedRows"
        @selection-change="handleSelectionChange"
        @edit="handleEdit"
        @delete="handleDelete"
        @preview="handlePreview"
        @copy="handleCopy"
        @designer="handleDesigner"
      />
    </n-card>

    <!-- 报表表单弹窗 -->
    <report-form
      v-model:visible="formVisible"
      :edit-data="currentReport"
      @success="handleFormSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import {
  NCard, NButton, NInput, NIcon, NSpace, NSelect, NTransition
} from 'naive-ui';
;
import ReportList from './components/ReportList.vue';
import ReportGrid from './components/ReportGrid.vue';
import ReportForm from './components/ReportForm.vue';
import { useMessage, useDialog } from 'naive-ui';
import {
  SearchOutline,
  AddOutline,
  InformationCircleOutline
} from '@vicons/ionicons5';

const message = useMessage();
const dialog = useDialog();

const reportListRef = ref<InstanceType<typeof ReportList> | null>(null);
const reportGridRef = ref<InstanceType<typeof ReportGrid> | null>(null);
const searchKeyword = ref('');
const filterType = ref<string | null>(null);
const viewMode = ref('list');
const formVisible = ref(false);
const currentReport = ref<any>(null);
const selectedRows = ref<any[]>([]);
const showBatchBar = ref(false);

const reportTypeOptions = [
  { label: '销售报表', value: 'sales' },
  { label: '财务报表', value: 'finance' },
  { label: '运营报表', value: 'operation' },
  { label: '人力资源', value: 'hr' },
  { label: '数据分析', value: 'analysis' }
];

const viewModeOptions = [
  { label: '列表显示', value: 'list' },
  { label: '宫格显示', value: 'grid' }
];

const handleSearch = () => {
  reportListRef.value?.reload?.();
  reportGridRef.value?.reload?.();
};

const handleFilterChange = () => {
  reportListRef.value?.reload?.();
  reportGridRef.value?.reload?.();
};

const handleAdd = () => {
  currentReport.value = null;
  formVisible.value = true;
};

const handleEdit = (record: any) => {
  currentReport.value = record;
  formVisible.value = true;
};

const handleDelete = () => {
  reportListRef.value?.reload?.();
  reportGridRef.value?.reload?.();
};

const handlePreview = (record: any) => {
  window.open(record.previewUrl || `/report/preview/${record.id}`, '_blank');
};

const handleCopy = (record: any) => {
  message.success(`报表「${record.ureportName}」已复制`);
  reportListRef.value?.reload?.();
  reportGridRef.value?.reload?.();
};

const handleDesigner = (record: any) => {
  window.open(record.ureportUrl || `/report/designer/${record.id}`, '_blank');
};

const handleFormSuccess = () => {
  formVisible.value = false;
  reportListRef.value?.reload?.();
  reportGridRef.value?.reload?.();
};

const handleSelectionChange = (rows: any[]) => {
  selectedRows.value = rows;
  showBatchBar.value = rows.length > 0;
};

const handleBatchEdit = () => {
  if (selectedRows.value.length === 1) {
    handleEdit(selectedRows.value[0]);
  } else {
    message.warning('请选择一项进行编辑');
  }
};

const handleBatchDelete = () => {
  dialog.warning({
    title: '批量删除',
    content: `确定要删除选中的 ${selectedRows.value.length} 项报表吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      message.success(`已删除 ${selectedRows.value.length} 项报表`);
      showBatchBar.value = false;
      selectedRows.value = [];
      reportListRef.value?.reload?.();
      reportGridRef.value?.reload?.();
    }
  });
};

const handleCancelBatch = () => {
  showBatchBar.value = false;
  selectedRows.value = [];
  reportListRef.value?.clearSelection?.();
  reportGridRef.value?.clearSelection?.();
};
</script>

<style scoped>
.reporting-container {
  padding: 16px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.page-card {
  border-radius: 12px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.batch-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  border-radius: 6px;
  color: #1890ff;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
