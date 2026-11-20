<script setup lang="ts">
/**
 * 报告提交类任务详情（20261116-chenweihua）
 *
 * 路由 /collab-task/report/detail/:id 命中「报告提交」类任务（如：月度报告提交）时，
 * 由 detail/index.vue 分支渲染本组件；普通任务仍走原通用详情，互不影响。
 *
 * 整页布局（自上而下）：
 *  1. 页头栏：返回任务列表 / 标题+状态 / 复制报告链接 / 催办未交 / 刷新（sticky 吸顶）；
 *  2. 概览指标条：提交进度 / 已提交 / 未提交 / 待审批，一眼掌握收集情况；
 *  3. 信息区：「任务信息」全宽、一行三列且每项标题左值右，「报告模板与要求」顺接其下；
 *  4. 提交与审批区：成员提交统计表 + 汇报记录审批（复用 /oa/task/report/* 现有接口）。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NInput,
  NModal,
  NProgress,
  NRadio,
  NRadioGroup,
  NSpin,
  NTable,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import SvgIcon from '@/components/custom/svg-icon.vue';
import TaskStatusTag from './TaskStatusTag.vue';
import {
  ensureUserNames,
  fetchReportStats,
  fetchReports,
  reviewReport,
  urgeTask,
  userNameOf
} from '@/service/api/collab-task';
import { useAuthStore } from '@/store/modules/auth';
import { usePerms } from '../composables/usePerms';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { REPORT_TYPE_LABEL, type MemberReportStat, type Task, type TaskReport } from '@/types/api/collab-task';

const props = defineProps<{ task: Task }>();
/** 审批/催办等动作后通知父级刷新任务（状态可能被后端联动改写） */
const emit = defineEmits<{ (e: 'changed'): void }>();

const router = useRouter();
const message = useMessage();
const { can } = usePerms();
const authStore = useAuthStore();
const me = computed(() => String(authStore.userInfo?.user?.userId || ''));

/** 后端只允许负责人评价汇报，按钮显隐同口径 */
const isOwner = computed(() => String(props.task.assigneeId || '') === me.value);
/** 催办权限：负责人或持有任务编辑权限者 */
const canUrge = computed(() => isOwner.value || can('task:update'));

/* ==== 加载：成员统计 + 汇报明细并行取，避免串行等待 ==== */
const loading = ref(false);
const stats = ref<MemberReportStat[]>([]);
const reports = ref<TaskReport[]>([]);

async function load() {
  loading.value = true;
  try {
    await ensureUserNames();
    const [s, r] = await Promise.all([fetchReportStats(props.task.id), fetchReports(props.task.id)]);
    stats.value = s.data;
    reports.value = r.data;
  } finally {
    loading.value = false;
  }
}

watch(() => props.task.id, load, { immediate: true });

/* ==== 概览指标：口径与后端 report/stats 一致，前端只做展示聚合 ==== */
const participants = computed(() => stats.value.filter(s => s.role === 'PARTICIPANT'));
const totalMembers = computed(() => participants.value.length || (props.task.participantIds || []).length);
const submittedCount = computed(() => participants.value.filter(s => s.reportCount > 0).length);
const unsubmittedCount = computed(() => Math.max(totalMembers.value - submittedCount.value, 0));
const unreviewedTotal = computed(() => stats.value.reduce((n, s) => n + s.unreviewedCount, 0));
const progressPct = computed(() =>
  totalMembers.value ? Math.round((submittedCount.value / totalMembers.value) * 100) : 0
);

