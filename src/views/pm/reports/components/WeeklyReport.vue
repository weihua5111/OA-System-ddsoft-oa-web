<script setup lang="ts">
// 20261127-chenweihua：周报——周一对齐选周 → 生成 → 简易 Markdown 渲染 + 复制 + 下载 .md（FR-13.4，不引 md 库）
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { ChevronBackOutline, ChevronForwardOutline, CopyOutline, DownloadOutline } from '@vicons/ionicons5';
import { pmReportApi } from '@/service/api/pm';
import type { WeeklyData } from './types';

const props = defineProps<{ projectId: string; projectName?: string }>();
const message = useMessage();

/** dayjs 默认周日起始，这里统一折回周一（后端强校验 weekStart 必须是周一） */
function mondayOf(d: dayjs.Dayjs): dayjs.Dayjs {
  return d.startOf('day').subtract((d.day() + 6) % 7, 'day');
}

const weekStart = ref(mondayOf(dayjs()));
const weekTs = computed(() => weekStart.value.valueOf());
const weekLabel = computed(
  () => `${weekStart.value.format('YYYY-MM-DD')} ~ ${weekStart.value.add(6, 'day').format('YYYY-MM-DD')}`
);

const loading = ref(false);
const loadError = ref(false);
const data = ref<WeeklyData | null>(null);

async function load() {
  if (!props.projectId) return;
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmReportApi.weekly(props.projectId, weekStart.value.format('YYYY-MM-DD'));
    data.value = res as unknown as WeeklyData | null;
    if (!res) loadError.value = true;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

function onPickWeek(ts: number | null) {
  if (ts === null || ts === undefined) return;
  weekStart.value = mondayOf(dayjs(ts));
  load();
}

function shiftWeek(delta: number) {
  weekStart.value = weekStart.value.add(delta * 7, 'day');
  load();
}

interface MdBlock {
  type: 'h1' | 'h2' | 'li' | 'p';
  text: string;
}

/** 后端周报只产出 #/##/-/正文 四种行，逐行映射即可，不引 markdown 库 */
const blocks = computed<MdBlock[]>(() => {
  const md = data.value?.markdown || '';
  const out: MdBlock[] = [];
  for (const line of md.split('\n')) {
    const t = line.trimEnd();
    if (t.trim()) {
      if (t.startsWith('## ')) out.push({ type: 'h2', text: t.slice(3) });
      else if (t.startsWith('# ')) out.push({ type: 'h1', text: t.slice(2) });
      else if (t.startsWith('- ')) out.push({ type: 'li', text: t.slice(2) });
      else out.push({ type: 'p', text: t });
    }
  }
  return out;
});

const stats = computed(() => {
  const s = data.value?.stats;
  if (!s) return [];
  return [
    { label: '完成', value: s.completed ?? 0 },
    { label: '进行中', value: s.inProgress ?? 0 },
    { label: '新增风险', value: s.newRisks ?? 0 },
    { label: '新增问题', value: s.newIssues ?? 0 },
    { label: '工时(h)', value: s.totalHours ?? 0 },
    { label: '下周到期', value: s.nextWeekDue ?? 0 }
  ];
});

async function copyMarkdown() {
  const md = data.value?.markdown || '';
  if (!md) return;
  try {
    await navigator.clipboard.writeText(md);
    message.success('周报 Markdown 已复制');
  } catch {
    message.error('复制失败，请手动选择文本复制');
  }
}

function downloadMarkdown() {
  const md = data.value?.markdown || '';
  if (!md) return;
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${props.projectName || '项目'}-周报-${weekStart.value.format('YYYY-MM-DD')}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <div class="weekly">
    <div class="toolbar">
      <NButton size="small" quaternary @click="shiftWeek(-1)">
        <template #icon>
          <NIcon><ChevronBackOutline /></NIcon>
        </template>
        上一周
      </NButton>
      <NDatePicker
        :value="weekTs"
        type="date"
        size="small"
        :clearable="false"
        class="week-picker"
        @update:value="onPickWeek"
      />
      <NButton size="small" quaternary @click="shiftWeek(1)">
        下一周
        <template #icon>
          <NIcon><ChevronForwardOutline /></NIcon>
        </template>
      </NButton>
      <span class="week-label">{{ weekLabel }}</span>
      <div class="toolbar-actions">
        <NButton size="small" :disabled="!data?.markdown" @click="copyMarkdown">
          <template #icon>
            <NIcon><CopyOutline /></NIcon>
          </template>
          复制
        </NButton>
        <NButton size="small" type="primary" :disabled="!data?.markdown" @click="downloadMarkdown">
          <template #icon>
            <NIcon><DownloadOutline /></NIcon>
          </template>
          下载 .md
        </NButton>
      </div>
    </div>

    <NSpin :show="loading">
      <NResult v-if="loadError" status="error" title="周报生成失败" description="无权限或后端服务异常">
        <template #footer>
          <NButton size="small" @click="load">重试</NButton>
        </template>
      </NResult>
      <section v-else-if="data?.markdown" class="pv-panel">
        <div v-if="stats.length" class="stat-row">
          <div v-for="s in stats" :key="s.label" class="stat-item">
            <span class="stat-label">{{ s.label }}</span>
            <span class="stat-value">{{ s.value }}</span>
          </div>
        </div>
        <article class="md-body">
          <template v-for="(b, i) in blocks" :key="i">
            <h2 v-if="b.type === 'h1'" class="md-h1">{{ b.text }}</h2>
            <h3 v-else-if="b.type === 'h2'" class="md-h2">{{ b.text }}</h3>
            <p v-else-if="b.type === 'li'" class="md-li">{{ b.text }}</p>
            <p v-else class="md-p">{{ b.text }}</p>
          </template>
        </article>
      </section>
      <NEmpty v-else-if="!loading" class="panel-empty" description="本周暂无周报内容" />
    </NSpin>
  </div>
</template>

<style scoped>
.weekly {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.week-picker {
  width: 140px;
}
.week-label {
  font-size: 12px;
  color: var(--text-3);
}
.toolbar-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: var(--app-radius);
  padding: 20px 24px;
}
.stat-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 12px;
  margin-bottom: 16px;
}
.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 12px;
  border-left: 1px solid var(--line-color);
}
.stat-item:first-child {
  border-left: none;
  padding-left: 0;
}
.stat-label {
  font-size: 11px;
  color: var(--text-3);
}
.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}
.md-h1 {
  margin: 0 0 16px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}
.md-h2 {
  margin: 22px 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}
.md-li {
  margin: 6px 0;
  padding-left: 16px;
  position: relative;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}
.md-li::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 10px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--text-3);
}
.md-p {
  margin: 8px 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}
.panel-empty {
  padding: 32px 0;
}
</style>
