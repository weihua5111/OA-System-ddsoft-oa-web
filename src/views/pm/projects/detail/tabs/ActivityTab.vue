<script setup lang="ts">
// 20261127-chenweihua：活动流——字段级 diff 时间线（before→after NTag 对），按对象类型筛选
import { computed, ref, watch } from 'vue';
import dayjs from 'dayjs';
import {
  pmActivityApi,
  pmChangeApi,
  pmDocApi,
  pmIssueApi,
  pmMilestoneApi,
  pmRiskApi,
  pmTaskApi
} from '@/service/api/pm';
import type { PmActivity } from '@/types/api/pm';

const props = defineProps<{ projectId: string }>();

const loading = ref(false);
const loadError = ref(false);
const rows = ref<PmActivity[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 20;
const targetType = ref<string | null>(null);

const TARGET_OPTIONS = [
  { label: '项目', value: 'project' },
  { label: '任务', value: 'task' },
  { label: '里程碑', value: 'milestone' },
  { label: '阶段', value: 'stage' },
  { label: '迭代', value: 'iteration' },
  { label: '成员', value: 'member' },
  { label: '干系人', value: 'stakeholder' },
  { label: '风险', value: 'risk' },
  { label: '问题', value: 'issue' },
  { label: '变更', value: 'change' },
  { label: '工时', value: 'worklog' },
  { label: '文档', value: 'doc' },
  { label: '基线', value: 'baseline' },
  { label: '预算', value: 'budget' }
];

const TARGET_LABEL: Record<string, string> = Object.fromEntries(TARGET_OPTIONS.map(o => [o.value, o.label]));

/** 活动只存 targetId，按类型批量补名称；已删除对象详情 404，降级显示 */
const targetNames = ref<Record<string, string>>({});

const RESOLVERS: Record<string, (id: string) => Promise<string>> = {
  task: async id => {
    const t = (await pmTaskApi.detail(id)) as { title?: string };
    return t?.title || '';
  },
  milestone: async id => (await pmMilestoneApi.detail(id)).name || '',
  risk: async id => (await pmRiskApi.detail(id)).riskCode || '',
  issue: async id => (await pmIssueApi.detail(id)).issueCode || '',
  change: async id => (await pmChangeApi.detail(id)).changeCode || '',
  doc: async id => ((await pmDocApi.detail(id)) as unknown as { name?: string }).name || ''
};

async function resolveTargets(list: PmActivity[]) {
  const pending = list.filter(a => RESOLVERS[a.targetType] && !targetNames.value[`${a.targetType}:${a.targetId}`]);
  await Promise.all(
    pending.map(async a => {
      const key = `${a.targetType}:${a.targetId}`;
      try {
        const name = await RESOLVERS[a.targetType](String(a.targetId));
        targetNames.value[key] = name || '（无标题）';
      } catch {
        targetNames.value[key] = '（已删除）';
      }
    })
  );
}

function targetText(a: PmActivity): string {
  const name = targetNames.value[`${a.targetType}:${a.targetId}`];
  const type = TARGET_LABEL[a.targetType] || a.targetType;
  if (name) return `${type}「${name}」`;
  // 未支持解析的类型：截断 ID 避免整串雪花码撑破布局，完整值放 title
  const id = String(a.targetId);
  return `${type} #${id.length > 8 ? `…${id.slice(-6)}` : id}`;
}

function targetFull(a: PmActivity): string {
  return `${TARGET_LABEL[a.targetType] || a.targetType} #${a.targetId}`;
}

async function load() {
  const pid = props.projectId;
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmActivityApi.page({
      projectId: pid,
      targetType: targetType.value || undefined,
      pageNum: pageNum.value,
      pageSize
    });
    if (pid !== props.projectId) return;
    if (res) {
      rows.value = res.rows || [];
      total.value = Number(res.total || 0);
      resolveTargets(rows.value).catch(() => {});
    } else {
      loadError.value = true;
    }
  } catch {
    if (pid === props.projectId) loadError.value = true;
  } finally {
    if (pid === props.projectId) loading.value = false;
  }
}

watch(
  () => props.projectId,
  () => {
    pageNum.value = 1;
    load();
  },
  { immediate: true }
);

function onFilter() {
  pageNum.value = 1;
  load();
}

function onPage(p: number) {
  pageNum.value = p;
  load();
}

const ACTION_LABEL: Record<string, string> = {
  create: '创建',
  update: '更新',
  delete: '删除',
  transition: '状态流转',
  comment: '评论',
  advance: '阶段推进',
  member_remove: '移除成员',
  'gate:go': '关口 Go',
  'gate:kill': '关口 Kill',
  'gate:hold': '关口 Hold',
  'gate:recycle': '关口 Recycle'
};

function actionLabel(a: string): string {
  return ACTION_LABEL[a] || a;
}

const FIELD_LABEL: Record<string, string> = {
  title: '标题',
  name: '名称',
  status: '状态',
  priority: '优先级',
  assigneeId: '负责人',
  assigneeName: '负责人',
  plannedStart: '计划开始',
  plannedEnd: '计划结束',
  actualStart: '实际开始',
  actualEnd: '实际结束',
  progress: '进度',
  description: '描述',
  estimatedHours: '预估工时',
  remainingHours: '剩余工时',
  iterationId: '迭代',
  gateResult: '关口结论',
  note: '备注',
  roleCode: '角色',
  allocation: '投入比例',
  health: '健康度'
};

