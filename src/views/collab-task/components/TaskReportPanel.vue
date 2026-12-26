<script setup lang="ts">
/**
 * 任务详情「汇报」面板（20261023-chenweihua）
 *
 * 承载需求 3、4 的可视化部分：
 * - 成员汇报统计（是否汇报过、汇报次数、是否完成、是否超时、待评价条数）由后端
 *   /oa/task/report/stats 聚合，前端不再自行数数，避免与结项门槛口径不一致；
 * - 参与人随时可提交结构化完成情况汇报（ReportFormModal）；
 * - 负责人可对单条汇报快速评价，也可用「结项汇报」一次性补齐评价 + 标记完成（ClosingReportModal）。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NEllipsis,
  NEmpty,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSpace,
  NTable,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { ensureUserNames, fetchReportStats, fetchReports, reviewReport, userNameOf } from '@/service/api/collab-task';
import { useAuthStore } from '@/store/modules/auth';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { REPORT_TYPE_LABEL } from '@/types/api/collab-task';
import type { MemberReportStat, Task, TaskReport } from '@/types/api/collab-task';
import ReportFormModal from './ReportFormModal.vue';
import ClosingReportModal from './ClosingReportModal.vue';

const props = defineProps<{ taskId: string; task: Task | null }>();
const emit = defineEmits<{ (e: 'changed'): void }>();

const message = useMessage();
const authStore = useAuthStore();
const me = computed(() => String(authStore.userInfo?.user?.userId || ''));

const stats = ref<MemberReportStat[]>([]);
const reports = ref<TaskReport[]>([]);

/** 是否任务负责人（后端只允许负责人结项/评价，故按钮显隐同口径） */
const isOwner = computed(() => {
  const task = props.task;
  return task ? String(task.assigneeId || '') === me.value : false;
});
/** 是否任务成员（负责人或参与人），成员才能提交完成情况汇报 */
const isMember = computed(() => {
  const task = props.task;
  if (!task) return false;
  return [task.assigneeId, ...(task.participantIds || [])].map(String).includes(me.value);
});

/** 参与人汇报（结项时要逐条评价，负责人自己的结项汇报不再参与评价） */
const memberReports = computed(() => reports.value.filter(r => r.reportCategory !== 'OWNER'));

/** 未评价条数汇总：负责人结项前的提示，避免提交被后端拒绝 */
const unreviewedTotal = computed(() => stats.value.reduce((n, s) => n + s.unreviewedCount, 0));

const showReportForm = ref(false);
const editing = ref<TaskReport | null>(null);
const showClosing = ref(false);

/** 单条评价弹窗 */
const reviewing = ref<TaskReport | null>(null);
const reviewForm = ref<{ approved: boolean; comment: string }>({ approved: true, comment: '' });

async function load() {
  if (!props.taskId) return;
  await ensureUserNames();
  // 统计与明细同一批数据，并行取，抽屉里切换任务时不产生串行等待
  const [s, r] = await Promise.all([fetchReportStats(props.taskId), fetchReports(props.taskId)]);
  stats.value = s.data;
  reports.value = r.data;
}

watch(() => props.taskId, load, { immediate: true });

/** 汇报增删改后既要刷新本面板，也要通知抽屉（进度/状态可能被结项改写） */
function onSaved() {
  editing.value = null;
  load();
  emit('changed');
}

function openCreate() {
  editing.value = null;
  showReportForm.value = true;
}

function openEdit(r: TaskReport) {
  editing.value = r;
  showReportForm.value = true;
}

function openReview(r: TaskReport) {
  reviewing.value = r;
  reviewForm.value = { approved: r.reviewApproved ?? true, comment: r.reviewRemark || '' };
}

async function submitReview() {
  const r = reviewing.value;
  if (!r) return;
  if (!reviewForm.value.comment.trim()) return message.warning('请填写评价理由');
  await reviewReport(r.id, reviewForm.value.comment.trim(), reviewForm.value.approved);
  reviewing.value = null;
  load();
}

