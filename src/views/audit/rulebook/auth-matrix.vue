<script setup lang="ts">
// 20261225-chenweihua：FE-W27-03 授权审批矩阵。
// 事项 × 金额区间 × 审批层级链；内存校验区间重叠 / 缺口并在提示条列出；新增 / 编辑弹窗；按金额试算审批链；领域 / 关键词筛选。
// 数据出口：rulebookApi.auth。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { rulebookApi } from '../api/rulebook-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  applyOverlay,
  exportRowsCsv,
  overlayRemove,
  useC11BatchDelete
} from '../demo/ext/depth-C11';
import type { AuthMatrixRow, AuthViolation, RulebookDomain } from '../demo/ext/rulebook-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditRulebookAuthMatrix' });

const OV_KEY = 'c11-rb-auth';

const loading = ref(false);
const err = ref('');
const rows = ref<AuthMatrixRow[]>([]);
const domains = ref<RulebookDomain[]>([]);
const violations = ref<AuthViolation[]>([]);

const query = reactive({ domainId: null as string | null, keyword: '' });

const domainOptions = computed(() => domains.value.map(d => ({ label: `${d.code} ${d.name}`, value: d.id })));

const filtered = computed(() =>
  rows.value.filter(a => {
    if (query.domainId && a.domainId !== query.domainId) return false;
    const text = query.keyword.trim().toLowerCase();
    if (
      text &&
      ![a.code, a.name, a.initiatorRole, a.finalApprover, a.domainName].some(v => v.toLowerCase().includes(text))
    )
      return false;
    return true;
  })
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [a, d, v] = await Promise.all([
      rulebookApi.auth.list({}),
      rulebookApi.domain.page({ pageSize: 500 }),
      rulebookApi.auth.validate()
    ]);
    rows.value = applyOverlay(OV_KEY, a);
    domains.value = d.rows || [];
    violations.value = v;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    domainId: '',
    amountMin: 0,
    amountMax: 0,
    initiatorRole: '',
    chainText: '',
    finalApprover: '',
    filingReq: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    domainId: domains.value[0]?.id || '',
    amountMin: 0,
    amountMax: 0,
    initiatorRole: '',
    chainText: '',
    finalApprover: '',
    filingReq: ''
  };
  modal.show = true;
}

