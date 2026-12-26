<script setup lang="ts">
/**
 * 任务汇报（§6.4.4 / §6.4.6⑤）
 * 列表 + 评价（认可/不认可 + 理由）+ 整改要求转检查项闭环。
 *
 * 20261023-chenweihua：改为与任务详情一致的接口口径——
 * 1) 提交走 ReportFormModal（结构化 11 分量），原页面自建的「标题」字段后端无对应列，已移除；
 * 2) 评价必须同时上送 approved 与 reviewComment（后端 @NotNull/@NotBlank）；
 * 3) 整改转检查项改用 /report/convert/{reportId}/checklist，且必须关联该任务的直接子任务。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  convertReportToCheckItem,
  fetchReports,
  fetchSubTasks,
  fetchTaskPage,
  reviewReport
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { useAuth } from '@/hooks/business/auth';
import type { Task, TaskReport } from '@/types/api/collab-task';
import { REPORT_TYPE_LABEL } from '@/types/api/collab-task';
import ReportFormModal from '@/views/collab-task/components/ReportFormModal.vue';
import { TASK_PERMS } from '@/views/collab-task/perms';

defineOptions({ name: 'CollabTaskCollabReport' });

const store = useCollabTaskStore();
const message = useMessage();
const { hasAuth } = useAuth();
const reports = ref<TaskReport[]>([]);
const tasks = ref<Task[]>([]);

/** 提交汇报的目标任务：ReportFormModal 需要确定 taskId，故先选任务再填内容 */
const targetTaskId = ref('');
const showSubmit = ref(false);
const showReview = ref(false);
const current = ref<TaskReport | null>(null);

/** 评价表单 */
const approved = ref(true);
const reviewComment = ref('');
/** 整改转检查项：内容 + 关联子任务（后端强约束子任务必属于本任务的直接子任务） */
const rectifyContent = ref('');
const rectifySubTaskId = ref<string | null>(null);
const subTaskOptions = ref<{ label: string; value: string }[]>([]);

async function load() {
  reports.value = (await fetchReports()).data;
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

const taskName = (id: string) => tasks.value.find(t => t.id === id)?.title || id;

function openSubmit() {
  if (!targetTaskId.value) return message.warning('请先选择要汇报的任务');
  showSubmit.value = true;
}

function onSubmitted() {
  showSubmit.value = false;
  load();
  store.bump();
}

async function openReview(r: TaskReport) {
  current.value = r;
  approved.value = r.reviewApproved ?? true;
  reviewComment.value = r.reviewRemark || '';
  rectifyContent.value = '';
  rectifySubTaskId.value = null;
  showReview.value = true;
  // 子任务列表用于整改转检查项下拉，无子任务时下拉为空、提交会给出明确提示
  subTaskOptions.value = (await fetchSubTasks(r.taskId)).data.map(t => ({ label: t.title, value: t.id }));
}

async function doReview() {
  const r = current.value;
  if (!r) return;
  if (!reviewComment.value.trim()) return message.warning('请填写评价理由');
  await reviewReport(r.id, reviewComment.value.trim(), approved.value);
  if (rectifyContent.value.trim()) {
    if (!rectifySubTaskId.value) return message.warning('整改要求转检查项需选择关联子任务');
    await convertReportToCheckItem(r.id, rectifyContent.value.trim(), rectifySubTaskId.value);
  }
  showReview.value = false;
  load();
  store.bump();
}

const columns = computed(() => [
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (r: TaskReport) =>
      h(
        NTag,
        // naive-ui 2.45 的 NTag color 仅接受 TagColor 对象
        { size: 'small', bordered: false, color: { color: '#e8f3ff', textColor: '#2080f0' } },
        { default: () => REPORT_TYPE_LABEL[r.type] }
      )
  },
  { title: '摘要', key: 'title', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '任务',
    key: 'taskId',
    width: 160,
    ellipsis: { tooltip: true },
    render: (r: TaskReport) => taskName(r.taskId)
  },
  { title: '提交人', key: 'submitterName', width: 90 },
  { title: '提交时间', key: 'submitTime', width: 150 },
  {
    title: '是否完成',
    key: 'finished',
    width: 100,
    render: (r: TaskReport) =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: r.finished === 1 ? 'success' : r.finished === 0 ? 'warning' : 'default'
        },
        { default: () => (r.finished === 1 ? '已完成' : r.finished === 0 ? `${r.finishProgress ?? 0}%` : '未表态') }
      )
  },
  {
    title: '评价',
    key: 'reviewed',
    width: 90,
    render: (r: TaskReport) =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: r.reviewApproved == null ? 'warning' : r.reviewApproved ? 'success' : 'error'
        },
        { default: () => (r.reviewApproved == null ? '待评价' : r.reviewApproved ? '认可' : '不认可') }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right' as const,
    render: (r: TaskReport) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', type: 'primary', secondary: true, onClick: () => openReview(r) },
              { default: () => (r.reviewApproved == null ? '评价' : '再评价') }
            )
          ]
        }
      )
  }
]);
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" justify="space-between" style="width: 100%">
        <span>任务汇报（日报/周报/阶段性/自定义）</span>
        <NSpace align="center" :size="8">
          <NSelect
            v-model:value="targetTaskId"
            :options="tasks.map(t => ({ label: t.title, value: t.id }))"
            placeholder="选择汇报的任务"
            filterable
            clearable
            size="small"
            style="width: 220px"
          />
          <NButton v-if="hasAuth(TASK_PERMS.report.code)" type="primary" size="small" secondary @click="openSubmit">
            提交汇报
          </NButton>
        </NSpace>
      </NSpace>
    </template>
    <NDataTable :columns="columns" :data="reports" :row-key="r => r.id" :pagination="{ pageSize: 10 }" size="small" />
  </NCard>

  <!-- 提交汇报（与任务详情同一结构化表单） -->
  <ReportFormModal v-model:show="showSubmit" :task-id="targetTaskId" @saved="onSubmitted" />

  <!-- 评价 -->
  <NModal v-model:show="showReview" preset="card" title="汇报评价与整改" style="width: 560px">
    <div v-if="current" style="margin-bottom: 12px">
      <NTag size="small" :bordered="false">{{ REPORT_TYPE_LABEL[current.type] }}</NTag>
      <NText strong style="margin-left: 8px">{{ current.submitterName }} · {{ current.title }}</NText>
      <NText depth="2" style="display: block; margin-top: 8px; white-space: pre-wrap">{{ current.content }}</NText>
    </div>
    <NForm label-placement="left" label-width="90">
      <NFormItem label="是否认可" required>
        <NRadioGroup v-model:value="approved">
          <NRadio :value="true">认可</NRadio>
          <NRadio :value="false">不认可</NRadio>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="评价理由" required>
        <NInput v-model:value="reviewComment" type="textarea" :rows="3" placeholder="认可或不认可的理由（必填）" />
      </NFormItem>
      <NFormItem label="整改要求">
        <NInput v-model:value="rectifyContent" placeholder="选填：填写后转为检查项跟进" />
      </NFormItem>
      <NFormItem v-if="rectifyContent.trim()" label="关联子任务" required>
        <NSelect
          v-model:value="rectifySubTaskId"
          :options="subTaskOptions"
          placeholder="检查项必须关联该任务的直接子任务"
          filterable
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showReview = false">取消</NButton>
        <NButton type="primary" @click="doReview">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
