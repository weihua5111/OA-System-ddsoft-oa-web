<script setup lang="ts">
/**
 * 全部应用列表页面
 * @description 展示所有自由流程申请记录，包括待我审批、我的申请、抄送我的、我已办理的、全部
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NTabs, NTabPane, NDataTable, NButton, NInput, NSpace, NTag, NBadge, NSpin, NEmpty, NPagination, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import { $t } from '@/locales';
import {
  fetchAllTableTotalNum,
  fetchAllTableInfo,
  type Application
} from '@/service/api/freeflow';

defineOptions({ name: 'FreeFlowApplicationAllList' });

const router = useRouter();
const message = useMessage();

// ==================== 类型定义 ====================
/** 列表类型 */
type ListType = '3' | '2' | '4' | '5' | '1';

/** 状态映射 */
const STATUS_MAP: Record<string, { type: 'success' | 'warning' | 'info' | 'default'; label: string }> = {
  '0': { type: 'success', label: '进行中' },
  '1': { type: 'info', label: '已完成' }
};

// ==================== 状态 ====================
const loading = ref(false);
const currentTab = ref<ListType>('3');

/** 表格数据 */
const tableData = ref<Application[]>([]);

/** 分页配置 */
const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});

/** 总数统计 */
const stats = reactive({
  totalNum: 0,
  myApplyNum: 0,
  myApprovalNum: 0,
  myApprovalEdNum: 0,
  copyToNum: 0
});

/** 搜索关键词 */
const searchKeyword = ref('');

// ==================== 表格列定义 ====================
const columns = computed<DataTableColumns<Application>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 70,
    render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '工作名称',
    key: 'tableName',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '业务类型',
    key: 'tableGroupName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '发起人',
    key: 'userName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '发起时间',
    key: 'createDate',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: '当前办理人',
    key: 'approvalUser',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'approvalState',
    width: 100,
    render: (row) => {
      const config = STATUS_MAP[row.approvalState!] || STATUS_MAP['0'];
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: (row) =>
      h(NSpace, { size: 'small' }, () => [
        currentTab.value === '3'
          ? h(
              NButton,
              { size: 'small', type: 'primary', onClick: () => handleAudit(row, 'audit') },
              () => '审批'
            )
          : h(
              NButton,
              { size: 'small', type: 'info', onClick: () => handleAudit(row, 'view') },
              () => '查看'
            )
      ])
  }
]);

// ==================== 方法 ====================

/**
 * 加载统计数据
 */
async function loadStats() {
  try {
    const res = await fetchAllTableTotalNum();
    const data = res.data;
    stats.totalNum = data?.quanbu || 0;
    stats.myApplyNum = data?.faqi || 0;
    stats.myApprovalNum = data?.daiban || 0;
    stats.myApprovalEdNum = data?.yibanli || 0;
    stats.copyToNum = data?.chaosong || 0;
  } catch {
    console.error('加载统计数据失败');
  }
}

/**
 * 加载列表数据
 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchAllTableInfo({ type: parseInt(currentTab.value) });
    let list = res.data || [];
    
    // 搜索过滤
    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      list = list.filter(
        (item) =>
          item.tableName?.toLowerCase().includes(keyword) ||
          item.userName?.toLowerCase().includes(keyword) ||
          item.approvalUser?.toLowerCase().includes(keyword)
      );
    }
    
    tableData.value = list;
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 处理标签页切换
 */
function handleTabChange(key: string) {
  currentTab.value = key as ListType;
  pagination.page = 1;
  loadData();
}

/**
 * 搜索
 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/**
 * 重置搜索
 */
function handleReset() {
  searchKeyword.value = '';
  pagination.page = 1;
  loadData();
}

/**
 * 审批/查看操作
 */
function handleAudit(row: Application, type: 'audit' | 'view') {
  if (!row.formId) {
    message.warning('表单ID不存在');
    return;
  }
  
  router.push({
    path: '/workflow/form',
    query: {
      formId: row.formId,
      instanceId: row.id,
      mode: type
    }
  });
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await Promise.all([loadStats(), loadData()]);
}

// ==================== 生命周期 ====================
onMounted(() => {
  handleRefresh();
});
</script>

<template>
  <div class="freeflow-all-list h-full">
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <NTabs
          type="line"
          :value="currentTab"
          @update:value="handleTabChange"
        >
          <NTabPane
            name="3"
            :tab="h('span', { class: 'tab-with-badge' }, [
              '待我审批',
              h(NBadge, { value: stats.myApprovalNum, offset: [10, 0] })
            ])"
          />
          <NTabPane
            name="2"
            :tab="h('span', { class: 'tab-with-badge' }, [
              '我的申请',
              h(NBadge, { value: stats.myApplyNum, offset: [10, 0] })
            ])"
          />
          <NTabPane
            name="4"
            :tab="h('span', { class: 'tab-with-badge' }, [
              '抄送我的',
              h(NBadge, { value: stats.copyToNum, offset: [10, 0] })
            ])"
          />
          <NTabPane
            name="5"
            :tab="h('span', { class: 'tab-with-badge' }, [
              '我已办理的',
              h(NBadge, { value: stats.myApprovalEdNum, offset: [10, 0] })
            ])"
          />
          <NTabPane
            name="1"
            :tab="h('span', { class: 'tab-with-badge' }, [
              '全部',
              h(NBadge, { value: stats.totalNum, offset: [10, 0] })
            ])"
          />
        </NTabs>
      </template>

      <!-- 搜索栏 -->
      <div class="flex flex-wrap gap-3 mb-4">
        <NInput
          v-model:value="searchKeyword"
          :placeholder="'搜索工作名称/发起人/办理人'"
          clearable
          style="width: 280px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <Icon icon="material-symbols:search" aria-hidden="true" />
          </template>
        </NInput>

        <NSpace>
          <NButton type="primary" @click="handleSearch">
            {{ $t('common.search') }}
          </NButton>
          <NButton @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
          <NButton @click="handleRefresh">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="(row: Application) => row.id"
          :scroll-x="1200"
          striped
        />

        <NEmpty
          v-if="!loading && tableData.length === 0"
          :description="'暂无数据'"
          class="mt-8"
        />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.tab-with-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