function openEdit(row: AuthMatrixRow): void {
  modal.mode = 'edit';
  modal.id = row.id;
  modal.form = {
    name: row.name,
    domainId: row.domainId,
    amountMin: row.amountMin,
    amountMax: row.amountMax,
    initiatorRole: row.initiatorRole,
    chainText: row.approverChain.join('\n'),
    finalApprover: row.finalApprover,
    filingReq: row.filingReq
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写事项名称');
    return;
  }
  const chain = f.chainText
    .split(/[\n,，]/)
    .map(s => s.trim())
    .filter(Boolean);
  if (!chain.length) {
    toastError('请填写审批层级链（每行一个节点角色）');
    return;
  }
  modal.saving = true;
  try {
    const cmd = {
      name: f.name.trim(),
      domainId: f.domainId,
      amountMin: Number(f.amountMin) || 0,
      amountMax: Number(f.amountMax) || 0,
      initiatorRole: f.initiatorRole.trim() || '经办人',
      approverChain: chain,
      finalApprover: f.finalApprover.trim() || chain[chain.length - 1],
      filingReq: f.filingReq.trim()
    };
    if (modal.mode === 'create') {
      await rulebookApi.auth.create(cmd);
      toastOk('授权事项已创建');
    } else {
      await rulebookApi.auth.update(modal.id, cmd);
      toastOk('授权事项已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 试算审批链 ----------------

const trial = reactive({
  keyword: '',
  amount: null as number | null,
  result: null as { row: AuthMatrixRow; chain: string[] } | null,
  error: ''
});

async function runTrial(): Promise<void> {
  trial.error = '';
  trial.result = null;
  try {
    trial.result = await rulebookApi.auth.trial(trial.keyword, Number(trial.amount));
  } catch (e) {
    trial.error = errText(e, '未匹配到授权事项');
  }
}

async function removeRow(row: AuthMatrixRow): Promise<void> {
  overlayRemove(OV_KEY, row.id, { action: '删除授权事项', detail: row.name });
  toastOk('已删除（演示内存态，刷新还原）');
  await load();
}

const { checkedKeys, onCheckedRowKeys, removeChecked } = useC11BatchDelete({
  ovKey: OV_KEY,
  action: '批量删除授权事项',
  label: '授权事项',
  rows: () => filtered.value,
  reload: load
});

function exportCsv(): void {
  const data = filtered.value;
  const columns: C11ExportColumn<AuthMatrixRow>[] = [
    { title: '编号', key: 'code' },
    { title: '事项', key: 'name' },
    { title: '所属领域', key: 'domainName' },
    { title: '金额下限', key: 'amountMin' },
    { title: '金额上限', key: 'amountMax' },
    { title: '发起角色', key: 'initiatorRole' },
    { title: '审批层级链', format: r => r.approverChain.join(' → ') },
    { title: '最终审批人', key: 'finalApprover' },
    { title: '备案要求', key: 'filingReq' }
  ];
  exportRowsCsv({ fileBase: '授权审批矩阵', title: '授权审批矩阵（当前筛选全量）', columns, rows: data });
  toastOk(`已导出 ${data.length} 条授权事项（CSV）`);
}

onMounted(load);

const columns = [
  { type: 'selection' as const },
  { title: '事项编号', key: 'code', width: 110, render: (a: AuthMatrixRow) => h('span', { class: 'mono' }, a.code) },
  {
    title: '事项',
    key: 'name',
    minWidth: 160,
    render: (a: AuthMatrixRow) => h('span', { class: 'cell-name' }, a.name)
  },
  {
    title: '金额区间（元）',
    key: 'amount',
    width: 170,
    render: (a: AuthMatrixRow) => h('span', { class: 'num' }, `${a.amountMin} - ${a.amountMax}`)
  },
  { title: '发起角色', key: 'initiatorRole', width: 120 },
  {
    title: '审批层级链',
    key: 'chain',
    minWidth: 220,
    render: (a: AuthMatrixRow) => h('span', { class: 'chain' }, a.approverChain.join(' → '))
  },
  { title: '最终审批人', key: 'finalApprover', width: 120 },
  {
    title: '备案要求',
    key: 'filingReq',
    minWidth: 140,
    render: (a: AuthMatrixRow) => h('span', { class: 'cell-sub' }, a.filingReq || '—')
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (a: AuthMatrixRow) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(a) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除授权事项「${a.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="授权审批矩阵"
    desc="按事项与金额区间定义审批层级链、最终审批人与备案要求；区间重叠或缺口在提示条列出，可按金额试算应走审批链"
  >
    <PageAiAdvice page-key="rulebook/auth-matrix" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domainId"
          size="small"
          placeholder="所属领域"
          clearable
          :options="domainOptions"
          style="width: 220px"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="事项 / 角色 / 审批人"
          clearable
          style="width: 220px"
        />
      </AuditFilterBar>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增授权事项</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="区间完整性校验">
        <div v-if="violations.length" class="violation-box">
          <div class="violation-title">发现 {{ violations.length }} 项区间问题：</div>
          <div v-for="v in violations" :key="v.code" class="violation-item">
            <NTag size="small" :bordered="false" type="error">{{ v.code }}</NTag>
            <span class="v-name">{{ v.name }}</span>
            <span>{{ v.message }}</span>
          </div>
        </div>
        <div v-else class="ok-box">各事项金额区间均从 0 起连续覆盖、无重叠，授权区间完整。</div>
      </PanelCard>

      <PanelCard title="按金额试算审批链">
        <div class="trial-row">
          <NInput
            v-model:value="trial.keyword"
            size="small"
            placeholder="事项名称 / 编号 / 领域"
            style="width: 240px"
          />
          <NInput
            :value="inputText(trial.amount)"
            size="small"
            :type="numberInputType"
            placeholder="金额（元）"
            style="width: 160px"
            @update:value="(v: string) => setInputValue(trial, 'amount', v)"
          />
          <NButton size="small" type="primary" @click="runTrial">试算审批链</NButton>
        </div>
        <div v-if="trial.error" class="trial-error">{{ trial.error }}</div>
        <div v-if="trial.result" class="trial-result">
          <div class="trial-line">
            <label>匹配事项</label>
            <span class="mono">{{ trial.result.row.code }}</span>
            <span>{{ trial.result.row.name }}</span>
          </div>
          <div class="trial-line">
            <label>审批层级链</label>
            <span class="chain">{{ trial.result.chain.join(' → ') }}</span>
          </div>
          <div class="trial-line">
            <label>最终审批人</label>
            <span>{{ trial.result.row.finalApprover }}</span>
          </div>
          <div class="trial-line">
            <label>备案要求</label>
            <span>{{ trial.result.row.filingReq || '无' }}</span>
          </div>
        </div>
      </PanelCard>

      <PanelCard title="授权事项清单">
        <template #extra>
          <NPopconfirm @positive-click="removeChecked">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }}）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 条授权事项？仅删除选中记录，演示态刷新后还原。
          </NPopconfirm>
        </template>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(a: AuthMatrixRow) => a.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无授权事项" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 新增 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :style="{ width: '560px' }"
      :title="modal.mode === 'create' ? '新增授权事项' : '编辑授权事项'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            事项名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>所属领域</label>
          <NSelect v-model:value="modal.form.domainId" size="small" :options="domainOptions" />
        </div>
        <div class="f-row">
          <label>发起角色</label>
          <NInput v-model:value="modal.form.initiatorRole" size="small" />
        </div>
        <div class="f-row">
          <label>金额下限（元）</label>
          <NInput
            :value="inputText(modal.form.amountMin)"
            :type="numberInputType"
            size="small"
            @update:value="(v: string) => setInputValue(modal.form, 'amountMin', v)"
          />
        </div>
        <div class="f-row">
          <label>金额上限（元）</label>
          <NInput
            :value="inputText(modal.form.amountMax)"
            :type="numberInputType"
            size="small"
            @update:value="(v: string) => setInputValue(modal.form, 'amountMax', v)"
          />
        </div>
        <div class="f-row span2">
          <label>
            审批层级链
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.chainText"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="每行一个节点角色，如：部门负责人、财务经理、分管领导"
          />
        </div>
        <div class="f-row">
          <label>最终审批人</label>
          <NInput v-model:value="modal.form.finalApprover" size="small" />
        </div>
        <div class="f-row span2">
          <label>备案要求</label>
          <NInput v-model:value="modal.form.filingReq" size="small" />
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
.violation-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.violation-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-error);
}
.violation-item {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--pv-text-2);
}
.v-name {
  font-weight: 600;
  color: var(--pv-text);
}
.ok-box {
  font-size: 12px;
  color: var(--pv-success);
}
.trial-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.trial-error {
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-error);
}
.trial-result {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trial-line {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text);
}
.trial-line label {
  flex: 0 0 76px;
  color: var(--pv-muted);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.chain,
.dt :deep(.chain) {
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.cell-name,
.dt :deep(.cell-name) {
  color: var(--pv-text);
  font-weight: 500;
}
.cell-sub,
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
</style>