interface FieldDiff {
  field: string;
  before: unknown;
  after: unknown;
}

/** fieldDiffs 是 JSON 数组文本：[{field,before,after}]，解析失败原样展示不炸页 */
function parseDiffs(a: PmActivity): FieldDiff[] {
  if (!a.fieldDiffs) return [];
  try {
    const arr: unknown = JSON.parse(a.fieldDiffs);
    if (!Array.isArray(arr)) return [];
    return arr.map((it: unknown) => {
      const o = (it || {}) as Record<string, unknown>;
      return { field: String(o.field ?? ''), before: o.before, after: o.after };
    });
  } catch {
    return [];
  }
}

/** 枚举码转中文；status 按对象类型优先，避免 risk.open 与 issue.open 语义不同 */
const STATUS_BY_TYPE: Record<string, Record<string, string>> = {
  risk: { open: '开放中', occurred: '已发生', closed: '已关闭' },
  issue: { open: '待处理', doing: '处理中', resolved: '已解决', closed: '已关闭' },
  change: { created: '已创建', pending: '待决议', approved: '已通过', rejected: '已驳回' }
};
const STATUS_LABEL: Record<string, string> = {
  todo: '待处理',
  doing: '进行中',
  reviewing: '评审中',
  testing: '测试中',
  done: '已完成',
  closed: '已关闭',
  open: '待处理',
  occurred: '已发生',
  created: '已创建',
  pending: '待决议',
  approved: '已通过',
  rejected: '已驳回',
  planning: '规划中',
  active: '进行中',
  on_hold: '挂起',
  completed: '已完成',
  archived: '已归档',
  draft: '草稿'
};
const VALUE_LABEL: Record<string, Record<string, string>> = {
  level: { red: '红', yellow: '黄', green: '绿' },
  health: { green: '正常', yellow: '预警', red: '风险' },
  priority: { P0: 'P0 紧急', P1: 'P1 高', P2: 'P2 中', P3: 'P3 低' }
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

function diffText(v: unknown, field = '', ttype = ''): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? '是' : '否';
  if (typeof v === 'object') return JSON.stringify(v);
  const s = String(v);
  if (ISO_DATE.test(s)) return s.slice(0, 10);
  if (field === 'status') return STATUS_BY_TYPE[ttype]?.[s] || STATUS_LABEL[s] || s;
  return VALUE_LABEL[field]?.[s] || s;
}

function fieldLabel(f: string): string {
  return FIELD_LABEL[f] || f;
}

function fmtTime(t?: string): string {
  return t ? dayjs(t).format('YYYY-MM-DD HH:mm:ss') : '';
}

function timelineType(a: PmActivity): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (a.action === 'delete' || a.action === 'gate:kill') return 'error';
  if (a.action === 'create') return 'success';
  if (a.action === 'transition' || a.action === 'gate:go') return 'info';
  return 'default';
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
</script>

<template>
  <div class="pv-panel activity-panel">
    <div class="filter-bar">
      <NSelect
        v-model:value="targetType"
        :options="TARGET_OPTIONS"
        clearable
        placeholder="按对象类型筛选"
        class="filter-select"
        @update:value="onFilter"
      />
      <NButton size="small" @click="load">刷新</NButton>
    </div>

    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="活动加载失败">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <template v-else>
      <NEmpty v-if="!rows.length" description="暂无活动记录" class="block-empty" />
      <NTimeline v-else>
        <NTimelineItem v-for="a in rows" :key="a.id" :type="timelineType(a)">
          <template #header>
            <span class="act-head">
              <b class="act-user">{{ a.operatorName || '系统' }}</b>
              <NTag size="small" :bordered="false">{{ actionLabel(a.action) }}</NTag>
              <span class="act-target" :title="targetFull(a)">{{ targetText(a) }}</span>
            </span>
          </template>
          <template #footer>
            <span class="act-time">{{ fmtTime(a.createTime) }}</span>
          </template>
          <div v-if="parseDiffs(a).length" class="diff-list">
            <div v-for="(d, i) in parseDiffs(a)" :key="i" class="diff-row">
              <span class="diff-field">{{ fieldLabel(d.field) }}</span>
              <NTag size="small" :bordered="false" class="diff-before">
                {{ diffText(d.before, d.field, a.targetType) }}
              </NTag>
              <span class="diff-arrow">→</span>
              <NTag size="small" type="info" :bordered="false" class="diff-after">
                {{ diffText(d.after, d.field, a.targetType) }}
              </NTag>
            </div>
          </div>
        </NTimelineItem>
      </NTimeline>
      <div v-if="total > pageSize" class="pager">
        <NPagination
          :page="pageNum"
          :page-count="pageCount"
          :item-count="total"
          :page-size="pageSize"
          @update:page="onPage"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.activity-panel {
  padding: 14px 16px;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.filter-select {
  width: 220px;
}
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}
.block-empty {
  padding: 32px 0;
}
.act-head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.act-user {
  color: var(--text-1);
  font-weight: 500;
}
.act-target {
  font-size: 12px;
  color: var(--text-3);
}
.act-time {
  font-size: 12px;
  color: var(--text-3);
}
.diff-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 6px 0;
}
.diff-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
}
.diff-field {
  color: var(--text-2);
  min-width: 64px;
}
.diff-before {
  max-width: 260px;
}
.diff-after {
  max-width: 260px;
}
.diff-arrow {
  color: var(--text-3);
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