/* ==== 任务信息 / 模板与要求：兼容 customFields 多种键名与附件两种模板来源 ==== */
const cf = computed(() => (props.task.customFields || {}) as Record<string, unknown>);
/** 报告归属期间：优先自定义字段，否则取计划开始时间的年月 */
const period = computed(
  () => String(cf.value.reportPeriod || cf.value.period || '') || (props.task.planStart || '').slice(0, 7) || '-'
);
/** Excel 模板：优先附件中的 xlsx，其次 customFields.templateUrl */
const template = computed(() => {
  const att = (props.task.attachments || []).find(a => /\.xlsx?$/i.test(a.fileName || ''));
  if (att) return { name: att.fileName, url: att.fileUrl };
  const url = typeof cf.value.templateUrl === 'string' ? cf.value.templateUrl : '';
  return url ? { name: 'Excel 模板.xlsx', url } : null;
});
/** 填报要求：自定义字段优先，回退任务描述 */
const requirement = computed(() =>
  String(cf.value.requirement || cf.value.fillRequirement || props.task.description || '')
);

/* ==== 页头动作 ==== */
function goBack() {
  router.push('/collab-task/views/list');
}

/** 复制当前页地址作为报告链接；非安全上下文（http://IP）无 clipboard API 时退回 execCommand */
async function copyLink() {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    message.success('报告链接已复制');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) message.success('报告链接已复制');
    else message.error('复制失败，请手动复制地址栏链接');
  }
}

/** 催办未交：复用任务催办接口，后端按未提交成员推送 */
async function urge() {
  await urgeTask(props.task.id);
  message.success('已向未提交成员发送催办提醒');
}

function refresh() {
  load();
  emit('changed');
}

/* ==== 提交与审批 ==== */
/** 某成员的汇报明细（弹窗展示用），按时间倒序 */
const viewingMember = ref<MemberReportStat | null>(null);
const memberReports = computed(() =>
  viewingMember.value
    ? reports.value
        .filter(r => String(r.submitterId) === String(viewingMember.value?.userId))
        .slice()
        .sort((a, b) => (b.submitTime || '').localeCompare(a.submitTime || ''))
    : []
);

/** 单条审批弹窗 */
const reviewing = ref<TaskReport | null>(null);
const reviewForm = ref<{ approved: boolean; comment: string }>({ approved: true, comment: '' });
const reviewingBusy = ref(false);

function openReview(r: TaskReport) {
  reviewing.value = r;
  reviewForm.value = { approved: r.reviewApproved ?? true, comment: r.reviewRemark || '' };
}

async function submitReview() {
  const r = reviewing.value;
  if (!r) return;
  if (!reviewForm.value.comment.trim()) {
    message.warning('请填写审批意见');
    return;
  }
  reviewingBusy.value = true;
  try {
    await reviewReport(r.id, reviewForm.value.comment.trim(), reviewForm.value.approved);
    message.success(reviewForm.value.approved ? '已通过' : '已驳回');
    reviewing.value = null;
    await load();
    emit('changed');
  } finally {
    reviewingBusy.value = false;
  }
}

/** 审批状态三态：未评价=待审批 / 认可=已通过 / 不认可=已驳回 */
function reviewState(r: TaskReport): { label: string; type: 'warning' | 'success' | 'error' } {
  if (r.reviewApproved == null) return { label: '待审批', type: 'warning' };
  return r.reviewApproved ? { label: '已通过', type: 'success' } : { label: '已驳回', type: 'error' };
}

/** 成员提交状态：未提交且已过截止日 → 逾期红，其余默认灰 */
function submitState(s: MemberReportStat): { label: string; type: 'success' | 'error' | 'default' } {
  if (s.reportCount > 0) return { label: '已提交', type: 'success' };
  return s.overdue ? { label: '逾期未交', type: 'error' } : { label: '未提交', type: 'default' };
}

/** 汇报记录全量倒序，供审批区直接批阅 */
const sortedReports = computed(() =>
  reports.value.slice().sort((a, b) => (b.submitTime || '').localeCompare(a.submitTime || ''))
);

/** 结构化完成情况摘要（与 TaskReportPanel 同一展示约定） */
function structText(r: TaskReport): string {
  const parts: string[] = [];
  if (r.workItems) parts.push(`工作事项：${r.workItems}`);
  if (r.problems) parts.push(`遇到问题：${r.problems}`);
  if (r.solutions) parts.push(`如何解决：${r.solutions}`);
  if (r.supports) parts.push(`需要支持：${r.supports}`);
  if (r.nextPlan) parts.push(`下一步：${r.nextPlan}`);
  return parts.join('  |  ');
}
</script>

