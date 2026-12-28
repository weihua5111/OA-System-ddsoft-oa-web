<script setup lang="ts">
// 20261225-chenweihua：SoD 规则库（FE-W01-06）。规则列表 + 互斥岗位组/权限对成对展示 + 新增/编辑/删除 + 立即扫描（进度可见、结果含冲突数与日志 id）。
// 数据流：GET/POST /audit/v1/sod/rule/**、/audit/v1/sod/scan；演示态走本地内存库。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { processSodApi } from '../api/process-sod-api';
import { errText, toastError, toastOk } from '../feedback';
import type { SodPair, SodRule, SodRuleCmd, SodRuleDetail } from '../types/process-sod';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const router = useRouter();

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const LEVEL_OPTIONS = [
  { value: 'HIGH', label: '高' },
  { value: 'MEDIUM', label: '中' },
  { value: 'LOW', label: '低' }
];
const LEVEL_MAP: Record<string, string> = Object.fromEntries(LEVEL_OPTIONS.map(o => [o.value, o.label]));
const STATUS_OPTIONS = [
  { value: 'ENABLE', label: '启用' },
  { value: 'DISABLE', label: '停用' }
];
const STATUS_MAP: Record<string, string> = Object.fromEntries(STATUS_OPTIONS.map(o => [o.value, o.label]));
const TYPE_MAP: Record<string, string> = { ROLE_GROUP: '岗位组', PRIV_PAIR: '权限对' };

const loading = ref(false);
const err = ref('');
const rows = ref<SodRule[]>([]);
const total = ref(0);
const pairsMap = reactive<Record<string, SodPair[]>>({});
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
    const page = await processSodApi.sod.rulePage({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      riskLevel: query.riskLevel || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    await fillPairs();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function fillPairs(): Promise<void> {
  await Promise.all(
    rows.value.map(async r => {
      try {
        const d: SodRuleDetail = await processSodApi.sod.ruleDetail(r.id);
        pairsMap[r.id] = d.pairs || [];
      } catch {
        pairsMap[r.id] = [];
      }
    })
  );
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

function pairLabel(p: SodPair): string {
  if (p.pairType === 'PRIV') return `${p.privA || '-'} ↔ ${p.privB || '-'}`;
  return `${p.roleA || '-'} ↔ ${p.roleB || '-'}`;
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    code: '',
    name: '',
    ruleType: 'ROLE_GROUP',
    description: '',
    riskLevel: 'MEDIUM',
    allowWaive: true,
    status: 'ENABLE'
  },
  pairs: [] as Array<{
    id: string | null;
    pairType: string;
    roleA: string;
    roleB: string;
    privA: string;
    privB: string;
    description: string;
    sort: number;
  }>
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    code: '',
    name: '',
    ruleType: 'ROLE_GROUP',
    description: '',
    riskLevel: 'MEDIUM',
    allowWaive: true,
    status: 'ENABLE'
  };
  modal.pairs = [{ id: null, pairType: 'ROLE', roleA: '', roleB: '', privA: '', privB: '', description: '', sort: 1 }];
  modal.show = true;
}

async function openEdit(r: SodRule): Promise<void> {
  modal.mode = 'edit';
  modal.id = r.id;
  modal.form = {
    code: r.code,
    name: r.name,
    ruleType: r.ruleType,
    description: r.description || '',
    riskLevel: r.riskLevel,
    allowWaive: Number(r.allowWaive) === 1,
    status: r.status
  };
  let pairs: SodPair[] = [];
  try {
    const d = await processSodApi.sod.ruleDetail(r.id);
    pairs = d.pairs || [];
  } catch {
    pairs = [];
  }
  modal.pairs = pairs.map(p => ({
    id: p.id,
    pairType: p.pairType,
    roleA: p.roleA || '',
    roleB: p.roleB || '',
    privA: p.privA || '',
    privB: p.privB || '',
    description: p.description || '',
    sort: p.sort
  }));
  if (!modal.pairs.length) {
    modal.pairs = [
      { id: null, pairType: 'ROLE', roleA: '', roleB: '', privA: '', privB: '', description: '', sort: 1 }
    ];
  }
  modal.show = true;
}

function addPair(): void {
  modal.pairs.push({
    id: null,
    pairType: 'ROLE',
    roleA: '',
    roleB: '',
    privA: '',
    privB: '',
    description: '',
    sort: modal.pairs.length + 1
  });
}

function removePair(idx: number): void {
  modal.pairs.splice(idx, 1);
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写规则名称');
    return;
  }
  if (!modal.pairs.length) {
    toastError('请至少配置一条互斥对');
    return;
  }
  for (let i = 0; i < modal.pairs.length; i += 1) {
    const p = modal.pairs[i];
    if (p.pairType === 'ROLE') {
      if (!p.roleA.trim() || !p.roleB.trim()) {
        toastError(`第 ${i + 1} 条岗位互斥对必须填写岗位 A 与岗位 B`);
        return;
      }
      if (p.roleA.trim() === p.roleB.trim()) {
        toastError(`第 ${i + 1} 条互斥对的两个岗位不能相同`);
        return;
      }
    } else if (!p.privA.trim() || !p.privB.trim()) {
      toastError(`第 ${i + 1} 条权限互斥对必须填写权限 A 与权限 B`);
      return;
    }
  }
  const cmd: SodRuleCmd = {
    code: f.code.trim(),
    name: f.name.trim(),
    ruleType: f.ruleType,
    description: f.description.trim() || null,
    riskLevel: f.riskLevel,
    allowWaive: f.allowWaive ? 1 : 0,
    status: f.status,
    pairs: modal.pairs.map((p, i) => ({
      id: p.id,
      pairType: p.pairType,
      roleA: p.pairType === 'ROLE' ? p.roleA : null,
      roleB: p.pairType === 'ROLE' ? p.roleB : null,
      privA: p.pairType === 'PRIV' ? p.privA : null,
      privB: p.pairType === 'PRIV' ? p.privB : null,
      description: p.description || null,
      sort: p.sort || i + 1
    }))
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await processSodApi.sod.createRule(cmd);
      toastOk('规则已创建');
    } else {
      await processSodApi.sod.updateRule(modal.id, cmd);
      toastOk('规则已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// r3：台账批量勾选状态（须在 remove 前声明；只删选中，被引用守卫拒绝时逐条回报）
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);

async function remove(r: SodRule): Promise<void> {
  try {
    await processSodApi.sod.removeRule(r.id);
    checkedKeys.value = checkedKeys.value.filter(k => k !== r.id);
    toastOk('已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function onCheck(keys: Array<string | number>): void {
  checkedKeys.value = keys.map(String);
}
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchDeleting.value) return;
  batchDeleting.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => processSodApi.sod.removeRule(id)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) {
      toastError(`批量删除完成：${ids.length - failed} 条成功，${failed} 条被守卫拒绝（可能被冲突或授权引用）`);
    } else {
      toastOk(`已删除选中的 ${ids.length} 条规则`);
    }
    checkedKeys.value = [];
    await load();
  } finally {
    batchDeleting.value = false;
  }
}

