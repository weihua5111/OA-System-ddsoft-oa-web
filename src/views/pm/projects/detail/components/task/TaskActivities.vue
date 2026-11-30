<script setup lang="ts">
// 20261127-chenweihua：活动 tab——fieldDiffs 为 JSON 字符串，契约未定型：
// 兼容 [{field,old,new}] 与 {field:{old,new}} 两种形态，解析失败原样展示不吞信息。
import { ref, watch } from 'vue';
import { pmTaskApi } from '@/service/api/pm';
import type { PmActivity, PmTask } from '@/types/api/pm';
import { errMsg } from './taskShared';

const props = defineProps<{ task: PmTask }>();

const rows = ref<PmActivity[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref('');

interface DiffLine {
  field: string;
  oldText: string;
  newText: string;
}

function text(v: unknown): string {
  if (v === null || v === undefined || v === '') return '空';
  return String(v);
}

const ACTION_LABELS: Record<string, string> = {
  create: '创建',
  update: '更新',
  transition: '状态流转',
  delete: '删除',
  restore: '恢复',
  approve: '审批通过',
  reject: '审批驳回'
};

const FIELD_LABELS: Record<string, string> = {
  status: '状态',
  statusCategory: '状态分类',
  progress: '进度',
  assignee: '负责人',
  assigneeName: '负责人',
  plannedStart: '计划开始',
  plannedEnd: '计划结束',
  actualStart: '实际开始',
  actualEnd: '实际结束',
  priority: '优先级',
  title: '标题',
  estimatedHours: '预估工时',
  remainingHours: '剩余工时'
};

const STATUS_LABELS: Record<string, string> = {
  todo: '待处理',
  doing: '进行中',
  review: '评审中',
  done: '已完成',
  closed: '已关闭',
  draft: '草稿',
  submitted: '已提交',
  approved: '已通过',
  rejected: '已驳回'
};

function actionText(action?: string): string {
  return action ? ACTION_LABELS[action] || action : '操作';
}

function fieldText(field: string): string {
  return FIELD_LABELS[field] || field || '字段';
}

function valueText(field: string, value: unknown): string {
  const raw = text(value);
  if (field === 'status' || field === 'statusCategory') return STATUS_LABELS[raw] || raw;
  if (field === 'progress' && raw !== '空') return `${raw}%`;
  return raw;
}

function parseDiffs(raw?: string | null): DiffLine[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const lines: DiffLine[] = [];
    if (Array.isArray(parsed)) {
      parsed.forEach(item => {
        const d = item as Record<string, unknown>;
        const field = String(d.field ?? d.name ?? '');
        lines.push({
          field: fieldText(field),
          oldText: valueText(field, d.old ?? d.oldVal ?? d.before),
          newText: valueText(field, d.new ?? d.newVal ?? d.after)
        });
      });
      return lines;
    }
    if (parsed && typeof parsed === 'object') {
      Object.entries(parsed as Record<string, unknown>).forEach(([field, v]) => {
        const d = (v ?? {}) as Record<string, unknown>;
        if (typeof v === 'object' && v !== null) {
          lines.push({
            field: fieldText(field),
            oldText: valueText(field, d.old ?? d.oldVal ?? d.before),
            newText: valueText(field, d.new ?? d.newVal ?? d.after)
          });
        } else {
          lines.push({ field: fieldText(field), oldText: '—', newText: valueText(field, v) });
        }
      });
      return lines;
    }
    return null;
  } catch {
    return null;
  }
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const res = await pmTaskApi.activities(props.task.id, { pageNum: page.value, pageSize: 20 });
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
</script>

<template>
  <div class="pm-acts">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-acts__error">{{ error }}</NAlert>
    <NSpin :show="loading">
      <NEmpty v-if="!rows.length && !loading" size="small" description="暂无活动记录" />
      <NTimeline v-else class="pm-acts__timeline">
        <NTimelineItem v-for="act in rows" :key="act.id" :time="act.createTime">
          <template #header>
            <span class="pm-acts__head">{{ act.operatorName || '系统' }} · {{ actionText(act.action) }}</span>
          </template>
          <template v-if="act.fieldDiffs">
            <div v-for="(d, i) in parseDiffs(act.fieldDiffs) || []" :key="i" class="pm-acts__diff">
              <span class="pm-acts__field">{{ d.field }}</span>
              <span class="pm-acts__old">{{ d.oldText }}</span>
              <span class="pm-acts__arrow">→</span>
              <span class="pm-acts__new">{{ d.newText }}</span>
            </div>
            <code v-if="!parseDiffs(act.fieldDiffs)" class="pm-acts__raw">{{ act.fieldDiffs }}</code>
          </template>
        </NTimelineItem>
      </NTimeline>
    </NSpin>
    <div v-if="total > 20" class="pm-acts__pager">
      <NPagination
        :page="page"
        :page-size="20"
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
.pm-acts__error {
  margin-bottom: 8px;
}
.pm-acts__timeline {
  max-height: 360px;
  overflow: auto;
  padding: 4px;
}
.pm-acts__head {
  font-size: 13px;
  color: var(--text-1);
}
.pm-acts__diff {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  margin-top: 2px;
}
.pm-acts__field {
  color: var(--text-3);
}
.pm-acts__old {
  color: var(--text-3);
  text-decoration: line-through;
}
.pm-acts__arrow {
  color: var(--text-4);
}
.pm-acts__new {
  color: var(--text-1);
}
.pm-acts__raw {
  display: block;
  margin-top: 4px;
  padding: 4px 6px;
  font-size: 12px;
  color: var(--text-2);
  background: var(--fill-2);
  border-radius: 4px;
  word-break: break-all;
}
.pm-acts__pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