<template>
  <div class="rtd">
    <!-- 1) 页头栏：吸顶，滚动时标题与主操作始终可达 -->
    <header class="rtd-header">
      <div class="rtd-header-left">
        <NButton text type="primary" @click="goBack">
          <template #icon><SvgIcon icon="mdi:arrow-left" /></template>
          返回任务列表
        </NButton>
        <NDivider vertical />
        <h1 class="rtd-title">{{ task.title }}</h1>
        <TaskStatusTag :status="task.status" />
      </div>
      <div class="rtd-header-actions">
        <NButton size="small" secondary @click="copyLink">
          <template #icon><SvgIcon icon="mdi:share-variant" /></template>
          复制报告链接
        </NButton>
        <NButton
          size="small"
          type="primary"
          :disabled="!canUrge || unsubmittedCount === 0"
          @click="urge"
        >
          <template #icon><SvgIcon icon="mdi:bell-ring-outline" /></template>
          催办未交{{ unsubmittedCount > 0 ? `（${unsubmittedCount}）` : '' }}
        </NButton>
        <NButton size="small" quaternary circle aria-label="刷新" @click="refresh">
          <template #icon><SvgIcon icon="mdi:refresh" /></template>
        </NButton>
      </div>
    </header>

    <!-- 2) 概览指标条 -->
    <section class="rtd-stats">
      <div class="rtd-stat">
        <div class="rtd-stat-label">提交进度</div>
        <div class="rtd-stat-value">{{ progressPct }}<span class="rtd-stat-unit">%</span></div>
        <NProgress
          type="line"
          :percentage="progressPct"
          :height="6"
          :border-radius="3"
          :fill-border-radius="3"
          color="#18a058"
          rail-color="rgba(24, 160, 88, 0.15)"
        />
      </div>
      <div class="rtd-stat">
        <div class="rtd-stat-label">已提交</div>
        <div class="rtd-stat-value rtd-green">{{ submittedCount }}<span class="rtd-stat-unit">/ {{ totalMembers }}</span></div>
        <div class="rtd-stat-sub">按参与人统计</div>
      </div>
      <div class="rtd-stat">
        <div class="rtd-stat-label">未提交</div>
        <div class="rtd-stat-value" :class="unsubmittedCount > 0 ? 'rtd-amber' : 'rtd-green'">{{ unsubmittedCount }}</div>
        <div class="rtd-stat-sub">{{ unsubmittedCount > 0 ? '可一键催办' : '全部已交' }}</div>
      </div>
      <div class="rtd-stat">
        <div class="rtd-stat-label">待审批</div>
        <div class="rtd-stat-value" :class="unreviewedTotal > 0 ? 'rtd-blue' : 'rtd-green'">{{ unreviewedTotal }}</div>
        <div class="rtd-stat-sub">负责人批阅后清零</div>
      </div>
    </section>

    <!-- 3) 信息区：任务信息全宽三列，模板与要求卡顺接其下 -->
    <section class="rtd-grid">
      <NCard size="small" :bordered="true" class="rtd-card">
        <div class="rtd-sec-title">任务信息</div>
        <!-- 一行三列，每项标题左、值右；窄屏由 CSS 折为两列/单列 -->
        <div class="rtd-info">
          <div class="rtd-info-item">
            <span class="rtd-info-label">类型</span>
            <span class="rtd-info-value">{{ task.type || '-' }}</span>
          </div>
          <div class="rtd-info-item">
            <span class="rtd-info-label">报告期间</span>
            <span class="rtd-info-value">{{ period }}</span>
          </div>
          <div class="rtd-info-item">
            <span class="rtd-info-label">开始</span>
            <span class="rtd-info-value">{{ task.planStart || '不限' }}</span>
          </div>
          <div class="rtd-info-item">
            <span class="rtd-info-label">截止</span>
            <span class="rtd-info-value">{{ task.planEnd || '不限' }}</span>
          </div>
          <div class="rtd-info-item">
            <span class="rtd-info-label">创建人</span>
            <span class="rtd-info-value">{{ task.creatorName || userNameOf(task.creatorId) }}</span>
          </div>
          <div class="rtd-info-item">
            <span class="rtd-info-label">当前状态</span>
            <span class="rtd-info-value"><TaskStatusTag :status="task.status" /></span>
          </div>
        </div>
      </NCard>

      <NCard size="small" :bordered="true" class="rtd-card">
        <div class="rtd-sec-title">报告模板与要求</div>
        <div v-if="template" class="rtd-template">
          <SvgIcon icon="mdi:file-excel-outline" class="rtd-template-icon" />
          <div class="rtd-template-meta">
            <div class="rtd-template-name">{{ template.name }}</div>
            <div class="rtd-template-sub">Excel 模板（仅支持 .xlsx 格式），下载后按模板格式填写</div>
          </div>
          <NButton size="small" type="primary" tag="a" :href="template.url" :download="template.name">
            <template #icon><SvgIcon icon="mdi:download" /></template>
            下载模板
          </NButton>
        </div>
        <NEmpty v-else size="small" description="暂未上传模板" class="rtd-template-empty" />
        <NAlert v-if="requirement" type="info" :bordered="false" class="rtd-requirement">
          <template #header>填报要求</template>
          <!-- 要求可能来自富文本描述，统一 sanitize 后渲染 -->
          <div class="rtd-requirement-body" v-html="sanitizeRichTextHtml(requirement)"></div>
        </NAlert>
      </NCard>
    </section>

    <!-- 4) 提交与审批区 -->
    <NCard size="small" :bordered="true" class="rtd-card">
      <div class="rtd-sec-title">
        提交与审批
        <NText depth="3" class="rtd-sec-sub">成员提交统计与汇报批阅，审批后状态实时刷新</NText>
      </div>
      <NSpin :show="loading">
        <NTable v-if="stats.length" size="small" :single-line="false" bordered class="rtd-table">
          <thead>
            <tr>
              <th>成员</th>
              <th>角色</th>
              <th>提交状态</th>
              <th>汇报次数</th>
              <th>最近提交</th>
              <th>待审批</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in stats" :key="s.userId">
              <td>{{ s.userName || userNameOf(s.userId) }}</td>
              <td>
                <NTag size="small" :bordered="false" :type="s.role === 'OWNER' ? 'info' : 'default'">
                  {{ s.role === 'OWNER' ? '负责人' : '参与人' }}
                </NTag>
              </td>
              <td>
                <NTag size="small" :bordered="false" :type="submitState(s).type">{{ submitState(s).label }}</NTag>
              </td>
              <td>{{ s.reportCount > 0 ? `${s.reportCount} 次` : '-' }}</td>
              <td>{{ s.lastReportTime || '-' }}</td>
              <td>
                <NTag v-if="s.unreviewedCount > 0" size="small" :bordered="false" type="warning">
                  {{ s.unreviewedCount }} 条
                </NTag>
                <span v-else>-</span>
              </td>
              <td>
                <NButton
                  size="tiny"
                  text
                  type="primary"
                  :disabled="s.reportCount === 0"
                  @click="viewingMember = s"
                >
                  查看汇报
                </NButton>
              </td>
            </tr>
          </tbody>
        </NTable>
        <NEmpty v-else-if="!loading" description="暂无参与人" class="rtd-empty" />

        <!-- 汇报记录：负责人可直接逐条批阅 -->
        <template v-if="sortedReports.length">
          <div class="rtd-sec-title rtd-records-title">汇报记录</div>
          <NTable size="small" :single-line="false" bordered class="rtd-table">
            <thead>
              <tr>
                <th>提交人</th>
                <th>类型</th>
                <th>标题</th>
                <th>提交时间</th>
                <th>审批状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in sortedReports" :key="r.id">
                <td>{{ r.submitterName || userNameOf(r.submitterId) }}</td>
                <td>{{ REPORT_TYPE_LABEL[r.type] || r.type }}</td>
                <td>{{ r.title || '-' }}</td>
                <td>{{ r.submitTime || '-' }}</td>
                <td>
                  <NTag size="small" :bordered="false" :type="reviewState(r).type">{{ reviewState(r).label }}</NTag>
                </td>
                <td>
                  <NButton
                    v-if="isOwner && r.reviewApproved == null"
                    size="tiny"
                    type="primary"
                    secondary
                    @click="openReview(r)"
                  >
                    审批
                  </NButton>
                  <NText v-else depth="3" style="font-size: 12px">{{ r.reviewRemark || '-' }}</NText>
                </td>
              </tr>
            </tbody>
          </NTable>
        </template>
      </NSpin>
    </NCard>

    <!-- 成员汇报明细弹窗 -->
    <NModal
      :show="!!viewingMember"
      preset="card"
      :title="`${viewingMember?.userName || ''} 的汇报记录`"
      class="rtd-modal"
      style="width: 640px; max-width: 92vw"
      :bordered="false"
      size="small"
      @update:show="v => !v && (viewingMember = null)"
    >
      <div class="rtd-scroll rtd-member-reports">
        <div v-for="r in memberReports" :key="r.id" class="rtd-report-item">
          <div class="rtd-report-head">
            <NTag size="small" :bordered="false" type="info">{{ REPORT_TYPE_LABEL[r.type] || r.type }}</NTag>
            <span class="rtd-report-title">{{ r.title || '完成情况汇报' }}</span>
            <NTag size="small" :bordered="false" :type="reviewState(r).type">{{ reviewState(r).label }}</NTag>
            <NText depth="3" class="rtd-report-time">{{ r.submitTime }}</NText>
          </div>
          <div v-if="structText(r)" class="rtd-report-struct">{{ structText(r) }}</div>
          <div v-if="r.content" class="rtd-report-content" v-html="sanitizeRichTextHtml(r.content)"></div>
          <div v-if="isOwner && r.reviewApproved == null" class="rtd-report-foot">
            <NButton size="tiny" type="primary" secondary @click="openReview(r)">审批</NButton>
          </div>
        </div>
        <NEmpty v-if="!memberReports.length" size="small" description="暂无汇报" />
      </div>
    </NModal>

    <!-- 审批弹窗：通过/驳回 + 意见（与 TaskReportPanel 同一后端接口） -->
    <NModal
      :show="!!reviewing"
      preset="card"
      title="汇报审批"
      class="rtd-modal rtd-review-modal"
      style="width: 480px; max-width: 92vw"
      :bordered="false"
      size="small"
      @update:show="v => !v && (reviewing = null)"
    >
      <div class="rtd-review-body">
        <div class="rtd-review-target">
          {{ reviewing?.submitterName }} · {{ reviewing?.title || '完成情况汇报' }}
        </div>
        <NRadioGroup v-model:value="reviewForm.approved">
          <NRadio :value="true">通过</NRadio>
          <NRadio :value="false">驳回</NRadio>
        </NRadioGroup>
        <NInput
          v-model:value="reviewForm.comment"
          type="textarea"
          placeholder="请填写审批意见（必填）"
          :autosize="{ minRows: 3, maxRows: 6 }"
        />
        <div class="rtd-review-actions">
          <NButton size="small" @click="reviewing = null">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewingBusy" @click="submitReview">提交审批</NButton>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