// ---------------- 立即扫描 ----------------

const scanning = ref(false);
const scanResult = reactive({
  show: false,
  conflictCount: 0,
  newConflictCount: 0,
  logId: '',
  startedAt: '',
  finishedAt: ''
});

async function runScan(): Promise<void> {
  scanning.value = true;
  try {
    const res = await processSodApi.sod.scan();
    scanResult.conflictCount = res.conflictCount;
    scanResult.newConflictCount = res.newConflictCount;
    scanResult.logId = res.log.id;
    scanResult.startedAt = res.log.startedAt || '';
    scanResult.finishedAt = res.log.finishedAt || '';
    scanResult.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    scanning.value = false;
  }
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

/** 按当前筛选条件导出全量规则台账 CSV（含互斥对） */
async function exportRules(): Promise<void> {
  try {
    const page = await processSodApi.sod.rulePage({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      riskLevel: query.riskLevel || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无规则可导出');
      return;
    }
    const header = ['规则编码', '规则名称', '类型', '风险等级', '允许豁免', '状态', '互斥对', '规则说明'];
    const lines = await Promise.all(
      list.map(async r => {
        let pairs: SodPair[] = [];
        try {
          const d = await processSodApi.sod.ruleDetail(r.id);
          pairs = d.pairs || [];
        } catch {
          pairs = [];
        }
        return [
          r.code,
          r.name,
          TYPE_MAP[r.ruleType] || r.ruleType,
          LEVEL_MAP[r.riskLevel] || r.riskLevel,
          Number(r.allowWaive) === 1 ? '允许' : '不允许',
          STATUS_MAP[r.status] || r.status,
          pairs.map(pairLabel).join('；'),
          r.description || ''
        ]
          .map(csvCell)
          .join(',');
      })
    );
    downloadBlob(
      `SoD规则台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 条规则（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

const columns: DataTableColumns<SodRule> = [
  { type: 'selection', width: 40, fixed: 'left' },
  { title: '规则编码', key: 'code', width: 120, render: (r: SodRule) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'name',
    minWidth: 180,
    render: (r: SodRule) =>
      h('div', [h('div', { class: 'rule-name' }, r.name), h('div', { class: 'rule-desc' }, r.description || '-')])
  },
  { title: '类型', key: 'ruleType', width: 90, render: (r: SodRule) => TYPE_MAP[r.ruleType] || r.ruleType },
  {
    title: '互斥岗位 / 权限对',
    key: 'pairs',
    minWidth: 220,
    render: (r: SodRule) => {
      const pairs = pairsMap[r.id] || [];
      if (!pairs.length) return h('span', { class: 'muted' }, '未配置互斥对');
      return h(
        'div',
        { class: 'pair-list' },
        pairs.map(p => h(NTag, { size: 'tiny', bordered: false, class: 'pair-tag' }, () => pairLabel(p)))
      );
    }
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 80,
    render: (r: SodRule) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: levelType(r.riskLevel) },
        () => LEVEL_MAP[r.riskLevel] || r.riskLevel
      )
  },
  {
    title: '允许豁免',
    key: 'allowWaive',
    width: 90,
    render: (r: SodRule) => (Number(r.allowWaive) === 1 ? '允许' : '不允许')
  },
  { title: '状态', key: 'status', width: 80, render: (r: SodRule) => STATUS_MAP[r.status] || r.status },
  {
    title: '操作',
    key: 'ops',
    width: 160,
    render: (r: SodRule) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除规则「${r.name}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="SoD 规则库"
    desc="职责分离规则：互斥岗位组 / 权限对、风险等级、豁免策略；可基于授权名册立即扫描兼任冲突"
  >
    <PageAiAdvice page-key="sod/rule" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编码 / 规则名称 / 说明"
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
      <NButton size="small" @click="exportRules">导出规则（CSV）</NButton>
      <NButton size="small" :loading="scanning" type="warning" @click="runScan">立即扫描</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :disabled="!checkedKeys.length" :loading="batchDeleting">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 条规则？被冲突或授权引用的规则将被守卫拒绝。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增规则</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1060"
          :row-key="(r: SodRule) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheck"
        >
          <template #empty>
            <NEmpty description="暂无规则数据" size="small" />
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

    <!-- 扫描结果 -->
    <NModal v-model:show="scanResult.show" preset="card" title="SoD 扫描结果" style="width: 520px">
      <div class="scan-result">
        <div class="scan-row">
          <span class="muted">冲突总数</span>
          <b>{{ scanResult.conflictCount }}</b>
        </div>
        <div class="scan-row">
          <span class="muted">本次新增冲突</span>
          <b>{{ scanResult.newConflictCount }}</b>
        </div>
        <div class="scan-row">
          <span class="muted">扫描日志</span>
          <span class="mono">{{ scanResult.logId }}</span>
        </div>
        <div class="scan-row">
          <span class="muted">开始 / 完成</span>
          <span>{{ scanResult.startedAt }} → {{ scanResult.finishedAt }}</span>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="scanResult.show = false">关闭</NButton>
          <NButton
            size="small"
            type="primary"
            @click="
              scanResult.show = false;
              router.push('/audit/sod/conflict');
            "
          >
            查看冲突列表
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增 SoD 规则' : '编辑 SoD 规则'"
      style="width: 760px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>规则编码</label>
          <NInput v-model:value="modal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>
            规则名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>规则类型</label>
          <NSelect
            v-model:value="modal.form.ruleType"
            size="small"
            :options="[
              { value: 'ROLE_GROUP', label: '岗位组' },
              { value: 'PRIV_PAIR', label: '权限对' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="modal.form.riskLevel" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>允许豁免</label>
          <NSwitch v-model:value="modal.form.allowWaive" size="small" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="modal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>规则说明</label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="2" />
        </div>
      </div>

      <div class="pane-head">
        <span class="muted">互斥对（{{ modal.pairs.length }}）</span>
        <NButton size="tiny" type="primary" @click="addPair">新增互斥对</NButton>
      </div>
      <div v-for="(p, idx) in modal.pairs" :key="idx" class="pair-form">
        <div class="pair-form-head">
          <span>互斥对 {{ idx + 1 }}</span>
          <NButton text type="error" size="tiny" @click="removePair(idx)">删除</NButton>
        </div>
        <div class="pair-form-grid">
          <NSelect
            v-model:value="p.pairType"
            size="small"
            :options="[
              { value: 'ROLE', label: '岗位' },
              { value: 'PRIV', label: '权限' }
            ]"
          />
          <NInput v-if="p.pairType === 'ROLE'" v-model:value="p.roleA" size="small" placeholder="岗位 A" />
          <NInput v-if="p.pairType === 'ROLE'" v-model:value="p.roleB" size="small" placeholder="岗位 B" />
          <NInput v-if="p.pairType === 'PRIV'" v-model:value="p.privA" size="small" placeholder="权限 A" />
          <NInput v-if="p.pairType === 'PRIV'" v-model:value="p.privB" size="small" placeholder="权限 B" />
          <NInput v-model:value="p.description" size="small" placeholder="互斥说明" />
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
  gap: 8px;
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
.dt :deep(.rule-name) {
  color: var(--pv-text);
  margin-bottom: 2px;
}
.dt :deep(.rule-desc) {
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.pair-list) {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dt :deep(.pair-tag) {
  margin-right: 4px;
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
.scan-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 12px;
}
.scan-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  grid-template-columns: 96px minmax(0, 1fr);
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
.pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 12px;
}
.pair-form {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 12px 16px;
  margin-bottom: 12px;
}
.pair-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 8px;
}
.pair-form-grid {
  display: grid;
  grid-template-columns: 120px repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
