<script setup lang="ts">
// 20261127-chenweihua：组合详情面板——KPI（加权进度/预算/项目数/RAG 分布）+ 子项目表
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { AddOutline, CreateOutline, TrashOutline } from '@vicons/ionicons5';
import type { PmProgram } from '@/types/api/pm';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import { fmtMoney, statusMeta } from '../../projects/components/project-meta';
import type { ProgramOverview } from './program-meta';
import { programStatusMeta } from './program-meta';

const props = defineProps<{
  program: PmProgram;
  overview: ProgramOverview | null;
  loading: boolean;
  error: boolean;
}>();
const emit = defineEmits<{
  (e: 'edit'): void;
  (e: 'addChild'): void;
  (e: 'remove'): void;
  (e: 'retry'): void;
  (e: 'health', id: string): void;
}>();

const router = useRouter();

const progress = computed(() => Number(props.overview?.progress ?? 0));
const rag = computed(() => props.overview?.ragDistribution ?? {});
const items = computed(() => props.overview?.projects ?? []);

const RAG_ITEMS = [
  { key: 'green', label: '健康', color: 'rgb(var(--success-color))' },
  { key: 'yellow', label: '预警', color: 'rgb(var(--warning-color))' },
  { key: 'red', label: '风险', color: 'rgb(var(--error-color))' }
];

function openProject(id: string) {
  router.push(`/pm/projects/detail/${id}`);
}
</script>

<template>
  <div class="pv-panel overview-panel">
    <div class="panel-head">
      <div class="head-main">
        <h2 class="panel-title">{{ program.name }}</h2>
        <NTag size="small" :type="programStatusMeta(program.status).type" :bordered="false">
          {{ programStatusMeta(program.status).label }}
        </NTag>
        <span class="panel-code">{{ program.programCode }}</span>
      </div>
      <div class="head-ops">
        <NButton size="small" @click="emit('addChild')">
          <template #icon>
            <NIcon><AddOutline /></NIcon>
          </template>
          子组合
        </NButton>
        <NButton size="small" @click="emit('edit')">
          <template #icon>
            <NIcon><CreateOutline /></NIcon>
          </template>
          编辑
        </NButton>
        <NPopconfirm @positive-click="emit('remove')">
          <template #trigger>
            <NButton size="small" quaternary type="error">
              <template #icon>
                <NIcon><TrashOutline /></NIcon>
              </template>
              删除
            </NButton>
          </template>
          组合下仍有项目时删除将被拒绝；确认删除该组合？
        </NPopconfirm>
      </div>
    </div>
    <p v-if="program.description" class="panel-desc">{{ program.description }}</p>
    <div class="panel-meta">负责人：{{ program.ownerName || '—' }}</div>

    <NSpin :show="loading">
      <div class="overview-body">
        <NResult v-if="error" status="error" title="组合概览加载失败" size="small">
          <template #footer>
            <NButton size="small" @click="emit('retry')">重试</NButton>
          </template>
        </NResult>
        <template v-else-if="overview">
          <div class="kpis">
            <div class="kpi">
              <div class="kpi-label">加权进度</div>
              <div class="kpi-value">{{ progress }}%</div>
              <NProgress type="line" :percentage="progress" :height="6" :show-indicator="false" />
              <div class="kpi-sub">权重=项目预算，无预算按工期天数</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">总预算</div>
              <div class="kpi-value">{{ fmtMoney(overview.budgetTotal) }}</div>
              <div class="kpi-sub">子项目概算合计</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">项目数</div>
              <div class="kpi-value">{{ Number(overview.projectCount ?? 0) }}</div>
              <div class="kpi-sub">含子组合下项目</div>
            </div>
            <div class="kpi">
              <div class="kpi-label">RAG 分布</div>
              <div class="rag-line">
                <span v-for="r in RAG_ITEMS" :key="r.key" class="rag-item">
                  <span class="rag-dot" :style="{ background: r.color }" />
                  {{ r.label }} {{ Number(rag[r.key] ?? 0) }}
                </span>
              </div>
              <div class="kpi-sub">按项目健康度计数</div>
            </div>
          </div>

          <div v-if="items.length" class="table-wrap">
            <table class="proj-table">
              <thead>
                <tr>
                  <th>项目名称</th>
                  <th>状态</th>
                  <th>健康度</th>
                  <th>进度</th>
                  <th>负责人</th>
                  <th>计划完成</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in items" :key="p.id">
                  <td>
                    <button type="button" class="name-link" :title="p.name" @click="openProject(p.id)">
                      {{ p.name }}
                    </button>
                  </td>
                  <td>
                    <NTag size="small" :type="statusMeta(p.status).type" :bordered="false">
                      {{ statusMeta(p.status).label }}
                    </NTag>
                  </td>
                  <td>
                    <PmHealthBadge :health="p.health" @detail="emit('health', p.id)" />
                  </td>
                  <td class="col-progress">
                    <NProgress type="line" :percentage="Number(p.progress ?? 0)" :height="6" />
                  </td>
                  <td>{{ p.managerName || '—' }}</td>
                  <td class="col-date">{{ p.plannedEnd || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <NEmpty v-else description="该组合暂无子项目" />
        </template>
        <NEmpty v-else-if="!loading" description="暂无概览数据" />
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.pv-panel {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.head-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.panel-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}
.panel-code {
  font-size: 12px;
  color: var(--text-3);
}
.head-ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.panel-desc {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-2);
}
.panel-meta {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}
.overview-body {
  min-height: 160px;
  margin-top: 14px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1px;
  background: var(--line-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 16px;
}
.kpi {
  padding: 14px 16px;
  background: var(--surface-bg-color);
  min-width: 0;
}
.kpi-label {
  font-size: 12px;
  color: var(--text-2);
}
.kpi-value {
  margin: 6px 0 8px;
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}
.rag-line {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 10px 0 6px;
  flex-wrap: wrap;
}
.rag-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-1);
}
.rag-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.table-wrap {
  overflow-x: auto;
}
.proj-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.proj-table th {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-color);
  background: var(--fill-2);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}
.proj-table td {
  height: 46px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line-color);
  color: var(--text-1);
  vertical-align: middle;
}
.proj-table tbody tr:last-child td {
  border-bottom: 0;
}
.col-progress {
  min-width: 120px;
}
.col-date {
  color: var(--text-2);
  white-space: nowrap;
}
.name-link {
  max-width: 260px;
  overflow: hidden;
  padding: 0;
  border: 0;
  background: none;
  color: rgb(var(--primary-color));
  font-size: 13px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.name-link:hover {
  text-decoration: underline;
}
</style>