/* ==== 整页骨架：纵向分区，间距统一 16px ==== */
.rtd {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 页头吸顶：滚动审批区时标题/主操作始终可达；白底+浅阴影与内容分层 */
.rtd-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #efeff5;
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(31, 34, 37, 0.06);
}
.rtd-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}
.rtd-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #1f2225;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rtd-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* ==== 概览指标条：自适应四列，窄屏折行 ==== */
.rtd-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 16px;
}
.rtd-stat {
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #efeff5;
  border-radius: 8px;
}
.rtd-stat-label {
  font-size: 12px;
  color: #787d85;
  margin-bottom: 6px;
}
.rtd-stat-value {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
  color: #1f2225;
  margin-bottom: 6px;
}
.rtd-stat-unit {
  font-size: 12px;
  font-weight: 400;
  color: #787d85;
  margin-left: 4px;
}
.rtd-stat-sub {
  font-size: 12px;
  color: #9ca3af;
}
.rtd-green {
  color: #18a058;
}
.rtd-amber {
  color: #f0a020;
}
.rtd-blue {
  color: #2080f0;
}

/* ==== 信息区：单列堆叠，任务信息卡全宽承载三列字段 ==== */
.rtd-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  align-items: start;
}
.rtd-card {
  border-radius: 8px;
}