/** 允许修改：本人未评价的参与人汇报（评价后即为负责人结论，参与者不可再改口径） */
function editable(r: TaskReport) {
  return r.reportCategory !== 'OWNER' && String(r.submitterId) === me.value && r.reviewApproved == null;
}

/** 明细展开：结构化五项标题各占一行（20261120 由「 | 」横排改为逐行返回） */
function structParts(r: TaskReport): string[] {
  const parts: string[] = [];
  if (r.workItems) parts.push(`工作事项：${r.workItems}`);
  if (r.problems) parts.push(`遇到问题：${r.problems}`);
  if (r.solutions) parts.push(`如何解决：${r.solutions}`);
  if (r.supports) parts.push(`需要支持：${r.supports}`);
  if (r.nextPlan) parts.push(`下一步：${r.nextPlan}`);
  return parts;
}
</script>

<template>
  <div>
    <NSpace align="center" justify="space-between" wrap style="margin-bottom: 12px">
      <NText depth="3" style="font-size: 12px">
        参与人可随时提交完成情况汇报；负责人结项前须逐条评价，当前待评价 {{ unreviewedTotal }} 条。
      </NText>
      <NSpace>
        <NButton v-if="isMember" size="small" type="primary" secondary @click="openCreate">提交完成情况汇报</NButton>
        <NButton v-if="isOwner" size="small" type="success" :disabled="unreviewedTotal > 0" @click="showClosing = true">
          结项汇报{{ unreviewedTotal > 0 ? `（${unreviewedTotal} 条待评价）` : '' }}
        </NButton>
      </NSpace>
    </NSpace>

    <!-- 成员汇报统计 -->
    <NTable v-if="stats.length" size="small" :single-line="false" bordered style="margin-bottom: 16px">
      <thead>
        <tr>
          <th>成员</th>
          <th>角色</th>
          <th>汇报次数</th>
          <th>最近汇报</th>
          <th>是否完成</th>
          <th>是否超时</th>
          <th>待评价</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in stats" :key="s.userId">
          <td>{{ s.userName || userNameOf(s.userId) }}</td>
          <td>
            <NTag size="tiny" :bordered="false" :type="s.role === 'OWNER' ? 'info' : 'default'">
              {{ s.role === 'OWNER' ? '负责人' : '参与人' }}
            </NTag>
          </td>
          <td>{{ s.reportCount > 0 ? `${s.reportCount} 次` : '未汇报' }}</td>
          <td>{{ s.lastReportTime || '-' }}</td>
          <td>
            <NTag v-if="s.finished === 1" size="tiny" :bordered="false" type="success">已完成</NTag>
            <NTag v-else-if="s.finished === 0" size="tiny" :bordered="false" type="warning">
              进行中 {{ s.finishProgress ?? 0 }}%
            </NTag>
            <NText v-else depth="3">-</NText>
          </td>
          <td>
            <NTag v-if="s.overdue" size="tiny" :bordered="false" type="error">超时</NTag>
            <NText v-else depth="3">正常</NText>
          </td>
          <td>
            <NTag v-if="s.unreviewedCount" size="tiny" :bordered="false" type="error">{{ s.unreviewedCount }}</NTag>
            <NText v-else depth="3">0</NText>
          </td>
        </tr>
      </tbody>
    </NTable>

    <!-- 汇报明细 -->
    <NEmpty v-if="!reports.length" description="暂无汇报记录" />
    <div
      v-for="r in reports"
      :key="r.id"
      style="border: 1px solid #efeff5; border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; background: #fff"
    >
      <NSpace align="center" :wrap="false" style="margin-bottom: 6px">
        <NTag size="small" :bordered="false" :type="r.reportCategory === 'OWNER' ? 'info' : 'default'">
          {{ r.reportCategory === 'OWNER' ? '负责人' : '参与人' }}
        </NTag>
        <NText strong style="font-size: 13px">{{ r.submitterName || userNameOf(r.submitterId) }}</NText>
        <NTag size="tiny" :bordered="false">{{ REPORT_TYPE_LABEL[r.type] }}</NTag>
        <NText v-if="r.workDate" depth="3" style="font-size: 12px">{{ r.workDate }}</NText>
        <NText depth="3" style="font-size: 12px">{{ r.submitTime }}</NText>
        <NTag v-if="r.finished === 1" size="tiny" :bordered="false" type="success">已完成</NTag>
        <NTag v-else-if="r.finished === 0" size="tiny" :bordered="false" type="warning">
          完成 {{ r.finishProgress ?? 0 }}%
        </NTag>
        <NTag v-if="r.actualHours != null" size="tiny" :bordered="false">投入 {{ r.actualHours }}h</NTag>
        <NTag v-if="r.reviewApproved == null" size="tiny" :bordered="false" type="error">待评价</NTag>
        <NTag v-else size="tiny" :bordered="false" :type="r.reviewApproved ? 'success' : 'warning'">
          {{ r.reviewApproved ? '认可' : '不认可' }}
        </NTag>
      </NSpace>

      <NEllipsis :line-clamp="2" :tooltip="false" style="font-size: 13px">
        <!-- 汇报内容为成员提交的富文本，属不可信 HTML：输出前必须过 sanitizeRichTextHtml（DOMPurify 白名单消毒），否则构成存储型 XSS -->
        <!-- eslint-disable-next-line vue/no-v-html, v-html-sanitize/require-sanitized-v-html -- 已消毒 -->
        <span v-html="sanitizeRichTextHtml(r.content)"></span>
      </NEllipsis>
      <!-- 20261120：工作事项/遇到问题/如何解决/需要支持/下一步 一个标题单独一行 -->
      <div v-if="structParts(r).length" style="margin-top: 4px">
        <NText v-for="(p, i) in structParts(r)" :key="i" depth="3" style="display: block; font-size: 12px">
          {{ p }}
        </NText>
      </div>
      <NText v-if="r.reviewRemark" depth="3" style="display: block; margin-top: 4px; font-size: 12px">
        评价（{{ r.reviewerName || '-' }} {{ r.reviewTime || '' }}）：{{ r.reviewRemark }}
      </NText>

      <NSpace justify="end" size="small" style="margin-top: 6px">
        <NButton v-if="isOwner && r.reportCategory !== 'OWNER'" size="tiny" @click="openReview(r)">评价</NButton>
        <NButton v-if="editable(r)" size="tiny" @click="openEdit(r)">修改</NButton>
      </NSpace>
    </div>

    <ReportFormModal v-model:show="showReportForm" :task-id="taskId" :report="editing" @saved="onSaved" />
    <ClosingReportModal v-model:show="showClosing" :task-id="taskId" :member-reports="memberReports" @saved="onSaved" />

    <!-- 单条评价（负责人）：与结项评价同一后端接口，认可/不认可都要写理由 -->
    <NModal
      :show="!!reviewing"
      preset="card"
      title="评价汇报"
      style="width: 480px"
      @update:show="
        v => {
          if (!v) reviewing = null;
        }
      "
    >
      <NSpace vertical>
        <NText depth="3" style="font-size: 12px">{{ reviewing?.submitterName }}｜{{ reviewing?.submitTime }}</NText>
        <NRadioGroup v-model:value="reviewForm.approved">
          <NRadio :value="true">认可</NRadio>
          <NRadio :value="false">不认可</NRadio>
        </NRadioGroup>
        <NInput v-model:value="reviewForm.comment" type="textarea" :rows="3" placeholder="评价理由" />
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewing = null">取消</NButton>
          <NButton type="primary" @click="submitReview">提交评价</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
