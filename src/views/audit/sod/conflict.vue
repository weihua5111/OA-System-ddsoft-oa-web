<script setup lang="ts">
// 20261225-chenweihua：SoD 冲突清单（FE-W01-06）。冲突列表 + 扫描日志 + 人工复核 + 豁免（必填审批人与到期日）+ 整改清单导出；扫描进度可见。
// 数据流：GET/POST /audit/v1/sod/conflict/**、/audit/v1/sod/scan/log、/audit/v1/sod/scan；演示态走本地内存库。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { gapBToast } from '../components/gap/gapB-kit';
import '../demo/ext/depth-advice-C03';
import { processSodApi } from '../api/process-sod-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ConflictQuery, SodConflict, SodScanLog } from '../types/process-sod';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const LEVEL_OPTIONS = [
  { value: 'HIGH', label: '高' },
  { value: 'MEDIUM', label: '中' },
  { value: 'LOW', label: '低' }
];
const LEVEL_MAP: Record<string, string> = Object.fromEntries(LEVEL_OPTIONS.map(o => [o.value, o.label]));
const STATUS_OPTIONS = [
  { value: 'OPEN', label: '待处理' },
  { value: 'RESOLVED', label: '已整改' },
  { value: 'WAIVED', label: '已豁免' },
  { value: 'IGNORED', label: '已忽略' }
];
const STATUS_MAP: Record<string, string> = Object.fromEntries(STATUS_OPTIONS.map(o => [o.value, o.label]));
const SOURCE_MAP: Record<string, string> = { SCAN: '扫描', MANUAL: '人工登记' };

const loading = ref(false);
const err = ref('');
const rows = ref<SodConflict[]>([]);
const total = ref(0);
const logs = ref<SodScanLog[]>([]);

