<script setup lang="ts">
/**
 * 任务汇报（§6.4.4 / §6.4.6⑤）
 * 日报/周报/阶段性/自定义；与任务关联自动填充；上级批阅；整改转检查项闭环
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { addCheckItem, fetchReports, fetchTaskPage, reviewReport, submitReport } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { ReportType, Task, TaskReport } from '@/types/api/collab-task';
import { REPORT_TYPE_LABEL } from '@/types/api/collab-task';

defineOptions({ name: 'CollabTaskCollabReport' });

const store = useCollabTaskStore();
const message = useMessage();
const reports = ref<TaskReport[]>([]);
const tasks = ref<Task[]>([]);
const showSubmit = ref(false);
const showReview = ref(false);
const current = ref<TaskReport | null>(null);

const form = ref({ taskId: '', type: 'WEEKLY' as ReportType, title: '', content: '' });
const reviewRemark = ref('');
const rectifyTitle = ref('');

async function load() {
  reports.value = (await fetchReports()).data;
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

const taskName = (id: string) => tasks.value.find(t => t.id === id)?.title || id;

async function doSubmit() {
  if (!form.value.taskId || !form.value.title.trim()) return message.warning('请选择任务并填写标题');
  await submitReport(form.value.taskId, {
    type: form.value.type,
    title: form.value.title,
    content: form.value.content
  });
  message.success('汇报已提交，内容自动同步任务日志（§6.4.6⑤）');
  showSubmit.value = false;
  form.value = { taskId: '', type: 'WEEKLY', title: '', content: '' };
  load();
  store.bump();
}

function openReview(r: TaskReport) {
  current.value = r;
  reviewRemark.value = r.reviewRemark || '';
  rectifyTitle.value = '';
  showReview.value = true;
}

async function doReview() {
  if (!current.value) return;
  if (!reviewRemark.value.trim()) return message.warning('请填写批阅意见');
  await reviewReport(current.value.id, reviewRemark.value);
  // 整改要求一键转检查项（§6.4.6⑤ 汇报-批阅-整改-验证 闭环）
  if (rectifyTitle.value.trim()) {
    await addCheckItem(current.value.taskId, rectifyTitle.value.trim());
    message.success('整改要求已转为检查项');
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
        { size: 'small', bordered: false, color: '#e8f3ff', 'text-color': '#2080f0' },
        { default: () => REPORT_TYPE_LABEL[r.type] }
      )
  },
  { title: '标题', key: 'title', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '任务',
    key: 'taskId',
    width: 180,
    ellipsis: { tooltip: true },
    render: (r: TaskReport) => taskName(r.taskId)
  },
  { title: '提交人', key: 'submitterName', width: 90 },
  { title: '提交时间', key: 'submitTime', width: 140 },
  {
    title: '批阅',
    key: 'reviewed',
    width: 90,
    render: (r: TaskReport) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: r.reviewed ? 'success' : 'warning' },
        { default: () => (r.reviewed ? '已批阅' : '待批阅') }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: (r: TaskReport) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', type: 'primary', secondary: true, onClick: () => openReview(r) },
              { default: () => '批阅' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                onClick: () => {
                  current.value = r;
                  showReview.value = true;
                }
              },
              { default: () => '详情' }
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
        <NButton type="primary" size="small" secondary @click="showSubmit = true">提交汇报</NButton>
      </NSpace>
    </template>
    <NDataTable :columns="columns" :data="reports" :row-key="r => r.id" :pagination="{ pageSize: 10 }" size="small" />
  </NCard>

  <!-- 提交汇报 -->
  <NModal v-model:show="showSubmit" preset="card" title="提交汇报" style="width: 520px">
    <NForm label-placement="left" label-width="90">
      <NFormItem label="关联任务" required>
        <NSelect v-model:value="form.taskId" :options="tasks.map(t => ({ label: t.title, value: t.id }))" filterable />
      </NFormItem>
      <NFormItem label="汇报类型">
        <NSelect
          v-model:value="form.type"
          :options="Object.entries(REPORT_TYPE_LABEL).map(([v, l]) => ({ label: l, value: v }))"
        />
      </NFormItem>
      <NFormItem label="标题" required>
        <NInput v-model:value="form.title" placeholder="如：第 30 周周报" />
      </NFormItem>
      <NFormItem label="内容">
        <NInput
          v-model:value="form.content"
          type="textarea"
          :rows="5"
          placeholder="工作完成情况、明日/下周计划、风险与求助"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showSubmit = false">取消</NButton>
        <NButton type="primary" @click="doSubmit">提交</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 批阅 -->
  <NModal v-model:show="showReview" preset="card" title="汇报批阅" style="width: 520px">
    <div v-if="current" style="margin-bottom: 12px">
      <NTag size="small" :bordered="false" :color="{ color: '#f0f0f0' }">{{ REPORT_TYPE_LABEL[current.type] }}</NTag>
      <NText strong style="margin-left: 8px">{{ current.title }}</NText>
      <NText depth="2" style="display: block; margin-top: 8px; white-space: pre-wrap">{{ current.content }}</NText>
    </div>
    <NForm label-placement="left" label-width="90">
      <NFormItem label="批阅意见">
        <NInput v-model:value="reviewRemark" type="textarea" :rows="3" placeholder="批注与回复" />
      </NFormItem>
      <NFormItem label="整改要求">
        <NInput v-model:value="rectifyTitle" placeholder="填写的整改要求将一键转为检查项（闭环）" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showReview = false">取消</NButton>
        <NButton type="primary" @click="doReview">确认批阅</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
