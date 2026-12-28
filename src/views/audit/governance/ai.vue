<script setup lang="ts">
// 20261225-chenweihua：FE-W18-03 AI 治理审计。
// AI 系统/模型清单（等级/状态/关键词筛选 + 分页）+ 治理要点检查（可解释性/公平性/数据来源/人工监督/备案）；
// 详情抽屉；「新增系统」弹窗内存操作。数据出口：govDataAiApi.aiSystem。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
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
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  type C11Trace,
  applyOverlay,
  exportRowsCsv,
  overlayMergeDetail,
  overlayRemove,
  overlayUpdate
} from '../demo/ext/depth-C11';
import {
  AI_SYSTEM_STATUS_MAP,
  AI_SYSTEM_STATUS_OPTIONS,
  type AiSystem,
  type AiSystemStatus,
  CHECK_STATUS_MAP,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  type RiskLevel
} from '../demo/ext/gov-data-ai';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGovAi' });

type DetailItem = AiSystem & { traces?: C11Trace[] };
const OV_KEY = 'c11-gov-ai-system';
const AI_STATUS_FLOW: Record<AiSystemStatus, AiSystemStatus | null> = {
  RUNNING: 'PAUSED',
  PAUSED: 'RETIRED',
  RETIRED: null
};
const AI_STATUS_NEXT: Record<AiSystemStatus, string> = { RUNNING: '暂停', PAUSED: '退役', RETIRED: '已退役' };

const loading = ref(false);
const err = ref('');
const rows = ref<AiSystem[]>([]);
const allRows = ref<AiSystem[]>([]);
const total = ref(0);

