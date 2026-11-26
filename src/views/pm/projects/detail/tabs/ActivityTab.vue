<script setup lang="ts">
// 20261127-chenweihua：活动流——字段级 diff 时间线（before→after NTag 对），按对象类型筛选
import { computed, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { pmActivityApi } from '@/service/api/pm';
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

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmActivityApi.page({
      projectId: props.projectId,
      targetType: targetType.value || undefined,
      pageNum: pageNum.value,
      pageSize
    });
    if (res) {
      rows.value = res.rows || [];
      total.value = Number(res.total || 0);
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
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

function diffText(v: unknown): string {
  if (v === null || v === undefined || v === '') return '空';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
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
              <span class="act-target">{{ TARGET_LABEL[a.targetType] || a.targetType }} #{{ a.targetId }}</span>
            </span>
          </template>
          <template #footer>
            <span class="act-time">{{ fmtTime(a.createTime) }}</span>
          </template>
          <div v-if="parseDiffs(a).length" class="diff-list">
            <div v-for="(d, i) in parseDiffs(a)" :key="i" class="diff-row">
              <span class="diff-field">{{ fieldLabel(d.field) }}</span>
              <NTag size="small" :bordered="false" class="diff-before">{{ diffText(d.before) }}</NTag>
              <span class="diff-arrow">→</span>
              <NTag size="small" type="info" :bordered="false" class="diff-after">{{ diffText(d.after) }}</NTag>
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
