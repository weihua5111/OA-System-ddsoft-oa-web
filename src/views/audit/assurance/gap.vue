<script setup lang="ts">
// 20261225-chenweihua：FE-W16-05 保证缺口分析。
// 缺口列表（风险领域 / 现有覆盖 / 缺口描述 / 风险等级 / 建议责任部门），等级 / 领域 / 状态筛选 + 分页；
// 纯 CSS 缺口热力小矩阵；生成补充计划操作；详情抽屉关联问题互链。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { GapCmd, GapItem, GapLevel, GapStatus } from '../demo/ext/assurance-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  createTraceMap,
  exportTableCsv,
  fileStamp,
  nowText,
  requireFields,
  useBatchSelection
} from '../demo/ext/depth-C10';

defineOptions({ name: 'AuditAssuranceGap' });

const LEVEL_MAP: Record<GapLevel, string> = { HIGH: '高风险', MEDIUM: '中风险', LOW: '低风险' };
const LEVEL_TAG: Record<GapLevel, 'error' | 'warning' | 'info'> = { HIGH: 'error', MEDIUM: 'warning', LOW: 'info' };
const STATUS_MAP: Record<GapStatus, string> = { OPEN: '待补充', PLANNED: '已纳入计划', CLOSED: '已补全' };
const STATUS_TAG: Record<GapStatus, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  PLANNED: 'info',
  CLOSED: 'success'
};

const LEVELS: GapLevel[] = ['HIGH', 'MEDIUM', 'LOW'];

const loading = ref(false);
const err = ref('');
const allRows = ref<GapItem[]>([]);
const total = ref(0);

const query = reactive({
  riskLevel: null as string | null,
  domain: null as string | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const rows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return allRows.value.slice(start, start + query.pageSize);
});

