<script setup lang="ts">
// 20261225-chenweihua：FE-W13-03 合同采购审计。
// 合同台账筛选（类型 / 风险等级 / 状态 / 关键词）+ 事前预审（通过 / 附条件 / 不通过）+ 倒签识别（签订晚于履约开始则标红）；详情抽屉。
// 数据出口：specialCoreApi.contract。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialCoreApi, specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields, useBatchSelection } from '../demo/ext/depth-C10';
import {
  CONTRACT_STATUS_MAP,
  CONTRACT_STATUS_OPTIONS,
  CONTRACT_TYPE_MAP,
  CONTRACT_TYPE_OPTIONS,
  type ContractAudit,
  type ContractStatus,
  type ContractType,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS,
  type RiskLevel
} from '../demo/ext/special-core';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialContract' });

const trails = createTraceMap();

const loading = ref(false);
const err = ref('');
const rows = ref<ContractAudit[]>([]);

const query = reactive({
  type: null as ContractType | null,
  riskLevel: null as RiskLevel | null,
  status: null as ContractStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.type && i.type !== query.type) return false;
    if (query.riskLevel && i.riskLevel !== query.riskLevel) return false;
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.name, i.code, i.counterparty, i.reviewer].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  high: rows.value.filter(i => i.riskLevel === 'HIGH').length,
  backSign: rows.value.filter(i => i.backSignDays > 0).length,
  precheck: rows.value.filter(i => i.status === 'PRECHECK').length
}));

function riskTagType(level: RiskLevel): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function statusTagType(status: ContractStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (status === 'PASSED') return 'success';
  if (status === 'CONDITIONAL') return 'warning';
  if (status === 'REJECTED') return 'error';
  if (status === 'PRECHECK') return 'info';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialCoreApi.contract.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.type = null;
  query.riskLevel = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as ContractAudit | null });

async function openDetail(item: ContractAudit): Promise<void> {
  try {
    detail.item = await specialCoreApi.contract.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 预审意见 ----------------

const opinionModal = reactive({
  show: false,
  saving: false,
  item: null as ContractAudit | null,
  form: { status: 'CONDITIONAL' as ContractStatus, opinion: '' }
});

function openOpinion(item: ContractAudit): void {
  opinionModal.item = item;
  opinionModal.form = { status: item.status === 'PRECHECK' ? 'CONDITIONAL' : item.status, opinion: item.opinion };
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!opinionModal.item) return;
  if (
    (opinionModal.form.status === 'REJECTED' || opinionModal.form.status === 'CONDITIONAL') &&
    !opinionModal.form.opinion.trim()
  ) {
    toastError('退回或附条件通过时必须填写预审意见');
    return;
  }
  opinionModal.saving = true;
  try {
    await specialCoreApi.contract.opinion(opinionModal.item.id, opinionModal.form.status, opinionModal.form.opinion);
    trails.push(opinionModal.item.id, '出具预审意见', {
      note: `${CONTRACT_STATUS_MAP[opinionModal.form.status]}：${opinionModal.form.opinion || '无'}`
    });
    toastOk('预审意见已保存');
    opinionModal.show = false;
    await load();
    if (detail.show && detail.item?.id === opinionModal.item.id) {
      detail.item = await specialCoreApi.contract.detail(opinionModal.item.id);
    }
  } catch (e) {
    toastError(e);
  } finally {
    opinionModal.saving = false;
  }
}

// ---------------- 合同台账新增 / 编辑 / 删除 / 导出 ----------------

const formModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    code: '',
    name: '',
    type: 'PURCHASE' as ContractType,
    riskLevel: 'MID' as RiskLevel,
    signDate: null as string | null,
    performStartDate: null as string | null,
    backSignDays: 0,
    amountWan: 0,
    counterparty: '',
    reviewer: '',
    summary: ''
  }
});

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = {
    code: '',
    name: '',
    type: 'PURCHASE',
    riskLevel: 'MID',
    signDate: null,
    performStartDate: null,
    backSignDays: 0,
    amountWan: 0,
    counterparty: '',
    reviewer: '',
    summary: ''
  };
  formModal.show = true;
}

