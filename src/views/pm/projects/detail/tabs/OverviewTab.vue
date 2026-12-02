<script setup lang="ts">
// 20261127-chenweihua：概览——KPI×4 + 里程碑时间线（滑期标红）+ 状态环图 + 成员负载 Top5 + 最近活动
// 20261202-chenweihua：补齐立项档案展示（项目信息/目标范围/附件），与立项向导五分节对称：
// 项目信息与计划预算取 inject('pmProject')（详情外壳已加载完整实体，设置页保存后自动同步）；
// description 中向导并入的【高层级风险】段落拆出独立展示；附件走 targetType='project' 全量能力（列表/上传/删除/下载）。
import { type Ref, computed, inject, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import dayjs from 'dayjs';
import { downloadPmAttachment, pmAttachmentApi, pmProjectApi, pmTaskApi } from '@/service/api/pm';
import { uploadToHref } from '@/service/api/unified-upload';
import type { PmActivity, PmAttachment, PmMilestone, PmProject, PmTask } from '@/types/api/pm';
import { VISIBILITY_OPTIONS, fmtMoney, fmtRange } from '../../components/project-meta';
import StatusDonut from '../components/StatusDonut.vue';

const props = defineProps<{ projectId: string }>();
const router = useRouter();
const message = useMessage();

/** overview 端点返回松散 Map，这里按后端契约收窄（PmProjectApplicationService.overview） */
interface OverviewData {
  project?: PmProject;
  taskTotal?: number;
  categoryCounts?: Record<string, number>;
  overdueTasks?: number;
  openRisks?: number;
  milestones?: PmMilestone[];
  memberCount?: number;
  activities?: PmActivity[];
}

const loading = ref(false);
const loadError = ref(false);
const data = ref<OverviewData | null>(null);
const tasks = ref<PmTask[] | null>(null);
const taskLoadError = ref(false);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const d = (await pmProjectApi.overview(props.projectId)) as OverviewData | null;
    if (d) {
      data.value = d;
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
  loadTasks();
}

async function loadTasks() {
  taskLoadError.value = false;
  const t = await pmTaskApi.tree(props.projectId);
  if (t) {
    tasks.value = t;
  } else {
    taskLoadError.value = true;
  }
}

watch(
  () => props.projectId,
  () => {
    load();
    loadAttachments();
  },
  { immediate: true }
);

const progress = computed(() => Number(data.value?.project?.progress || 0));

const milestones = computed(() =>
  [...(data.value?.milestones || [])].sort((a, b) =>
    String(a.plannedDate || '').localeCompare(String(b.plannedDate || ''))
  )
);

function isSlipped(m: PmMilestone): boolean {
  return !m.actualDate && Boolean(m.plannedDate) && dayjs(m.plannedDate).isBefore(dayjs(), 'day');
}

function milestoneType(m: PmMilestone): 'success' | 'error' | 'info' {
  if (m.actualDate) return 'success';
  return isSlipped(m) ? 'error' : 'info';
}

/** 成员负载：overview 契约无 memberLoad 字段（缺口已报告），用任务树同源投影——未完成数+剩余工时 */
interface MemberLoad {
  userId: string;
  name: string;
  openCount: number;
  remainingHours: number;
}

const memberLoad = computed<MemberLoad[]>(() => {
  const map = new Map<string, MemberLoad>();
  const walk = (list: PmTask[]) => {
    for (const t of list) {
      const cat = t.statusCategory || 'todo';
      if (t.assigneeId && cat !== 'done' && cat !== 'closed') {
        const key = String(t.assigneeId);
        const cur = map.get(key) || { userId: key, name: t.assigneeName || key, openCount: 0, remainingHours: 0 };
        cur.openCount += 1;
        cur.remainingHours += Number(t.remainingHours || 0);
        map.set(key, cur);
      }
      if (t.children?.length) walk(t.children);
    }
  };
  walk(tasks.value || []);
  return [...map.values()].sort((a, b) => b.openCount - a.openCount).slice(0, 5);
});

const maxLoad = computed(() => Math.max(1, ...memberLoad.value.map(m => m.openCount)));

const activities = computed(() => (data.value?.activities || []).slice(0, 10));

const ACTION_LABEL: Record<string, string> = {
  create: '创建了',
  update: '更新了',
  delete: '删除了',
  transition: '流转了',
  comment: '评论了',
  'gate:go': '关口通过',
  'gate:kill': '关口终止',
  'gate:hold': '关口搁置',
  'gate:recycle': '关口回收',
  member_remove: '移除了成员',
  advance: '推进了阶段'
};

const TARGET_LABEL: Record<string, string> = {
  project: '项目',
  task: '任务',
  milestone: '里程碑',
  stage: '阶段',
  iteration: '迭代',
  member: '成员',
  risk: '风险',
  issue: '问题',
  change: '变更',
  worklog: '工时',
  doc: '文档'
};

function actionText(a: PmActivity): string {
  return ACTION_LABEL[a.action] || a.action;
}

function fmtTime(t?: string): string {
  return t ? dayjs(t).format('MM-DD HH:mm') : '';
}

function goActivity() {
  router.replace({ query: { tab: 'activity' } });
}

/* ===== 立项档案展示（20261202-chenweihua）：数据源为详情外壳加载的完整项目实体 ===== */

// 详情外壳 provide 的项目实体；设置页保存后经 pmReloadProject 刷新，此处自动联动
const project = inject<Ref<PmProject | null>>('pmProject', ref(null));

const visibilityLabel = computed(
  () => VISIBILITY_OPTIONS.find(o => o.value === project.value?.visibility)?.label || project.value?.visibility || '—'
);

// 向导建项时把高层级风险以「【高层级风险】xxx」段落并入 description，展示端对称拆出
const RISK_TAG = '【高层级风险】';
const descParts = computed(() => {
  const d = project.value?.description || '';
  const idx = d.lastIndexOf(RISK_TAG);
  if (idx === -1) return { content: d, risk: '' };
  return { content: d.slice(0, idx).trim(), risk: d.slice(idx + RISK_TAG.length).trim() };
});

/** 目标范围四段是否全部为空：全空时整块显示占位，避免一排「暂无」噪音 */
const hasGoalContent = computed(() =>
  Boolean(descParts.value.content || project.value?.objectives || project.value?.scope || project.value?.businessCase)
);

/* ===== 附件（targetType='project'）：列表/上传/删除/下载，与任务附件同流 ===== */

const attachments = ref<PmAttachment[]>([]);
const attLoading = ref(false);
const attUploading = ref(false);
const MAX_ATTACH = 50 * 1024 * 1024; // 后端 PmAttachment 50MB 上限，前端先拦避免无谓上传

function formatSize(bytes?: number): string {
  const n = Number(bytes ?? 0);
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

async function loadAttachments() {
  attLoading.value = true;
  try {
    attachments.value = (await pmAttachmentApi.list('project', props.projectId)) || [];
  } finally {
    attLoading.value = false;
  }
}

async function uploadAttachment({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  if (raw.size > MAX_ATTACH) {
    message.error(`「${raw.name}」超过 50MB，无法上传`);
    onError();
    return;
  }
  attUploading.value = true;
  try {
    // 统一入口落盘拿 fileHref（uploadToHref 内部 uploadFile 已带可执行文件拦截），再登记 pm_attachment
    const info = await uploadToHref(raw, 'oaproject');
    const ok = await pmAttachmentApi.create({
      projectId: props.projectId,
      targetType: 'project',
      targetId: props.projectId,
      fileHref: info.fileHref,
      fileName: info.fileName || raw.name,
      fileSize: info.fileSize || raw.size
    });
    if (ok !== null) {
      message.success('附件已上传');
      onFinish();
      loadAttachments();
    } else {
      onError();
    }
  } catch {
    onError();
  } finally {
    attUploading.value = false;
  }
}

async function downloadAttachment(a: PmAttachment) {
  try {
    await downloadPmAttachment(a.id, a.fileName);
  } catch {
    // 下载失败全局拦截器已提示，这里仅兜底避免未处理 rejection
  }
}

async function removeAttachment(a: PmAttachment) {
  // flat request 失败返回 null（全局已提示）；成功返回非 null 即刷新列表
  const ok = await pmAttachmentApi.remove(a.id);
  if (ok !== null) {
    message.success('附件已删除');
    loadAttachments();
  }
}
</script>

<template>
  <NSpin v-if="loading" class="tab-spin" />
  <NResult v-else-if="loadError" status="error" title="概览加载失败" description="后端服务异常或无权限">
    <template #footer>
      <NButton @click="load">重试</NButton>
    </template>
  </NResult>
  <div v-else-if="data" class="overview">
    <div class="kpi-row">
      <div class="pv-panel kpi-card">
        <span class="kpi-label">整体进度</span>
        <span class="kpi-value">{{ progress }}%</span>
        <NProgress type="line" :percentage="progress" :show-indicator="false" :height="6" />
      </div>
      <div class="pv-panel kpi-card">
        <span class="kpi-label">任务总数</span>
        <span class="kpi-value">{{ Number(data.taskTotal || 0) }}</span>
        <span class="kpi-sub">成员 {{ Number(data.memberCount || 0) }} 人</span>
      </div>
      <div class="pv-panel kpi-card">
        <span class="kpi-label">逾期任务</span>
        <span class="kpi-value" :class="{ 'kpi-danger': Number(data.overdueTasks || 0) > 0 }">
          {{ Number(data.overdueTasks || 0) }}
        </span>
        <span class="kpi-sub">计划完成日已过且未完结</span>
      </div>
      <div class="pv-panel kpi-card">
        <span class="kpi-label">开放风险</span>
        <span class="kpi-value" :class="{ 'kpi-warn': Number(data.openRisks || 0) > 0 }">
          {{ Number(data.openRisks || 0) }}
        </span>
        <span class="kpi-sub">状态为 open 的风险</span>
      </div>
    </div>

    <div class="overview-grid">
      <div class="overview-main">
        <!-- 项目信息：基本信息+计划预算合并为描述网格（立项向导 ①③ 节的展示侧） -->
        <div v-if="project" class="pv-panel block">
          <h3 class="block-title">项目信息</h3>
          <NDescriptions label-placement="left" :column="3" size="small">
            <NDescriptionsItem label="项目类型">{{ project.typeCode || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="优先级">{{ project.priority || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="可见性">{{ visibilityLabel }}</NDescriptionsItem>
            <NDescriptionsItem label="发起人">{{ project.sponsorName || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="负责人">{{ project.managerName || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="概算预算">{{ fmtMoney(project.budgetTotal) }}</NDescriptionsItem>
            <NDescriptionsItem label="计划周期" :span="2">
              {{ fmtRange(project.plannedStart, project.plannedEnd) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="整体进度">{{ progress }}%</NDescriptionsItem>
          </NDescriptions>
        </div>
        <!-- 目标范围：立项向导 ② 节四段 + ④ 节高层级风险（从 description 拆出） -->
        <div class="pv-panel block">
          <h3 class="block-title">目标范围</h3>
          <NEmpty v-if="!hasGoalContent" description="立项时未填写目标范围内容" />
          <div v-else class="goal-list">
            <div v-if="descParts.content" class="goal-item">
              <div class="goal-label">项目内容</div>
              <div class="goal-text">{{ descParts.content }}</div>
            </div>
            <div v-if="project?.objectives" class="goal-item">
              <div class="goal-label">目标与成功标准</div>
              <div class="goal-text">{{ project.objectives }}</div>
            </div>
            <div v-if="project?.scope" class="goal-item">
              <div class="goal-label">范围概述</div>
              <div class="goal-text">{{ project.scope }}</div>
            </div>
            <div v-if="project?.businessCase" class="goal-item">
              <div class="goal-label">业务论证</div>
              <div class="goal-text">{{ project.businessCase }}</div>
            </div>
            <div v-if="descParts.risk" class="goal-item">
              <div class="goal-label goal-label--risk">高层级风险</div>
              <div class="goal-text">{{ descParts.risk }}</div>
            </div>
          </div>
        </div>
        <div class="pv-panel block">
          <h3 class="block-title">任务状态分布</h3>
          <StatusDonut :counts="data.categoryCounts || {}" />
        </div>
        <div class="pv-panel block">
          <h3 class="block-title">里程碑时间线</h3>
          <NEmpty v-if="!milestones.length" description="暂无里程碑，可在「里程碑」tab 添加" />
          <NTimeline v-else>
            <NTimelineItem v-for="m in milestones" :key="m.id" :type="milestoneType(m)">
              <template #header>
                <span class="ms-name">{{ m.name }}</span>
                <NTag v-if="isSlipped(m)" size="small" type="error" :bordered="false">滑期</NTag>
                <NTag v-else-if="m.actualDate" size="small" type="success" :bordered="false">已达成</NTag>
              </template>
              <div class="ms-meta">
                <span>计划 {{ m.plannedDate || '—' }}</span>
                <span v-if="m.actualDate">实际 {{ m.actualDate }}</span>
                <span v-if="m.ownerName">负责人 {{ m.ownerName }}</span>
              </div>
              <div v-if="m.deliverable" class="ms-deliverable">交付物：{{ m.deliverable }}</div>
            </NTimelineItem>
          </NTimeline>
        </div>
      </div>

      <div class="overview-side">
        <div class="pv-panel block">
          <h3 class="block-title">成员负载 Top5</h3>
          <NAlert v-if="taskLoadError" type="error" title="任务数据加载失败">
            <NButton size="tiny" @click="loadTasks">重试</NButton>
          </NAlert>
          <NEmpty v-else-if="!memberLoad.length" description="暂无未完成任务分配" />
          <div v-else class="load-list">
            <div v-for="m in memberLoad" :key="m.userId" class="load-row">
              <div class="load-head">
                <span class="load-name">{{ m.name }}</span>
                <span class="load-num">{{ m.openCount }} 项 · {{ m.remainingHours }}h 剩余</span>
              </div>
              <div class="load-bar">
                <div class="load-bar-inner" :style="{ width: `${(m.openCount / maxLoad) * 100}%` }" />
              </div>
            </div>
          </div>
        </div>
        <div class="pv-panel block">
          <div class="block-head">
            <h3 class="block-title">最近活动</h3>
            <NButton size="tiny" quaternary type="primary" @click="goActivity">查看全部</NButton>
          </div>
          <NEmpty v-if="!activities.length" description="暂无活动" />
          <div v-else class="act-list">
            <div v-for="a in activities" :key="a.id" class="act-row">
              <span class="act-text">
                <b>{{ a.operatorName || '系统' }}</b>
                {{ actionText(a) }}{{ TARGET_LABEL[a.targetType] || a.targetType }}
              </span>
              <span class="act-time">{{ fmtTime(a.createTime) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 附件：立项向导 ⑤ 节登记的 targetType='project' 附件，全量能力（上传/下载/删除） -->
    <div class="pv-panel block">
      <div class="block-head">
        <h3 class="block-title">附件</h3>
        <NUpload multiple :show-file-list="false" :custom-request="uploadAttachment">
          <NButton size="tiny" type="primary" ghost :loading="attUploading">上传附件</NButton>
        </NUpload>
      </div>
      <NSpin :show="attLoading">
        <NEmpty v-if="!attachments.length && !attLoading" description="暂无附件" />
        <div v-else class="att-list">
          <div v-for="a in attachments" :key="a.id" class="att-row">
            <span class="att-name">{{ a.fileName || '未命名文件' }}</span>
            <span class="att-meta">
              {{ formatSize(a.fileSize) }} · {{ a.uploaderName || '—' }} · {{ a.createTime }}
            </span>
            <NButton v-if="a.fileHref" size="tiny" quaternary type="primary" @click="downloadAttachment(a)">
              下载
            </NButton>
            <NButton size="tiny" quaternary type="error" @click="removeAttachment(a)">删除</NButton>
          </div>
        </div>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
.overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
}
.kpi-label {
  font-size: 12px;
  color: var(--text-2);
}
.kpi-value {
  font-size: 26px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}
.kpi-danger {
  color: rgb(var(--error-color));
}
.kpi-warn {
  color: rgb(var(--warning-color));
}
.kpi-sub {
  font-size: 12px;
  color: var(--text-3);
}
.overview-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 12px;
  align-items: start;
}
@media (max-width: 960px) {
  .overview-grid {
    grid-template-columns: 1fr;
  }
}
.overview-main,
.overview-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.block {
  padding: 14px 16px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.block-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.block-head .block-title {
  margin-bottom: 0;
}
.block-head + .act-list,
.block-head + .n-empty {
  margin-top: 12px;
}
.ms-name {
  font-weight: 500;
  color: var(--text-1);
  margin-right: 6px;
}
.ms-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: var(--text-2);
}
.ms-deliverable {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}
.load-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.load-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.load-name {
  font-size: 13px;
  color: var(--text-1);
}
.load-num {
  font-size: 12px;
  color: var(--text-3);
}
.load-bar {
  height: 6px;
  border-radius: 3px;
  background: var(--fill-2);
  overflow: hidden;
}
.load-bar-inner {
  height: 100%;
  border-radius: 3px;
  background: rgb(var(--primary-color));
  transition: width 0.15s;
}
.act-list {
  display: flex;
  flex-direction: column;
}
.act-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid var(--line-color);
  font-size: 12px;
}
.act-row:last-child {
  border-bottom: none;
}
.act-text {
  color: var(--text-2);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.act-text b {
  color: var(--text-1);
  font-weight: 500;
}
.act-time {
  flex: 0 0 auto;
  color: var(--text-3);
}
/* 目标范围：标签+正文两行式段落 */
.goal-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.goal-item {
  min-width: 0;
}
.goal-label {
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--text-3);
}
.goal-label--risk {
  color: rgb(var(--warning-color));
}
.goal-text {
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-1);
  white-space: pre-wrap;
  word-break: break-word;
}
/* 附件：行式列表，与任务附件同款视觉 */
.att-list {
  display: flex;
  flex-direction: column;
}
.att-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 4px;
  border-bottom: 1px solid var(--line-color);
}
.att-row:hover {
  background: var(--hover-bg-color);
}
.att-row:last-child {
  border-bottom: none;
}
.att-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-1);
}
.att-meta {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
</style>
