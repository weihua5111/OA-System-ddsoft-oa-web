<script setup lang="ts">
/**
 * 活动详情 · 任务记录面板
 *
 * 20261030-chenweihua：任务表本身带 biz_type / biz_id 两个关联列，
 * 这里按 biz_type='campaign' + biz_id 拉一次分页即可，不需要另建关联表。
 *
 * <p>不提供「新建任务」入口：任务的新建表单在办公域（/crms/office/task）已有一套，
 * 在活动页再做一份就会出现两套校验与两套字段口径；
 * 要做也应该是「带着 bizId 跳过去」，那是另一件事，不在这页顺手加。
 */
import { computed, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { crmTaskApi } from '@/service/api/crms';
import type { CrmTask } from '@/types/api/crms';
import { CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';

interface Props {
  campaignId: string;
}

const props = defineProps<Props>();

const rows = ref<CrmTask[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);
const loading = ref(false);

/** 任务类型文案：库里只有 normal / followup 两值 */
const taskTypeLabel = (type: string): string => (type === 'followup' ? '跟进任务' : '普通任务');

/** 行主键：写在 script 里，模板内不写类型标注（模板表达式按 JS 解析） */
const rowKey = (row: CrmTask): string => row.id;

const columns = computed<DataTableColumns<CrmTask>>(() => [
  { title: '任务标题', key: 'title', width: 220, ellipsis: { tooltip: true } },
  { title: '任务类型', key: 'taskType', width: 100, render: row => taskTypeLabel(row.taskType) },
  { title: '负责人员', key: 'ownerName', width: 110, render: row => formatCrmText(row.ownerName) },
  {
    title: '任务状态',
    key: 'status',
    width: 100,
    render: row => CRM_TASK_STATUS_LABEL[row.status] ?? row.status
  },
  { title: '开始时间', key: 'startTime', width: 160, render: row => formatCrmDateTime(row.startTime) },
  { title: '截止时间', key: 'deadline', width: 160, render: row => formatCrmDateTime(row.deadline) }
]);

async function load(): Promise<void> {
  if (!props.campaignId) return;
  loading.value = true;
  try {
    const data = await crmTaskApi.page({
      bizType: 'campaign',
      bizId: props.campaignId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    rows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch {
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

watch(page, () => {
  load().catch(() => undefined);
});

watch(
  () => props.campaignId,
  () => {
    page.value = 1;
    load().catch(() => undefined);
  },
  { immediate: true }
);
</script>

<template>
  <div class="campaign-task">
    <NSpin :show="loading">
      <NEmpty v-if="!rows.length" size="small" description="暂无关联任务" />
      <template v-else>
        <NDataTable
          :data="rows"
          :columns="columns"
          :row-key="rowKey"
          :pagination="false"
          :scroll-x="crmScrollX(columns)"
          size="small"
        />
        <div v-if="total > pageSize" class="campaign-task__footer">
          <NPagination
            :page="page"
            :page-size="pageSize"
            :item-count="total"
            size="small"
            @update:page="v => (page = v)"
          />
        </div>
      </template>
    </NSpin>
  </div>
</template>

<style scoped>
.campaign-task__footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