function openEdit(r: ContractAudit): void {
  formModal.editingId = r.id;
  formModal.form = {
    code: r.code,
    name: r.name,
    type: r.type,
    riskLevel: r.riskLevel,
    signDate: r.signDate,
    performStartDate: r.performStartDate,
    backSignDays: r.backSignDays,
    amountWan: r.amountWan,
    counterparty: r.counterparty,
    reviewer: r.reviewer,
    summary: r.summary
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  const msg = requireFields([
    { label: '合同名称', value: f.name },
    { label: '相对方', value: f.counterparty },
    { label: '签订日期', value: f.signDate }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (Number(f.amountWan) < 0 || Number(f.backSignDays) < 0) {
    toastError('金额与倒签天数不能为负数');
    return;
  }
  formModal.saving = true;
  try {
    const payload = { ...f, signDate: f.signDate!, performStartDate: f.performStartDate || f.signDate! };
    if (formModal.editingId) {
      await c10SpecialCoreApi.contract.update(formModal.editingId, payload);
      trails.push(formModal.editingId, '编辑合同台账', { note: f.name });
      toastOk('合同台账已更新');
    } else {
      const id = await c10SpecialCoreApi.contract.create(payload);
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增合同台账', note: f.name }]);
      toastOk('合同台账已创建（演示内存态，刷新复位）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(r: ContractAudit): Promise<void> {
  try {
    await c10SpecialCoreApi.contract.remove(r.id);
    toastOk(`合同 ${r.code} 已删除（演示内存态）`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const { checkedRowKeys, batchDeleting, checkedCount, onCheckedChange, batchRemove } =
  useBatchSelection<ContractAudit>();

async function batchRemoveRows(): Promise<void> {
  const { success, failed } = await batchRemove(rows.value, r => c10SpecialCoreApi.contract.remove(r.id));
  await load();
  if (failed) toastError(`批量删除完成：成功 ${success} 条，失败 ${failed} 条（已预审通过的合同按业务规则禁删）`);
  else if (success) toastOk(`已批量删除 ${success} 条合同（演示内存态）`);
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `合同采购审计台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '合同名称', key: 'name' },
      { title: '类型', render: (r: ContractAudit) => CONTRACT_TYPE_MAP[r.type] },
      { title: '风险', render: (r: ContractAudit) => RISK_LEVEL_MAP[r.riskLevel] },
      { title: '相对方', key: 'counterparty' },
      { title: '签订日期', key: 'signDate' },
      { title: '履约开始', key: 'performStartDate' },
      { title: '倒签天数', key: 'backSignDays' },
      { title: '金额(万元)', key: 'amountWan' },
      { title: '状态', render: (r: ContractAudit) => CONTRACT_STATUS_MAP[r.status] },
      { title: '经办人', key: 'reviewer' },
      { title: '预审意见', key: 'opinion' }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 条合同（CSV）`);
}

const contractColumns = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 120, render: (r: ContractAudit) => h('span', { class: 'mono' }, r.code) },
  {
    title: '合同名称 / 对方',
    key: 'name',
    minWidth: 200,
    render: (r: ContractAudit) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.counterparty)
      ])
  },
  { title: '类型', key: 'type', width: 100, render: (r: ContractAudit) => CONTRACT_TYPE_MAP[r.type] },
  {
    title: '风险',
    key: 'riskLevel',
    width: 90,
    render: (r: ContractAudit) =>
      h(NTag, { size: 'small', bordered: false, type: riskTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '签订 / 履约开始',
    key: 'signDate',
    width: 180,
    render: (r: ContractAudit) => h('span', { class: 'nowrap' }, `${r.signDate} / ${r.performStartDate}`)
  },
  {
    title: '倒签',
    key: 'backSignDays',
    width: 120,
    render: (r: ContractAudit) =>
      r.backSignDays > 0
        ? h(NTag, { size: 'small', bordered: false, type: 'error' }, () => `倒签 ${r.backSignDays} 天`)
        : h('span', { class: 'muted' }, '—')
  },
  {
    title: '金额（万元）',
    key: 'amountWan',
    width: 120,
    render: (r: ContractAudit) => h('span', { class: 'nowrap num' }, r.amountWan.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ContractAudit) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => CONTRACT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (r: ContractAudit) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openOpinion(r) }, () => '预审'),
        r.status !== 'PASSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        r.status !== 'PASSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除合同 ${r.code}？仅作用于演示内存态。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="合同采购审计" desc="合同事前预审、风险分级与倒签事项识别核查">
    <PageAiAdvice page-key="special/contract" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="合同类型"
          clearable
          :options="CONTRACT_TYPE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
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
          placeholder="预审状态"
          clearable
          :options="CONTRACT_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="合同名 / 编号 / 对方单位"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveRows">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedCount" :loading="batchDeleting">
            批量删除{{ checkedCount ? `（${checkedCount}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedCount }} 条合同？已预审通过的合同会被业务规则拦截，此操作仅作用于演示内存态。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增合同</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">合同台账</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.high }}</span>
        <span class="kpi-label">高风险合同</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.backSign }}</span>
        <span class="kpi-label">倒签合同</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.precheck }}</span>
        <span class="kpi-label">预审中</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="contractColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ContractAudit) => r.id"
          :checked-row-keys="checkedRowKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无合同台账，可新增合同采购审计记录" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增合同</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="riskTagType(detail.item.riskLevel)">
              {{ RISK_LEVEL_MAP[detail.item.riskLevel] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ CONTRACT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div v-if="detail.item.backSignDays > 0" class="warn-banner">
          倒签识别：签订日期晚于履约开始日期 {{ detail.item.backSignDays }} 天，需补充履约前置审批依据。
        </div>

        <div class="d-grid">
          <div>
            <label>合同类型</label>
            {{ CONTRACT_TYPE_MAP[detail.item.type] }}
          </div>
          <div>
            <label>金额（万元）</label>
            {{ detail.item.amountWan.toLocaleString() }}
          </div>
          <div>
            <label>对方单位</label>
            {{ detail.item.counterparty }}
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>签订日期</label>
            {{ detail.item.signDate }}
          </div>
          <div>
            <label>履约开始</label>
            {{ detail.item.performStartDate }}
          </div>
          <div>
            <label>经办人</label>
            {{ detail.item.reviewer }}
          </div>
        </div>
        <div class="d-block">
          <label>合同摘要</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <label>预审意见</label>
          <p>{{ detail.item.opinion || '暂未出具预审意见' }}</p>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="warning" @click="openOpinion(detail.item!)">预审意见</NButton>
            <NButton v-if="detail.item.status !== 'PASSED'" size="small" type="primary" @click="openEdit(detail.item!)">
              编辑
            </NButton>
            <NPopconfirm
              v-if="detail.item.status !== 'PASSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeRow(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该合同？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑合同台账' : '新增合同'"
      style="width: 680px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>合同编号</label>
          <NInput v-model:value="formModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>经办人</label>
          <NInput v-model:value="formModal.form.reviewer" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            合同名称
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.name" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            相对方
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.counterparty" size="small" />
        </div>
        <div class="f-row">
          <label>合同类型</label>
          <NSelect v-model:value="formModal.form.type" size="small" :options="CONTRACT_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="formModal.form.riskLevel" size="small" :options="RISK_LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            签订日期
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="formModal.form.signDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>履约开始</label>
          <NDatePicker
            v-model:formatted-value="formModal.form.performStartDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>金额(万元)</label>
          <NInputNumber v-model:value="formModal.form.amountWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>倒签天数</label>
          <NInputNumber v-model:value="formModal.form.backSignDays" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>合同摘要</label>
          <NInput v-model:value="formModal.form.summary" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="opinionModal.show" preset="card" :style="{ width: '520px' }" title="合同预审意见">
      <div class="form-grid">
        <div class="f-row span2">
          <label>预审结论</label>
          <NSelect
            v-model:value="opinionModal.form.status"
            size="small"
            :options="CONTRACT_STATUS_OPTIONS.filter(o => o.value !== 'PRECHECK')"
          />
        </div>
        <div class="f-row span2">
          <label>审查意见</label>
          <NInput
            v-model:value="opinionModal.form.opinion"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="条款风险、补充材料或整改要求"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="opinionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="opinionModal.saving" @click="submitOpinion">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/contract" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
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
  border-bottom: 1px solid var(--pv-border-soft);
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
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.muted) {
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
.warn-banner {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
</style>
