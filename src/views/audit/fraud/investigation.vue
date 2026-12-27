<script setup lang="ts">
// 20261225-chenweihua：FE-W07-07 调查项目管理。
// 项目列表（阶段/牵头人 + 关键词 + 分页），详情抽屉展示调查组、笔录模板、取证清单、调查报告与结论；
// 新增项目、推进阶段为内存操作。数据出口：fraudCoreApi.investigation。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { FraudInvestigation, InvStage } from '../demo/ext/fraud-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'FraudInvestigation' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function dateToStr(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseDate(s?: string): number | null {
  if (!s) return null;
  const t = new Date(`${s}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}
function nowText(): string {
  const d = new Date();
  return `${dateOffset(0)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态阶段推进轨迹（模块级响应式，会话内保留；定义在 STAGE_MAP 之后）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});

const loading = ref(false);
const err = ref('');
const rows = ref<FraudInvestigation[]>([]);
const total = ref(0);
const leaders = ref<string[]>([]);

const query = reactive({
  stage: null as InvStage | null,
  leader: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const STAGE_MAP: Record<InvStage, { label: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
  PLANNING: { label: '方案制定', type: 'default' },
  INTERVIEW: { label: '访谈取证', type: 'warning' },
  EVIDENCE: { label: '证据固定', type: 'info' },
  REPORT: { label: '报告形成', type: 'info' },
  CLOSED: { label: '已办结', type: 'success' }
};
const STAGE_OPTIONS = (Object.keys(STAGE_MAP) as InvStage[]).map(v => ({
  label: STAGE_MAP[v].label,
  value: v
}));

function ensureTrail(item: FraudInvestigation): TrailEntry[] {
  if (!trailMap[item.id]) {
    trailMap[item.id] = [
      { at: item.startDate, action: '调查项目立项', operator: item.leader || '审计组', note: item.name },
      ...(item.stage !== 'PLANNING'
        ? [
            {
              at: item.startDate,
              action: `当前阶段：${STAGE_MAP[item.stage].label}（演示初始状态）`,
              operator: item.leader || '审计组'
            }
          ]
        : [])
    ];
  }
  return trailMap[item.id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  trailMap[id].unshift({ at: nowText(), action, operator: '审计监察部（演示）', note });
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await fraudCoreApi.investigation.page({
      stage: query.stage,
      leader: query.leader,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.stage = null;
  query.leader = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  leaders.value = await fraudCoreApi.investigation.leaders();
  await load();
});

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as FraudInvestigation | null });

async function openDetail(row: FraudInvestigation): Promise<void> {
  try {
    detail.item = await fraudCoreApi.investigation.detail(row.id);
    ensureTrail(detail.item);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', leader: '', members: '', ticketCode: '', deadline: dateOffset(14) }
});

function openCreate(): void {
  modal.form = { name: '', leader: '', members: '', ticketCode: '', deadline: dateOffset(14) };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写调查项目名称');
    return;
  }
  if (!modal.form.leader.trim()) {
    toastError('请填写牵头人');
    return;
  }
  if (!modal.form.deadline) {
    toastError('请选择截止日期');
    return;
  }
  modal.saving = true;
  try {
    await fraudCoreApi.investigation.create({
      name: modal.form.name,
      leader: modal.form.leader,
      members: modal.form.members
        .split(/[,，、]/)
        .map(s => s.trim())
        .filter(Boolean),
      ticketCode: modal.form.ticketCode,
      deadline: modal.form.deadline
    });
    toastOk('调查项目已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function advance(row: FraudInvestigation): Promise<void> {
  const prevLabel = STAGE_MAP[row.stage].label;
  try {
    await fraudCoreApi.investigation.advance(row.id);
    await load();
    const refreshed = rows.value.find(r => r.id === row.id);
    const nextLabel = refreshed ? STAGE_MAP[refreshed.stage].label : '下一阶段';
    pushTrail(row.id, '阶段推进', `${prevLabel} → ${nextLabel}`);
    toastOk('阶段已推进，轨迹已记录');
    if (detail.item && detail.item.id === row.id) {
      detail.item = await fraudCoreApi.investigation.detail(row.id);
      ensureTrail(detail.item);
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 项目清单表格列 ----------------

const investigationColumns = [
  { title: '编号', key: 'code', width: 100, render: (i: FraudInvestigation) => h('span', { class: 'mono' }, i.code) },
  {
    title: '项目名称',
    key: 'name',
    render: (i: FraudInvestigation) => h('div', { class: 'ellipsis', title: i.name }, i.name)
  },
  {
    title: '关联工单',
    key: 'ticketCode',
    width: 120,
    render: (i: FraudInvestigation) => h('span', { class: 'mono' }, i.ticketCode)
  },
  {
    title: '阶段',
    key: 'stage',
    width: 100,
    render: (i: FraudInvestigation) =>
      h(NTag, { size: 'tiny', bordered: false, type: STAGE_MAP[i.stage].type }, () => STAGE_MAP[i.stage].label)
  },
  { title: '牵头人', key: 'leader', width: 100, render: (i: FraudInvestigation) => i.leader },
  {
    title: '调查组成员',
    key: 'members',
    render: (i: FraudInvestigation) => h('span', { class: 'cell-sub' }, i.members.join('、'))
  },
  {
    title: '取证材料',
    key: 'evidenceCount',
    width: 90,
    render: (i: FraudInvestigation) => h('span', { class: 'num' }, `${i.evidenceCount} 份`)
  },
  {
    title: '截止日期',
    key: 'deadline',
    width: 110,
    render: (i: FraudInvestigation) => h('span', { class: 'num' }, i.deadline)
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (i: FraudInvestigation) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(i) }, () => '详情'),
        i.stage !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => advance(i) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '推进阶段'),
                default: () => `确认将「${i.code}」推进到下一阶段？`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="调查项目管理"
    desc="舞弊线索调查项目的组建、访谈取证、证据固定与报告形成跟踪，关联举报工单与取证材料"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.stage"
          size="small"
          placeholder="项目阶段"
          clearable
          :options="STAGE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.leader"
          size="small"
          placeholder="牵头人"
          clearable
          :options="leaders.map(l => ({ label: l, value: l }))"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 项目名称 / 关联工单"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增调查项目</NButton>
    </template>

    <PanelCard title="项目清单">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NDataTable
        class="dt"
        :columns="investigationColumns"
        :data="rows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.id"
      >
        <template #empty>
          <NEmpty description="暂无调查项目" size="small" />
        </template>
      </NDataTable>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STAGE_MAP[detail.item.stage].type">
              {{ STAGE_MAP[detail.item.stage].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>关联工单 {{ detail.item.ticketCode }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>牵头人</label>
            {{ detail.item.leader }}
          </div>
          <div>
            <label>启动日期</label>
            {{ detail.item.startDate }}
          </div>
          <div>
            <label>截止日期</label>
            {{ detail.item.deadline }}
          </div>
        </div>

        <div class="d-block">
          <label>调查组成员</label>
          <div class="member-chips">
            <NTag v-for="m in detail.item.members" :key="m" size="small" :bordered="false">{{ m }}</NTag>
            <NEmpty v-if="!detail.item.members.length" size="small" description="暂无调查组成员" />
          </div>
        </div>

        <div class="d-block">
          <label>笔录模板 / 取证清单</label>
          <ul v-if="detail.item.templates.length" class="tpl-list">
            <li v-for="t in detail.item.templates" :key="t">{{ t }}</li>
          </ul>
          <NEmpty v-else size="small" description="暂无笔录模板 / 取证清单" />
        </div>

        <div class="d-block">
          <label>调查报告</label>
          <p>{{ detail.item.report }}</p>
        </div>
        <div v-if="detail.item.conclusion" class="d-block">
          <label>调查结论</label>
          <p>{{ detail.item.conclusion }}</p>
        </div>
        <div class="d-block">
          <label>推进轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无推进轨迹" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增项目 -->
    <NModal v-model:show="modal.show" preset="card" title="新增调查项目" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" placeholder="如：华南供应链采购回扣线索调查" />
        </div>
        <div class="f-row">
          <label>
            牵头人
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.leader" size="small" placeholder="牵头人姓名" />
        </div>
        <div class="f-row">
          <label>关联工单</label>
          <NInput v-model:value="modal.form.ticketCode" size="small" placeholder="如 FR-2026-01" />
        </div>
        <div class="f-row span2">
          <label>调查组成员</label>
          <NInput v-model:value="modal.form.members" size="small" placeholder="多人以顿号或逗号分隔" />
        </div>
        <div class="f-row">
          <label>
            截止日期
            <i>*</i>
          </label>
          <NDatePicker
            :value="parseDate(modal.form.deadline)"
            type="date"
            size="small"
            clearable
            class="w-full"
            placeholder="选择截止日期"
            @update:value="(v: number | null) => (modal.form.deadline = v ? dateToStr(v) : '')"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.cell-sub) {
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.member-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tpl-list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.w-full {
  width: 100%;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
</style>
