<script setup lang="ts">
/**
 * 流程审批 - 审批记录页面
 * 对应j前端 approvalUpdateRecord.vue
 *
 * 功能:
 * 1. 查看审批意见修改记录
 * 2. 记录列表展示
 */
import { defineOptions, onMounted } from 'vue';
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOpinionUpdateRecord } from '@/service/api/workflow/tableFlowData';

defineOptions({ name: 'WorkflowApprovalRecord' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 旧端口径的意见修改记录行（oldOpinion/newOpinion/modifyUserName/modifyTime 等） */
interface OpinionRecordRow {
  id: string;
  oldOpinion?: string;
  newOpinion?: string;
  modifyUserName?: string;
  modifyTime?: string;
  ipAddress?: string;
  [key: string]: unknown;
}

// 状态
const loading = ref(false);
const tableData = ref<OpinionRecordRow[]>([]);

// 表格列定义
const columns: DataTableColumns<OpinionRecordRow> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => index + 1
  },
  {
    title: '原审批意见',
    key: 'oldOpinion',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '新审批意见',
    key: 'newOpinion',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '修改人',
    key: 'modifyUserName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '修改时间',
    key: 'modifyTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: 'IP地址',
    key: 'ipAddress',
    width: 130,
    ellipsis: { tooltip: true }
  }
];

// 方法

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const flowDataId = route.query.flowDataId as string;

    if (!flowDataId) {
      message.error('参数错误');
      return;
    }

    const res = await fetchOpinionUpdateRecord(flowDataId);
    tableData.value = (res.data ?? []) as OpinionRecordRow[];
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 返回 */
function handleBack() {
  router.back();
}

// 生命周期
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="approval-record-container">
    <NCard :bordered="false">
      <template #header>
        <div class="card-header">
          <NButton quaternary @click="handleBack">
            <template #icon>
              <NIcon aria-hidden="true"><ArrowLeftOutlined /></NIcon>
            </template>
            返回
          </NButton>
          <span class="header-title">审批意见修改记录</span>
        </div>
      </template>

      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="tableData"
          :row-key="(row: OpinionRecordRow) => row.id"
          :scroll-x="800"
          striped
        />

        <NEmpty v-if="!loading && tableData.length === 0" description="暂无修改记录" class="mt-8" />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.approval-record-container {
  height: 100%;
  padding: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 16px;
  font-weight: 500;
}

.mt-8 {
  margin-top: 32px;
}
</style>
