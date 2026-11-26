<script setup lang="ts">
// 20261127-chenweihua：工时 tab——记录列表 + 记工时表单；
// 禁未来日期（FR-9.1），同人同日 ≤12h 由后端硬校验，这里只做输入范围约束。
import { reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { pmWorklogApi } from '@/service/api/pm';
import type { PmTask, PmWorklog } from '@/types/api/pm';
import { WORK_TYPE_OPTIONS, errMsg } from './taskShared';

const props = defineProps<{ task: PmTask; projectId: string }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const rows = ref<PmWorklog[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref('');
const submitting = ref(false);

const form = reactive({
  workDate: dayjs().format('YYYY-MM-DD') as string | null,
  hours: 1 as number | null,
  workType: 'dev',
  remark: ''
});

const STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  submitted: '已提交',
  approved: '已通过',
  rejected: '已驳回'
};
const TYPE_LABEL = Object.fromEntries(WORK_TYPE_OPTIONS.map(o => [o.value, o.label]));

function disableFuture(ts: number): boolean {
  return ts > Date.now();
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const res = await pmWorklogApi.page({
      projectId: props.projectId,
      taskId: props.task.id,
      pageNum: page.value,
      pageSize: 10
    });
    rows.value = res?.rows || [];
    total.value = Number(res?.total ?? 0);
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.task.id,
  () => {
    page.value = 1;
    load();
  },
  { immediate: true }
);

async function submit() {
  if (!form.workDate || !form.hours || form.hours <= 0) {
    message.warning('请填写日期与工时');
    return;
  }
  submitting.value = true;
  try {
    await pmWorklogApi.create({
      projectId: props.projectId,
      taskId: props.task.id,
      workDate: form.workDate,
      hours: form.hours,
      workType: form.workType,
      remark: form.remark || undefined
    });
    message.success('工时已记录');
    form.hours = 1;
    form.remark = '';
    load();
    emit('changed');
  } catch (e) {
    message.error(errMsg(e));
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="pm-worklogs">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-worklogs__error">{{ error }}</NAlert>

    <div class="pm-worklogs__form">
      <NDatePicker
        v-model:formatted-value="form.workDate"
        type="date"
        value-format="yyyy-MM-dd"
        :is-date-disabled="disableFuture"
        class="pm-worklogs__date"
      />
      <NInputNumber
        v-model:value="form.hours"
        :min="0.5"
        :max="12"
        :step="0.5"
        placeholder="小时"
        class="pm-worklogs__hours"
      />
      <NSelect v-model:value="form.workType" :options="WORK_TYPE_OPTIONS" class="pm-worklogs__type" />
      <NInput v-model:value="form.remark" placeholder="备注（可选）" class="pm-worklogs__remark" />
      <NButton type="primary" size="small" :loading="submitting" @click="submit">记工时</NButton>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="!rows.length && !loading" size="small" description="暂无工时记录" />
      <div v-else class="pm-worklogs__list">
        <div v-for="log in rows" :key="log.id" class="pm-worklogs__row">
          <span class="pm-worklogs__date-text">{{ log.workDate }}</span>
          <span class="pm-worklogs__user">{{ log.userName || '—' }}</span>
          <NTag size="small" :bordered="false">{{ TYPE_LABEL[log.workType || 'other'] || log.workType }}</NTag>
          <span class="pm-worklogs__hours-text" :class="{ 'pm-worklogs__negative': Number(log.hours) < 0 }">
            {{ log.hours }}h
          </span>
          <NTag
            size="small"
            :bordered="false"
            :type="log.status === 'approved' ? 'success' : log.status === 'rejected' ? 'error' : 'default'"
          >
            {{ STATUS_LABEL[log.status || 'draft'] || log.status }}
          </NTag>
          <span class="pm-worklogs__remark-text">{{ log.rejectReason || log.remark || '' }}</span>
        </div>
      </div>
    </NSpin>
    <div v-if="total > 10" class="pm-worklogs__pager">
      <NPagination
        :page="page"
        :page-size="10"
        :item-count="total"
        size="small"
        @update:page="
          p => {
            page = p;
            load();
          }
        "
      />
    </div>
  </div>
</template>

<style scoped>
.pm-worklogs__error {
  margin-bottom: 8px;
}
.pm-worklogs__form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.pm-worklogs__date {
  width: 140px;
}
.pm-worklogs__hours {
  width: 100px;
}
.pm-worklogs__type {
  width: 100px;
}
.pm-worklogs__remark {
  flex: 1;
  min-width: 140px;
}
.pm-worklogs__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--line-color);
  font-size: 13px;
}
.pm-worklogs__row:hover {
  background: var(--hover-bg-color);
}
.pm-worklogs__date-text {
  color: var(--text-2);
  width: 88px;
}
.pm-worklogs__user {
  width: 80px;
  color: var(--text-1);
}
.pm-worklogs__hours-text {
  width: 52px;
  font-weight: 600;
  color: var(--text-1);
}
.pm-worklogs__negative {
  color: rgb(var(--error-color));
}
.pm-worklogs__remark-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-3);
  font-size: 12px;
}
.pm-worklogs__pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