// B 批：删除冲突记录仅作用于当前页面内存态（刷新复位，不调后端、不改扫描种子）
function gapBDeleteConflict(c: SodConflict): void {
  const idx = rows.value.findIndex(r => r.id === c.id);
  if (idx >= 0) rows.value.splice(idx, 1);
  if (typeof total.value === 'number' && total.value > 0) total.value -= 1;
  gapBToast(`SoD 冲突「${c.ruleCode || c.id}」已删除`);
}
const query = reactive({
  keyword: '',
  status: null as string | null,
  riskLevel: null as string | null,
  pageNum: 1,
  pageSize: 20
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, logPage] = await Promise.all([
      processSodApi.sod.conflictPage({
        keyword: query.keyword.trim() || undefined,
        status: query.status || undefined,
        riskLevel: query.riskLevel || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      processSodApi.sod.scanLogPage(1, 50)
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    logs.value = logPage.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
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
  query.keyword = '';
  query.status = null;
  query.riskLevel = null;
  query.pageNum = 1;
  load();
}

function levelType(l: string): 'error' | 'warning' | 'info' | 'default' {
  if (l === 'HIGH') return 'error';
  if (l === 'MEDIUM') return 'warning';
  return 'info';
}

function statusType(s: string): 'success' | 'warning' | 'error' | 'default' {
  if (s === 'RESOLVED') return 'success';
  if (s === 'WAIVED') return 'warning';
  if (s === 'OPEN') return 'error';
  return 'default';
}

function costText(log: SodScanLog): string {
  if (!log.startedAt || !log.finishedAt) return '-';
  const sec = dayjs(log.finishedAt).diff(dayjs(log.startedAt), 'second');
  return `${sec}s`;
}

// ---------------- 立即扫描 ----------------

const scanning = ref(false);

async function runScan(): Promise<void> {
  scanning.value = true;
  try {
    const res = await processSodApi.sod.scan();
    toastOk(`扫描完成：冲突 ${res.conflictCount} 条，新增 ${res.newConflictCount} 条`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    scanning.value = false;
  }
}

// ---------------- 人工复核 ----------------

const handleModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { handleMeasure: '', handler: '' }
});

function openHandle(c: SodConflict): void {
  handleModal.id = c.id;
  handleModal.form = { handleMeasure: '', handler: '' };
  handleModal.show = true;
}

async function submitHandle(): Promise<void> {
  const f = handleModal.form;
  if (!f.handleMeasure.trim()) {
    toastError('请填写处理措施');
    return;
  }
  if (!f.handler.trim()) {
    toastError('请填写处理人');
    return;
  }
  handleModal.saving = true;
  try {
    await processSodApi.sod.handle(handleModal.id, {
      handleMeasure: f.handleMeasure.trim(),
      handler: f.handler.trim()
    });
    toastOk('已提交整改处理');
    handleModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    handleModal.saving = false;
  }
}

// ---------------- 豁免 ----------------

const waiveModal = reactive({
  show: false,
  id: '',
  saving: false,
  allowWaive: true,
  form: { waiveReason: '', waiveApprover: '', waiveDeadline: '' }
});

async function openWaive(c: SodConflict): Promise<void> {
  waiveModal.id = c.id;
  waiveModal.form = { waiveReason: '', waiveApprover: '', waiveDeadline: '' };
  waiveModal.allowWaive = true;
  try {
    const d = await processSodApi.sod.conflictDetail(c.id);
    waiveModal.allowWaive = Number(d.rule.allowWaive) === 1;
  } catch {
    waiveModal.allowWaive = true;
  }
  waiveModal.show = true;
}

const waiveCanSubmit = computed(() => {
  const f = waiveModal.form;
  return (
    Boolean(f.waiveApprover.trim() && f.waiveDeadline.trim()) && dayjs(f.waiveDeadline).isAfter(dayjs().startOf('day'))
  );
});

async function submitWaive(): Promise<void> {
  const f = waiveModal.form;
  if (!waiveModal.allowWaive) {
    toastError('该规则不允许豁免');
    return;
  }
  if (!f.waiveApprover.trim()) {
    toastError('审批人必填');
    return;
  }
  if (!f.waiveDeadline.trim()) {
    toastError('豁免到期日必填');
    return;
  }
  if (!dayjs(f.waiveDeadline).isAfter(dayjs().startOf('day'))) {
    toastError('豁免期限须晚于当前日期');
    return;
  }
  waiveModal.saving = true;
  try {
    await processSodApi.sod.waive(waiveModal.id, {
      waiveReason: f.waiveReason.trim(),
      waiveApprover: f.waiveApprover.trim(),
      waiveDeadline: f.waiveDeadline.trim()
    });
    toastOk('已提交豁免');
    waiveModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    waiveModal.saving = false;
  }
}

// ---------------- 导出整改清单 ----------------

function currentQuery(): ConflictQuery {
  return {
    keyword: query.keyword.trim() || undefined,
    status: query.status || undefined,
    riskLevel: query.riskLevel || undefined,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  };
}

function toCsv(list: SodConflict[]): string {
  const header = [
    '规则编码',
    '规则名称',
    '用户',
    '冲突对',
    '等级',
    '状态',
    '来源',
    '处理措施',
    '处理人',
    '豁免审批人',
    '豁免到期日',
    '备注'
  ];
  const esc = (v: string | null | undefined): string => `"${String(v || '').replace(/"/g, '""')}"`;
  const lines = list.map(c =>
    [
      c.ruleCode,
      c.ruleName,
      c.userName,
      `${c.roleA} ↔ ${c.roleB}`,
      LEVEL_MAP[c.riskLevel] || c.riskLevel,
      STATUS_MAP[c.status] || c.status,
      SOURCE_MAP[c.source] || c.source,
      c.handleMeasure,
      c.handler,
      c.waiveApprover,
      c.waiveDeadline,
      c.remark
    ]
      .map(esc)
      .join(',')
  );
  return `\uFEFF${header.map(esc).join(',')}\n${lines.join('\n')}`;
}

async function exportList(): Promise<void> {
  try {
    const list = await processSodApi.sod.exportConflicts(currentQuery());
    if (!list.length) {
      toastOk('当前筛选无待导出冲突');
      return;
    }
    const csv = toCsv(list);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SoD冲突整改清单-${dayjs().format('YYYYMMDD')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条冲突`);
  } catch (e) {
    toastError(e);
  }
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

const conflictColumns = [
  {
    title: '用户',
    key: 'user',
    width: 110,
    render: (c: SodConflict) => h('div', [h('div', c.userName), h('div', { class: 'muted' }, c.userId)])
  },
  {
    title: '冲突对',
    key: 'pair',
    minWidth: 200,
    render: (c: SodConflict) =>
      h('div', [
        h('div', `${c.roleA} ↔ ${c.roleB}`),
        c.conflictDesc ? h('div', { class: ['muted', 'desc'] }, c.conflictDesc) : null
      ])
  },
  {
    title: '规则',
    key: 'rule',
    width: 160,
    render: (c: SodConflict) => h('div', [h('div', { class: 'mono' }, c.ruleCode), h('div', c.ruleName)])
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 80,
    render: (c: SodConflict) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: levelType(c.riskLevel) },
        () => LEVEL_MAP[c.riskLevel] || c.riskLevel
      )
  },
  { title: '来源', key: 'source', width: 90, render: (c: SodConflict) => SOURCE_MAP[c.source] || c.source },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (c: SodConflict) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusType(c.status) }, () => STATUS_MAP[c.status] || c.status)
  },
  {
    title: '处置 / 豁免信息',
    key: 'handle',
    minWidth: 220,
    render: (c: SodConflict) => {
      const lines: ReturnType<typeof h>[] = [];
      if (c.handleMeasure) lines.push(h('div', [h('b', '措施：'), c.handleMeasure]));
      if (c.handler) lines.push(h('div', [h('b', '处理人：'), c.handler]));
      if (c.waiveReason) lines.push(h('div', [h('b', '豁免理由：'), c.waiveReason]));
      if (c.waiveApprover) lines.push(h('div', [h('b', '审批人：'), c.waiveApprover]));
      if (!c.handleMeasure && !c.waiveReason) lines.push(h('div', { class: 'muted' }, '待处置'));
      return h('div', { class: 'info' }, lines);
    }
  },
  { title: '豁免到期', key: 'waiveDeadline', width: 100, render: (c: SodConflict) => c.waiveDeadline || '-' },
  {
    title: '操作',
    key: 'ops',
    width: 214,
    render: (c: SodConflict) => {
      const btns: ReturnType<typeof h>[] = [];
      if (c.status === 'OPEN' || c.status === 'IGNORED') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openHandle(c) }, () => '复核处理')
        );
      }
      if (c.status === 'OPEN') {
        btns.push(h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openWaive(c) }, () => '豁免'));
      }
      btns.push(
        h(GapBConfirmButton, {
          text: '删除',
          type: 'error',
          size: 'tiny',
          title: `确认删除冲突记录「${c.ruleCode || c.id}」？仅删除当前页面内存态记录，刷新后复位。`,
          onConfirm: () => gapBDeleteConflict(c)
        })
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const logColumns = [
  {
    title: '扫描时间',
    key: 'startedAt',
    width: 150,
    render: (l: SodScanLog) => h('span', { class: 'mono' }, l.startedAt || '-')
  },
  { title: '触发人', key: 'operator', width: 100, render: (l: SodScanLog) => l.operator || '-' },
  { title: '授权数', key: 'totalGrants', width: 100 },
  { title: '角色数', key: 'scannedRoles', width: 100 },
  { title: '冲突数', key: 'conflictCount', width: 90 },
  { title: '新增', key: 'newConflictCount', width: 90 },
  { title: '耗时', key: 'cost', width: 80, render: (l: SodScanLog) => costText(l) },
  { title: '状态', key: 'status', width: 90 },
  {
    title: '备注',
    key: 'remark',
    minWidth: 160,
    render: (l: SodScanLog) => h('span', { class: 'ellipsis' }, l.remark || '-')
  }
];
</script>

<template>
  <AuditPage
    title="SoD 冲突清单"
    desc="兼任冲突扫描结果：等级 / 状态 / 处置 / 豁免跟踪；支持人工复核、限期豁免与整改清单导出"
  >
    <PageAiAdvice page-key="sod/conflict" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="用户 / 规则 / 冲突对"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 110px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm @positive-click="runScan">
        <template #trigger>
          <NButton size="small" :loading="scanning" type="warning">立即扫描</NButton>
        </template>
        确认按当前授权名册重新执行 SoD 兼任扫描？扫描将新增冲突记录并写入扫描日志。
      </NPopconfirm>
      <NButton size="small" @click="exportList">导出整改清单</NButton>
    </template>

    <div v-if="scanning" class="scan-bar">扫描中：正在按授权名册聚合岗位与权限集合，判定双侧兼任……</div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NTabs type="line" size="small">
      <NTabPane name="conflicts" :tab="`冲突清单（${total}）`">
        <div class="card">
          <NSpin :show="loading">
            <NDataTable
              class="dt"
              :columns="conflictColumns"
              :data="rows"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1200"
              :row-key="(r: SodConflict) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无冲突记录" size="small" />
              </template>
            </NDataTable>
          </NSpin>
          <div class="pager">
            <span class="muted">共 {{ total }} 条</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <span>{{ query.pageNum }} / {{ pageCount }}</span>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </div>
      </NTabPane>

      <NTabPane name="logs" tab="扫描日志">
        <div class="card">
          <NSpin :show="loading">
            <NDataTable
              class="dt"
              :columns="logColumns"
              :data="logs"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="960"
              :row-key="(r: SodScanLog) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无扫描日志" size="small" />
              </template>
            </NDataTable>
          </NSpin>
        </div>
      </NTabPane>
    </NTabs>

    <!-- 复核处理 -->
    <NModal v-model:show="handleModal.show" preset="card" title="人工复核处理" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            处理措施
            <i>*</i>
          </label>
          <NInput
            v-model:value="handleModal.form.handleMeasure"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="如：复核职责划转会计岗，制单与复核由不同人员完成"
          />
        </div>
        <div class="f-row">
          <label>
            处理人
            <i>*</i>
          </label>
          <NInput v-model:value="handleModal.form.handler" size="small" placeholder="部门-姓名" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="handleModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="handleModal.saving" @click="submitHandle">提交处理</NButton>
        </div>
      </template>
    </NModal>

    <!-- 豁免 -->
    <NModal v-model:show="waiveModal.show" preset="card" title="冲突豁免" style="width: 560px">
      <div v-if="!waiveModal.allowWaive" class="warn-box">当前规则不允许豁免，如需兼任请先调整岗位分工或增援人员。</div>
      <div class="form-grid">
        <div class="f-row span2">
          <label>豁免理由</label>
          <NInput
            v-model:value="waiveModal.form.waiveReason"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="过渡期兼任原因与风险控制措施"
          />
        </div>
        <div class="f-row">
          <label>
            审批人
            <i>*</i>
          </label>
          <NInput v-model:value="waiveModal.form.waiveApprover" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>
            豁免到期日
            <i>*</i>
          </label>
          <NInput v-model:value="waiveModal.form.waiveDeadline" size="small" placeholder="yyyy-MM-dd，须晚于今天" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="waiveModal.show = false">取消</NButton>
          <NButton
            size="small"
            type="primary"
            :loading="waiveModal.saving"
            :disabled="!waiveCanSubmit || !waiveModal.allowWaive"
            @click="submitWaive"
          >
            提交豁免
          </NButton>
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
  gap: 8px;
}
.scan-bar {
  padding: 12px 16px;
  border: 1px solid var(--pv-primary);
  border-radius: var(--pv-radius);
  color: var(--pv-primary);
  font-size: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.desc) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.info) {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.dt :deep(.ellipsis),
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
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
  gap: 8px;
  padding-top: 10px;
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
.warn-box {
  padding: 12px 16px;
  border: 1px solid var(--pv-warning);
  border-radius: var(--pv-radius-sm);
  color: var(--pv-warning);
  font-size: 12px;
  margin-bottom: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