const domainOptions = computed(() => [...new Set(allRows.value.map(g => g.domain))].map(d => ({ label: d, value: d })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    allRows.value = await assuranceCoreApi.gap.list({
      riskLevel: query.riskLevel,
      domain: query.domain,
      status: query.status,
      keyword: query.keyword.trim()
    });
    total.value = allRows.value.length;
  } catch (e) {
    err.value = errText(e);
    allRows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.riskLevel = null;
  query.domain = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// 热力矩阵：领域 × 等级计数
const heatDomains = computed(() => [...new Set(allRows.value.map(g => g.domain))]);
function heatCount(domain: string, level: GapLevel): number {
  return allRows.value.filter(g => g.domain === domain && g.riskLevel === level).length;
}

const trace = createTraceMap();
const detail = reactive({ show: false, item: null as GapItem | null });

async function planGap(g: GapItem): Promise<void> {
  try {
    await assuranceCoreApi.gap.plan(g.id);
    trace.push(g.id, '生成补充计划', { note: '缺口状态更新为已纳入计划' });
    toastOk('已生成补充计划，缺口状态更新为已纳入计划');
    await load();
    syncDetail(g.id);
  } catch (e) {
    toastError(e);
  }
}

async function closeGap(g: GapItem): Promise<void> {
  try {
    await assuranceCoreApi.gap.close(g.id);
    trace.push(g.id, '缺口补全关闭');
    toastOk('缺口已标记补全关闭');
    await load();
    syncDetail(g.id);
  } catch (e) {
    toastError(e);
  }
}

async function removeGap(g: GapItem): Promise<void> {
  try {
    await assuranceCoreApi.gap.remove(g.id);
    toastOk(`缺口 ${g.code} 已删除`);
    if (detail.item?.id === g.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const { checkedRowKeys, batchDeleting, checkedCount, onCheckedChange, batchRemove } = useBatchSelection<GapItem>();

async function batchRemoveGaps(): Promise<void> {
  const { success, failed } = await batchRemove(allRows.value, g => assuranceCoreApi.gap.remove(g.id));
  await load();
  if (failed) toastError(`批量删除完成：成功 ${success} 条，失败 ${failed} 条`);
  else if (success) toastOk(`已批量删除 ${success} 条缺口`);
}

function syncDetail(id: string): void {
  if (detail.item?.id === id) {
    detail.item = allRows.value.find(g => g.id === id) || null;
  }
}

// ---------------- 新增 / 编辑 / 导出 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    domain: '',
    existingCoverage: '',
    gapDesc: '',
    riskLevel: 'MEDIUM' as GapLevel,
    suggestDept: '',
    owner: '',
    source: '保证地图评估',
    relatedIssue: ''
  }
});

function openCreate(): void {
  modal.editingId = '';
  modal.form = {
    domain: '',
    existingCoverage: '',
    gapDesc: '',
    riskLevel: 'MEDIUM',
    suggestDept: '',
    owner: '',
    source: '保证地图评估',
    relatedIssue: ''
  };
  modal.show = true;
}

function openEdit(g: GapItem): void {
  if (g.status === 'CLOSED') {
    toastError('已补全缺口为只读台账，不可编辑');
    return;
  }
  modal.editingId = g.id;
  modal.form = {
    domain: g.domain,
    existingCoverage: g.existingCoverage,
    gapDesc: g.gapDesc,
    riskLevel: g.riskLevel,
    suggestDept: g.suggestDept,
    owner: g.owner,
    source: g.source,
    relatedIssue: g.relatedIssue === '—' ? '' : g.relatedIssue
  };
  modal.show = true;
}

async function submitModal(): Promise<void> {
  const errMsg = requireFields([
    { label: '风险领域', value: modal.form.domain },
    { label: '缺口描述', value: modal.form.gapDesc }
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  modal.saving = true;
  try {
    const cmd: GapCmd = { ...modal.form, relatedIssue: modal.form.relatedIssue || '—' };
    if (modal.editingId) {
      await assuranceCoreApi.gap.update(modal.editingId, cmd);
      trace.push(modal.editingId, '编辑缺口');
      toastOk('缺口已更新');
    } else {
      const id = await assuranceCoreApi.gap.create(cmd);
      trace.ensure(id, [
        { at: nowText(), operator: modal.form.owner || '审计部', action: '缺口登记', note: cmd.domain }
      ]);
      toastOk('缺口已登记');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

function exportCsv(): void {
  if (!allRows.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `保证缺口分析-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '风险领域', key: 'domain' },
      { title: '现有覆盖', key: 'existingCoverage' },
      { title: '缺口描述', key: 'gapDesc' },
      { title: '风险等级', render: (r: GapItem) => LEVEL_MAP[r.riskLevel] },
      { title: '建议责任部门', key: 'suggestDept' },
      { title: '责任人', key: 'owner' },
      { title: '状态', render: (r: GapItem) => STATUS_MAP[r.status] },
      { title: '来源', key: 'source' },
      { title: '关联问题', key: 'relatedIssue' },
      { title: '更新时间', key: 'updatedAt' }
    ],
    allRows.value
  );
  toastOk(`已按当前筛选导出 ${allRows.value.length} 条缺口（CSV）`);
}

// ---------------- 详情 ----------------

const router = useRouter();

function openDetail(g: GapItem): void {
  detail.item = g;
  detail.show = true;
  if (!trace.map[g.id]) {
    trace.ensure(g.id, [
      { at: g.updatedAt || '', operator: g.owner || '经办人', action: '缺口台账初始化', note: STATUS_MAP[g.status] }
    ]);
  }
}

const detailTraces = computed(() => (detail.item ? trace.map[detail.item.id] || [] : []));

function goIssue(code: string): void {
  if (code && code !== '—') router.push(`/audit/issue/detail/${code}`);
}

// ---------------- 表格列 ----------------

const gapColumns = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 110, render: (r: GapItem) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险领域与缺口描述',
    key: 'gapDesc',
    minWidth: 240,
    render: (r: GapItem) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.gapDesc),
        h('div', { class: 'sub-text' }, `现有覆盖：${r.existingCoverage}`)
      ])
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 100,
    render: (r: GapItem) =>
      h(NTag, { size: 'small', bordered: false, type: LEVEL_TAG[r.riskLevel] }, () => LEVEL_MAP[r.riskLevel])
  },
  { title: '建议责任部门', key: 'suggestDept', width: 130 },
  {
    title: '状态',
    key: 'status',
    width: 120,
    render: (r: GapItem) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 270,
    render: (r: GapItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        r.status === 'OPEN'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => planGap(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '纳入计划'),
                default: () => '确认基于该缺口生成审计补充计划？生成后缺口状态更新为「已纳入计划」。'
              }
            )
          : null,
        r.status === 'PLANNED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => closeGap(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '补全关闭'),
                default: () => '确认该缺口已通过补充监督程序补全并关闭？关闭后转为只读台账。'
              }
            )
          : null,
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeGap(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除缺口 ${r.code}？仅作用于演示内存态。`
              }
            )
          : null
      ])
  }
];

const heatRows = computed(() =>
  heatDomains.value.map(domain => ({
    domain,
    HIGH: heatCount(domain, 'HIGH'),
    MEDIUM: heatCount(domain, 'MEDIUM'),
    LOW: heatCount(domain, 'LOW')
  }))
);

const heatColumns = [
  {
    title: '风险领域',
    key: 'domain',
    minWidth: 160,
    render: (r: { domain: string }) => h('span', { class: 'heat-domain' }, r.domain)
  },
  ...LEVELS.map(l => ({
    title: LEVEL_MAP[l],
    key: l,
    width: 90,
    align: 'center' as const,
    titleAlign: 'center' as const,
    render: (r: Record<GapLevel, number | string> & { domain: string }) => {
      const count = r[l] as number;
      return h('span', { class: ['heat-cell', `heat-${l}`, { dim: count === 0 }] }, String(count));
    }
  }))
];
</script>

<template>
  <AuditPage title="保证缺口分析" desc="三道防线监督覆盖缺口：风险等级、现有覆盖与建议责任部门，缺口纳入后续补充计划">
    <PageAiAdvice page-key="assurance/gap" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVELS.map(l => ({ label: LEVEL_MAP[l], value: l }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.domain"
          size="small"
          placeholder="风险领域"
          clearable
          :options="domainOptions"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as GapStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }))"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 责任人"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveGaps">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedCount" :loading="batchDeleting">
            批量删除{{ checkedCount ? `（${checkedCount}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedCount }} 条缺口记录？此操作仅作用于演示内存态。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增缺口</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <div class="heat-head">缺口分布（领域 × 等级）</div>
      <NDataTable
        class="dt heat-dt"
        :columns="heatColumns"
        :data="heatRows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.domain"
      >
        <template #empty>
          <NEmpty description="暂无缺口分布" size="small" />
        </template>
      </NDataTable>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="gapColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
          :checked-row-keys="checkedRowKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无保证缺口，可登记覆盖缺口并纳入补充计划" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增缺口</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.domain}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="LEVEL_TAG[detail.item.riskLevel]">
            {{ LEVEL_MAP[detail.item.riskLevel] }}
          </NTag>
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <span>来源：{{ detail.item.source }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>建议责任部门</label>
            {{ detail.item.suggestDept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>
        <div class="d-block">
          <label>现有覆盖</label>
          <p>{{ detail.item.existingCoverage }}</p>
        </div>
        <div class="d-block">
          <label>缺口描述</label>
          <p>{{ detail.item.gapDesc }}</p>
        </div>
        <div class="d-block">
          <label>关联问题</label>
          <button v-if="detail.item.relatedIssue !== '—'" class="link" @click="goIssue(detail.item.relatedIssue)">
            {{ detail.item.relatedIssue }}
          </button>
          <NEmpty v-else description="暂无关联问题" size="small" />
        </div>
        <div class="d-block">
          <label>维护轨迹</label>
          <ul class="trace-list">
            <li v-for="(t, i) in detailTraces" :key="i">
              <div class="trace-head">
                <span class="trace-action">{{ t.action }}</span>
                <span class="trace-at">{{ t.at }}</span>
              </div>
              <div class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </div>
            </li>
            <li v-if="!detailTraces.length" class="trace-empty">暂无维护记录</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status !== 'CLOSED'" size="small" type="primary" @click="openEdit(detail.item!)">
              编辑
            </NButton>
            <NPopconfirm v-if="detail.item.status === 'OPEN'" @positive-click="planGap(detail.item!)">
              <template #trigger>
                <NButton size="small" type="success">纳入补充计划</NButton>
              </template>
              确认生成补充计划？
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status === 'PLANNED'" @positive-click="closeGap(detail.item!)">
              <template #trigger>
                <NButton size="small" type="success">补全关闭</NButton>
              </template>
              确认缺口已补全并关闭？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status !== 'CLOSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeGap(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该缺口？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editingId ? '编辑保证缺口' : '新增保证缺口'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            风险领域
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.domain" size="small" maxlength="40" placeholder="如：境外投资" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect
            v-model:value="modal.form.riskLevel"
            size="small"
            :options="LEVELS.map(l => ({ label: LEVEL_MAP[l], value: l }))"
          />
        </div>
        <div class="f-row span2">
          <label>现有覆盖</label>
          <NInput
            v-model:value="modal.form.existingCoverage"
            size="small"
            maxlength="120"
            placeholder="如：年度财务审计覆盖，未覆盖境外子公司"
          />
        </div>
        <div class="f-row span2">
          <label>
            缺口描述
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.gapDesc" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
        <div class="f-row">
          <label>建议部门</label>
          <NInput v-model:value="modal.form.suggestDept" size="small" maxlength="40" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.owner" size="small" maxlength="30" />
        </div>
        <div class="f-row">
          <label>来源</label>
          <NInput v-model:value="modal.form.source" size="small" maxlength="40" />
        </div>
        <div class="f-row">
          <label>关联问题编号</label>
          <NInput v-model:value="modal.form.relatedIssue" size="small" maxlength="40" placeholder="无则留空" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitModal">保存</NButton>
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
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.heat-head {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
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
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.heat-domain) {
  color: var(--pv-text-2);
}
.dt :deep(.heat-cell) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  border-radius: var(--pv-radius-sm);
  font-variant-numeric: tabular-nums;
}
.dt :deep(.heat-cell.dim) {
  color: var(--pv-faint);
  background: transparent;
}
.dt :deep(.heat-cell.heat-HIGH:not(.dim)) {
  background: rgb(var(--pv-error-color) / 0.16);
  color: var(--pv-error);
}
.dt :deep(.heat-cell.heat-MEDIUM:not(.dim)) {
  background: rgb(var(--pv-warning-color) / 0.16);
  color: var(--pv-warning);
}
.dt :deep(.heat-cell.heat-LOW:not(.dim)) {
  background: rgb(var(--pv-info-color) / 0.16);
  color: var(--pv-info);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
  margin-top: 12px;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.drawer-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trace-list li {
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-at {
  color: var(--pv-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.trace-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.trace-empty {
  color: var(--pv-muted);
  font-size: 12px;
  text-align: center;
  padding: 12px 0;
}
</style>
