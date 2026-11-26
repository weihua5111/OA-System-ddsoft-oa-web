<script setup lang="ts">
// 20261127-chenweihua：里程碑 tab——表格/时间线双视图 + CRUD + 验收；滑期=实际（或今天）−计划，>0 标红
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmMilestoneApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import type { PmMilestone, PmPageResult } from '@/types/api/pm';
import { pmCall } from '../components/f7Request';
import MilestoneFormModal from '../components/milestone/MilestoneFormModal.vue';
import MilestoneAcceptModal from '../components/milestone/MilestoneAcceptModal.vue';

const props = defineProps<{ projectId: string }>();
const message = useMessage();
const pmStore = usePmStore();

const loading = ref(false);
const loadError = ref(false);
const rows = ref<PmMilestone[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(10);
const busyId = ref('');

const view = ref<'table' | 'timeline'>('table');
const formShow = ref(false);
const editTarget = ref<PmMilestone | null>(null);
const acceptShow = ref(false);
const acceptTarget = ref<PmMilestone | null>(null);

const ACCEPT_META: Record<string, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> = {
  pending: { label: '待验收', type: 'warning' },
  accepted: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
};

function acceptMeta(m: PmMilestone) {
  return (
    ACCEPT_META[m.acceptanceStatus || 'pending'] || { label: m.acceptanceStatus || '待验收', type: 'default' as const }
  );
}

/** 滑期天数：实际日期（未达成用今天）− 计划日期；无计划日期不计算 */
function slipDays(m: PmMilestone): number | null {
  if (!m.plannedDate) return null;
  const end = m.actualDate ? dayjs(m.actualDate) : dayjs();
  return end.startOf('day').diff(dayjs(m.plannedDate).startOf('day'), 'day');
}

function slipText(m: PmMilestone): string {
  const d = slipDays(m);
  if (d === null || d === undefined) return '—';
  return d > 0 ? `+${d}` : String(d);
}

const timelineRows = computed(() =>
  [...rows.value].sort((a, b) => String(a.plannedDate || '').localeCompare(String(b.plannedDate || '')))
);

function timelineType(m: PmMilestone): 'success' | 'error' | 'info' {
  if (m.acceptanceStatus === 'accepted') return 'success';
  const d = slipDays(m);
  return d !== null && d !== undefined && d > 0 ? 'error' : 'info';
}

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmCall<PmPageResult<PmMilestone>>(
      pmMilestoneApi.page({ projectId: props.projectId, pageNum: pageNum.value, pageSize: pageSize.value })
    );
    rows.value = res?.rows || [];
    total.value = Number(res?.total || 0);
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

function init() {
  const saved = pmStore.loadViewConfig<{ view?: string }>(props.projectId, 'milestoneView');
  view.value = saved?.view === 'timeline' ? 'timeline' : 'table';
  pageNum.value = 1;
  load();
}

watch(() => props.projectId, init, { immediate: true });

function onViewChange(v: string | number | boolean) {
  view.value = v === 'timeline' ? 'timeline' : 'table';
  pmStore.saveViewConfig(props.projectId, 'milestoneView', { view: view.value });
}

function onPageChange(p: number) {
  pageNum.value = p;
  load();
}

function openCreate() {
  editTarget.value = null;
  formShow.value = true;
}

function openEdit(m: PmMilestone) {
  editTarget.value = m;
  formShow.value = true;
}

function openAccept(m: PmMilestone) {
  acceptTarget.value = m;
  acceptShow.value = true;
}

async function remove(m: PmMilestone) {
  busyId.value = String(m.id);
  try {
    await pmCall(pmMilestoneApi.remove(m.id));
    message.success('里程碑已删除');
    if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
    await load();
  } catch {
    // 全局已提示
  } finally {
    busyId.value = '';
  }
}

async function onDone() {
  await load();
}
</script>

<template>
  <div class="milestones-tab">
    <div class="ms-toolbar">
      <div class="ms-tools-left">
        <NButton type="primary" size="small" @click="openCreate">
          <template #icon>
            <NIcon><AddOutline /></NIcon>
          </template>
          新建里程碑
        </NButton>
        <NButton size="small" quaternary :loading="loading" @click="load">
          <template #icon>
            <NIcon><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </div>
      <NRadioGroup :value="view" size="small" @update:value="onViewChange">
        <NRadioButton value="table">表格</NRadioButton>
        <NRadioButton value="timeline">时间线</NRadioButton>
      </NRadioGroup>
    </div>

    <NSpin v-if="loading" class="tab-spin" />
    <NResult v-else-if="loadError" status="error" title="里程碑加载失败" description="后端服务异常或无权限">
      <template #footer>
        <NButton @click="load">重试</NButton>
      </template>
    </NResult>
    <NEmpty v-else-if="!rows.length" description="暂无里程碑，新建后可跟踪交付与验收" class="tab-empty">
      <template #extra>
        <NButton size="small" type="primary" @click="openCreate">新建里程碑</NButton>
      </template>
    </NEmpty>

    <template v-else>
      <div v-if="view === 'table'" class="pv-panel ms-table-panel">
        <NTable :single-line="false" size="small" class="ms-table">
          <thead>
            <tr>
              <th>名称</th>
              <th>计划日期</th>
              <th>实际日期</th>
              <th>负责人</th>
              <th>交付物</th>
              <th>验收状态</th>
              <th>滑期（天）</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in rows" :key="m.id">
              <td class="ms-name-cell">{{ m.name }}</td>
              <td>{{ m.plannedDate || '—' }}</td>
              <td>{{ m.actualDate || '—' }}</td>
              <td>{{ m.ownerName || '—' }}</td>
              <td class="ms-deliverable-cell">{{ m.deliverable || '—' }}</td>
              <td>
                <NTag size="small" :type="acceptMeta(m).type" :bordered="false">{{ acceptMeta(m).label }}</NTag>
              </td>
              <td>
                <span :class="{ 'slip-red': (slipDays(m) ?? 0) > 0 }">{{ slipText(m) }}</span>
              </td>
              <td>
                <div class="row-actions">
                  <NButton size="tiny" quaternary type="primary" @click="openEdit(m)">编辑</NButton>
                  <NButton
                    v-if="m.acceptanceStatus !== 'accepted'"
                    size="tiny"
                    quaternary
                    type="primary"
                    @click="openAccept(m)"
                  >
                    验收
                  </NButton>
                  <NPopconfirm @positive-click="remove(m)">
                    <template #trigger>
                      <NButton size="tiny" quaternary type="error" :loading="busyId === String(m.id)">删除</NButton>
                    </template>
                    确认删除里程碑「{{ m.name }}」？删除进入回收站。
                  </NPopconfirm>
                </div>
              </td>
            </tr>
          </tbody>
        </NTable>
        <div class="ms-pager">
          <NPagination
            :page="pageNum"
            :page-size="pageSize"
            :item-count="total"
            size="small"
            @update:page="onPageChange"
          />
        </div>
      </div>

      <div v-else class="pv-panel ms-timeline-panel">
        <NTimeline>
          <NTimelineItem v-for="m in timelineRows" :key="m.id" :type="timelineType(m)">
            <template #header>
              <span class="tl-name">{{ m.name }}</span>
              <NTag size="small" :type="acceptMeta(m).type" :bordered="false">{{ acceptMeta(m).label }}</NTag>
              <NTag v-if="(slipDays(m) ?? 0) > 0" size="small" type="error" :bordered="false">
                滑期 {{ slipText(m) }} 天
              </NTag>
            </template>
            <div class="tl-meta">
              <span>计划 {{ m.plannedDate || '—' }}</span>
              <span v-if="m.actualDate">实际 {{ m.actualDate }}</span>
              <span v-if="m.ownerName">负责人 {{ m.ownerName }}</span>
              <span v-if="m.acceptorName">验收人 {{ m.acceptorName }}</span>
            </div>
            <div v-if="m.deliverable" class="tl-deliverable">交付物：{{ m.deliverable }}</div>
            <div class="tl-actions">
              <NButton size="tiny" quaternary type="primary" @click="openEdit(m)">编辑</NButton>
              <NButton
                v-if="m.acceptanceStatus !== 'accepted'"
                size="tiny"
                quaternary
                type="primary"
                @click="openAccept(m)"
              >
                验收
              </NButton>
            </div>
          </NTimelineItem>
        </NTimeline>
        <div class="ms-pager">
          <NPagination
            :page="pageNum"
            :page-size="pageSize"
            :item-count="total"
            size="small"
            @update:page="onPageChange"
          />
        </div>
      </div>
    </template>

    <MilestoneFormModal v-model:show="formShow" :project-id="projectId" :milestone="editTarget" @done="onDone" />
    <MilestoneAcceptModal v-model:show="acceptShow" :milestone="acceptTarget" @done="onDone" />
  </div>
</template>

<style scoped>
.milestones-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ms-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.ms-tools-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
.tab-empty {
  padding: 48px 0;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 全局样式作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.milestones-tab .pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  min-width: 0;
}
.ms-table-panel {
  padding: 8px 16px 12px;
}
.ms-timeline-panel {
  padding: 16px;
}
.ms-table th {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.ms-table td {
  font-size: 13px;
  color: var(--text-1);
  padding-top: 10px;
  padding-bottom: 10px;
}
.ms-name-cell {
  font-weight: 500;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ms-deliverable-cell {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-2);
}
.slip-red {
  color: rgb(var(--error-color));
  font-weight: 600;
}
.row-actions {
  display: flex;
  gap: 2px;
  white-space: nowrap;
}
.ms-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.tl-name {
  font-weight: 500;
  color: var(--text-1);
  margin-right: 6px;
}
.tl-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: var(--text-2);
}
.tl-deliverable {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}
.tl-actions {
  margin-top: 4px;
  display: flex;
  gap: 2px;
}
</style>