/* 分区标题：左侧蓝色竖条，与截图视觉语言一致 */
.rtd-sec-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2225;
  margin-bottom: 12px;
}
.rtd-sec-title::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: #2080f0;
}
.rtd-sec-sub {
  font-size: 12px;
  font-weight: 400;
}

/* 任务信息：一行三列；每项标题左、值右（左右布局），窄屏折两列/单列 */
.rtd-info {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  row-gap: 12px;
  column-gap: 24px;
  font-size: 13px;
  color: #1f2225;
}
.rtd-info-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}
.rtd-info-label {
  color: #787d85;
  flex-shrink: 0;
}
.rtd-info-value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
}
@media (max-width: 1200px) {
  .rtd-info {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 760px) {
  .rtd-info {
    grid-template-columns: 1fr;
  }
}

/* 模板下载行：虚线框突出可下载对象 */
.rtd-template {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px dashed #c2c9d6;
  border-radius: 6px;
  margin-bottom: 12px;
}
.rtd-template-icon {
  font-size: 22px;
  color: #18a058;
  flex-shrink: 0;
}
.rtd-template-meta {
  flex: 1;
  min-width: 0;
}
.rtd-template-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2225;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rtd-template-sub {
  font-size: 12px;
  color: #9ca3af;
  margin-top: 2px;
}
.rtd-template-empty {
  margin-bottom: 12px;
}
.rtd-requirement-body {
  font-size: 13px;
  line-height: 1.7;
}

/* ==== 提交与审批区 ==== */
.rtd-table {
  margin-bottom: 4px;
}
.rtd-records-title {
  margin-top: 16px;
}
.rtd-empty {
  padding: 24px 0;
}

/* 弹窗内容滚动条：沿用页面灰蓝色系，避免浏览器默认样式 */
.rtd-scroll {
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 4px;
}
.rtd-scroll::-webkit-scrollbar {
  width: 6px;
}
.rtd-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.rtd-scroll::-webkit-scrollbar-thumb {
  background: #c2c9d6;
  border-radius: 3px;
}
.rtd-scroll::-webkit-scrollbar-thumb:hover {
  background: #98a1b3;
}

/* 成员汇报明细条目 */
.rtd-report-item {
  padding: 10px 0;
  border-bottom: 1px solid #efeff5;
}
.rtd-report-item:last-child {
  border-bottom: none;
}
.rtd-report-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.rtd-report-title {
  font-size: 13px;
  font-weight: 600;
  color: #1f2225;
}
.rtd-report-time {
  font-size: 12px;
  margin-left: auto;
}
.rtd-report-struct {
  margin-top: 6px;
  font-size: 12px;
  color: #787d85;
  line-height: 1.7;
}
.rtd-report-content {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.7;
  color: #1f2225;
}
.rtd-report-foot {
  margin-top: 8px;
  display: flex;
  justify-content: flex-end;
}

/* 审批弹窗 */
.rtd-review-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rtd-review-target {
  font-size: 13px;
  font-weight: 600;
  color: #1f2225;
}
.rtd-review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