const query = reactive({
  riskLevel: null as RiskLevel | null,
  status: null as AiSystemStatus | null,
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

const stats = computed(() => ({
  total: allRows.value.length,
  high: allRows.value.filter(r => r.riskLevel === 'HIGH').length,
  running: allRows.value.filter(r => r.status === 'RUNNING').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, allPage] = await Promise.all([
      govDataAiApi.aiSystem.page({
        riskLevel: query.riskLevel || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      // 顶部统计卡为全量口径，不能只统计当前分页
      govDataAiApi.aiSystem.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
    allRows.value = applyOverlay(OV_KEY, allPage.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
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
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as DetailItem | null });

async function openDetail(item: AiSystem): Promise<void> {
  try {
    const remote = await govDataAiApi.aiSystem.detail(item.id);
    detail.item = overlayMergeDetail(OV_KEY, remote);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await govDataAiApi.aiSystem.page({
      riskLevel: query.riskLevel || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<AiSystem>[] = [
      { title: '编号', key: 'code' },
      { title: '系统名称', key: 'name' },
      { title: '用途', key: 'purpose' },
      { title: '模型来源', key: 'modelProvider' },
      { title: '风险等级', format: r => RISK_LEVEL_MAP[r.riskLevel] },
      { title: '状态', format: r => AI_SYSTEM_STATUS_MAP[r.status] },
      { title: '责任部门', key: 'dept' },
      { title: '负责人', key: 'ownerName' },
      { title: '上线时间', key: 'onlineAt' }
    ];
    exportRowsCsv({ fileBase: 'AI治理系统清单', title: 'AI 治理审计-系统与模型清单', columns, rows: data });
    toastOk(`已导出 ${data.length} 条系统记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

async function transitionStatus(r: AiSystem): Promise<void> {
  const next = AI_STATUS_FLOW[r.status];
  if (!next) {
    toastError('该系统已退役，无可执行流转');
    return;
  }
  overlayUpdate(OV_KEY, r.id, {
    patch: { status: next },
    action: '系统状态流转',
    detail: `${r.name}：${AI_SYSTEM_STATUS_MAP[r.status]} → ${AI_SYSTEM_STATUS_MAP[next]}`
  });
  toastOk(`已流转为「${AI_SYSTEM_STATUS_MAP[next]}」（演示态）`);
  if (detail.item?.id === r.id) detail.item = { ...detail.item, status: next };
  await load();
}

async function removeRow(r: AiSystem): Promise<void> {
  overlayRemove(OV_KEY, r.id, { action: '删除AI系统', detail: r.name });
  toastOk('已删除（演示内存态，刷新还原）');
  if (detail.item?.id === r.id) detail.show = false;
  await load();
}

function exportDetail(): void {
  if (!detail.item) return;
  exportRowsCsv({
    fileBase: `AI系统-${detail.item.code}`,
    title: `AI 系统 ${detail.item.code}`,
    columns: [
      { title: '编号', key: 'code' },
      { title: '名称', key: 'name' },
      { title: '用途', key: 'purpose' },
      { title: '状态', format: r => AI_SYSTEM_STATUS_MAP[r.status] }
    ],
    rows: [detail.item]
  });
}

function checkTagType(status: string): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'PASS') return 'success';
  if (status === 'FAIL') return 'error';
  if (status === 'WARN') return 'warning';
  return 'info';
}

// ---------------- 新增系统 ----------------

const modal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { name: '', purpose: '', riskLevel: 'MEDIUM' as RiskLevel, ownerName: '', dept: '', desc: '' }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', purpose: '', riskLevel: 'MEDIUM', ownerName: '', dept: '', desc: '' };
  modal.show = true;
}

function openEdit(row: AiSystem): void {
  modal.mode = 'edit';
  modal.id = row.id;
  modal.form = {
    name: row.name,
    purpose: row.purpose,
    riskLevel: row.riskLevel,
    ownerName: row.ownerName,
    dept: row.dept,
    desc: row.desc
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写系统名称');
    return;
  }
  if (!modal.form.purpose.trim()) {
    toastError('请填写系统用途');
    return;
  }
  if (!modal.form.dept.trim()) {
    toastError('请填写责任部门');
    return;
  }
  if (!modal.form.ownerName.trim()) {
    toastError('请填写负责人');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await govDataAiApi.aiSystem.create(modal.form);
      toastOk('AI 系统已登记');
    } else {
      overlayUpdate(OV_KEY, modal.id, { patch: { ...modal.form }, action: '编辑AI系统', detail: modal.form.name });
      toastOk('AI 系统已保存（演示内存态）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

function riskTagType(level: RiskLevel): 'error' | 'warning' | 'info' {
  if (level === 'HIGH') return 'error';
  if (level === 'MEDIUM') return 'warning';
  return 'info';
}

function statusTagType(status: AiSystemStatus): 'success' | 'warning' | 'info' {
  if (status === 'RUNNING') return 'success';
  if (status === 'PAUSED') return 'warning';
  return 'info';
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: AiSystem) => h('span', { class: 'mono' }, r.code) },
  {
    title: '系统名称',
    key: 'name',
    minWidth: 170,
    render: (r: AiSystem) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text', title: r.modelProvider }, r.modelProvider)
      ])
  },
  {
    title: '用途',
    key: 'purpose',
    minWidth: 180,
    render: (r: AiSystem) => h('span', { class: 'ellipsis', title: r.purpose }, r.purpose)
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: AiSystem) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '上线时间',
    key: 'onlineAt',
    width: 100,
    render: (r: AiSystem) => h('span', { class: 'nowrap' }, r.onlineAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AiSystem) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => AI_SYSTEM_STATUS_MAP[r.status])
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (r: AiSystem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NButton,
          {
            text: true,
            type: 'warning',
            size: 'tiny',
            disabled: !AI_STATUS_FLOW[r.status],
            onClick: () => transitionStatus(r)
          },
          () => AI_STATUS_NEXT[r.status]
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除系统「${r.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="AI 治理审计" desc="AI 系统与模型清单：用途、风险等级、上线状态、治理要点检查与备案留痕">
    <PageAiAdvice page-key="governance/ai" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_LEVEL_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="运行状态"
          clearable
          :options="AI_SYSTEM_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="系统名 / 用途 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增系统</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">AI 系统</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.high }}</span>
        <span class="stat-label">高风险系统</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.running }}</span>
        <span class="stat-label">运行中</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AiSystem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无 AI 系统登记" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag
              size="small"
              :bordered="false"
              :type="
                detail.item.riskLevel === 'HIGH' ? 'error' : detail.item.riskLevel === 'MEDIUM' ? 'warning' : 'info'
              "
            >
              {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
            </NTag>
            <NTag
              size="small"
              :bordered="false"
              :type="
                detail.item.status === 'RUNNING' ? 'success' : detail.item.status === 'PAUSED' ? 'warning' : 'info'
              "
            >
              {{ AI_SYSTEM_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>责任部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>上线时间</label>
            {{ detail.item.onlineAt }}
          </div>
        </div>

        <div class="d-block">
          <label>模型来源</label>
          <p>{{ detail.item.modelProvider }}</p>
        </div>
        <div class="d-block">
          <label>用途说明</label>
          <p>{{ detail.item.purpose }}</p>
        </div>
        <div class="d-block">
          <label>系统描述</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>

        <div class="d-block">
          <label>治理要点检查</label>
          <div class="check-grid">
            <div v-for="c in detail.item.governance" :key="c.key" class="check-row">
              <span>{{ c.label }}</span>
              <NTag size="small" :bordered="false" :type="checkTagType(c.status)">
                {{ CHECK_STATUS_MAP[c.status] }}
              </NTag>
            </div>
            <NEmpty v-if="!detail.item.governance.length" description="暂无治理要点检查" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>运行状态流转</label>
          <div class="inline-form">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ AI_SYSTEM_STATUS_MAP[detail.item.status] }}
            </NTag>
            <NButton
              size="small"
              type="warning"
              :disabled="!AI_STATUS_FLOW[detail.item.status]"
              @click="transitionStatus(detail.item!)"
            >
              {{
                AI_STATUS_FLOW[detail.item.status]
                  ? `流转为「${AI_SYSTEM_STATUS_MAP[AI_STATUS_FLOW[detail.item.status]!]}」`
                  : '已终态'
              }}
            </NButton>
          </div>
        </div>

        <div class="d-block">
          <label>操作轨迹（{{ detail.item.traces?.length || 0 }}）</label>
          <div v-if="detail.item.traces?.length" class="trace-list">
            <div v-for="t in detail.item.traces" :key="t.id" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-detail">{{ t.detail }}</span>
              <span class="trace-op">{{ t.operator }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无本地维护轨迹" size="small" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑系统</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :style="{ width: '560px' }"
      :title="modal.mode === 'create' ? '新增 AI 系统' : '编辑 AI 系统'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            系统名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="60" placeholder="如：合同智能审查助手" />
        </div>
        <div class="f-row span2">
          <label>
            用途
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.purpose"
            size="small"
            type="textarea"
            :rows="2"
            placeholder="系统主要业务用途"
          />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="modal.form.riskLevel" size="small" :options="RISK_LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            责任部门
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.dept" size="small" placeholder="如：数字化与信息化部" />
        </div>
        <div class="f-row">
          <label>
            负责人
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="负责人姓名" />
        </div>
        <div class="f-row span2">
          <label>系统说明</label>
          <NInput v-model:value="modal.form.desc" size="small" type="textarea" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="governance/ai" />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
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
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 200px;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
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
.check-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.inline-form {
  display: flex;
  gap: 8px;
  align-items: center;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}
.trace-row {
  display: grid;
  grid-template-columns: 128px 84px 1fr auto;
  gap: 8px;
  align-items: baseline;
  padding: 6px 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 11px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.trace-action {
  color: var(--pv-primary);
  font-weight: 600;
  white-space: nowrap;
}
.trace-detail {
  color: var(--pv-text-2);
  min-width: 0;
}
.trace-op {
  color: var(--pv-faint);
  white-space: nowrap;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
