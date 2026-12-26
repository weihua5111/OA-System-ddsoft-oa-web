<script setup lang="ts">
// 20261115-chenweihua：退出资产回收面板（按案件登记/启动/确认回收/核销，结清率实时汇总）。
// 依赖：demo/exit（回收状态机与核销留痕口径在数据层）；被依赖：exit.vue 回收页签。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type RecoveryItem,
  type RecoveryType,
  addRecovery,
  compareRecoveries,
  exitOf,
  exitStatusLabel,
  isRecoverySettled,
  partnerName,
  recoverItem,
  recoveryItemsOf,
  recoveryStatusLabel,
  recoveryStatusTagType,
  recoveryTypeLabel,
  startRecovery,
  writeOffItem,
  xdb
} from '../demo/exit';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

defineOptions({ name: 'PvExitRecovery' });

// 案件选择（默认首个执行中案件）
const caseOptions = computed(() =>
  xdb.cases.map(c => ({
    label: `${c.exitNo} · ${partnerName(c.partnerId)}（${exitStatusLabel[c.status]}）`,
    value: c.id
  }))
);
const defaultCase =
  xdb.cases.find(c => c.status === 'executing') ?? xdb.cases.find(c => c.status === 'approved') ?? xdb.cases[0];
const caseId = ref<string>(defaultCase?.id ?? '');
const currentCase = computed(() => exitOf(caseId.value));
const items = computed(() => recoveryItemsOf(caseId.value).slice().sort(compareRecoveries));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => items.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
const settledCount = computed(() => items.value.filter(isRecoverySettled).length);
const openAmount = computed(() => items.value.filter(r => !isRecoverySettled(r)).reduce((s, r) => s + r.amount, 0));
const settledRate = computed(() =>
  items.value.length ? Math.round((settledCount.value / items.value.length) * 100) : 0
);
const canEdit = computed(() =>
  Boolean(currentCase.value && ['approved', 'executing'].includes(currentCase.value.status))
);

// 表格
type HandleMode = 'start' | 'recover' | 'writeoff';
function renderActions(r: RecoveryItem) {
  const btns = [];
  if (r.status === 'pending') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openHandle('start', r) },
        { default: () => '启动回收' }
      )
    );
  }
  if (r.status === 'processing') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => openHandle('recover', r) },
        { default: () => '确认回收' }
      )
    );
  }
  if (r.status === 'pending' || r.status === 'processing') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'warning', onClick: () => openHandle('writeoff', r) },
        { default: () => '核销' }
      )
    );
  }
  if (!btns.length) return h('span', { class: 'muted' }, '—');
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<RecoveryItem> = [
  {
    title: '回收项',
    key: 'name',
    minWidth: 180,
    render: r => h('div', [h('div', r.name), h('div', { class: 't-sub' }, recoveryTypeLabel[r.type])])
  },
  { title: '数量', key: 'quantity', width: 70, render: r => h('span', { class: 'num' }, r.quantity) },
  { title: '金额(万)', key: 'amount', width: 90, render: r => h('span', { class: 'num' }, r.amount) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r =>
      h(
        NTag,
        { size: 'small', type: recoveryStatusTagType[r.status], bordered: false },
        () => recoveryStatusLabel[r.status]
      )
  },
  { title: '负责人', key: 'handler', width: 90, render: r => r.handler ?? h('span', { class: 'muted' }, '—') },
  { title: '结清日期', key: 'settledAt', width: 110, render: r => h('span', { class: 'num' }, r.settledAt ?? '—') },
  { title: '说明', key: 'note', minWidth: 160, render: r => r.note ?? h('span', { class: 'muted' }, '—') },
  { title: '操作', key: 'actions', width: 150, fixed: 'right', render: renderActions }
];

// 新增登记弹窗
const addShow = ref(false);
const addForm = ref({
  type: 'inventory' as RecoveryType,
  name: '',
  quantity: 1 as number | null,
  amount: 0 as number | null,
  note: ''
});
const typeOptions = Object.entries(recoveryTypeLabel).map(([value, label]) => ({ label, value }));
const modalStyle = { width: '520px' };
function openAdd(): void {
  addForm.value = { type: 'inventory', name: '', quantity: 1, amount: 0, note: '' };
  addShow.value = true;
}
function submitAdd(): void {
  const f = addForm.value;
  const ok = addRecovery({
    exitId: caseId.value,
    type: f.type,
    name: f.name,
    quantity: f.quantity ?? 0,
    amount: f.amount ?? -1,
    note: f.note
  });
  if (ok) addShow.value = false;
}

// 处理弹窗（启动 / 确认回收 / 核销共用）
const handleMode = ref<HandleMode>('start');
const handleTarget = ref<RecoveryItem | null>(null);
const handleForm = ref({ handler: '', note: '' });
const handleTitle: Record<HandleMode, string> = { start: '启动回收', recover: '确认回收', writeoff: '核销回收项' };
const notePlaceholder: Record<HandleMode, string> = {
  start: '选填：回收计划 / 时间安排',
  recover: '必填：回收凭证 / 资产去向',
  writeoff: '必填：损耗 / 折价 / 灭失依据'
};
function openHandle(mode: HandleMode, r: RecoveryItem): void {
  handleMode.value = mode;
  handleTarget.value = r;
  handleForm.value = { handler: r.handler ?? '', note: '' };
}
function submitHandle(): void {
  if (!handleTarget.value) return;
  const input = { id: handleTarget.value.id, handler: handleForm.value.handler, note: handleForm.value.note };
  let ok = false;
  if (handleMode.value === 'start') ok = startRecovery(input);
  else if (handleMode.value === 'recover') ok = recoverItem(input);
  else ok = writeOffItem(input);
  if (ok) handleTarget.value = null;
}
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：回收口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <div class="p-title-row">
        <h3 class="p-title">资产回收</h3>
        <PvHelpTip>库存 / 资产 / 模具 / 资料逐项回收或核销留痕；完成退出前须全部结清（已回收或已核销）。</PvHelpTip>
      </div>
      <div class="p-tools">
        <NSelect
          :value="caseId"
          :options="caseOptions"
          class="case-select"
          @update:value="(v: string) => (caseId = v)"
        />
        <NButton type="primary" :disabled="!canEdit" @click="openAdd">＋ 登记回收项</NButton>
      </div>
    </div>

    <div class="settle-strip">
      <div class="settle-text">
        共
        <b class="num">{{ items.length }}</b>
        项 · 已结清
        <b class="num">{{ settledCount }}</b>
        项 · 未结清金额
        <b class="num">{{ openAmount }}</b>
        万
      </div>
      <NProgress
        type="line"
        :percentage="settledRate"
        :status="settledRate === 100 ? 'success' : 'warning'"
        :height="8"
        class="settle-bar"
      />
    </div>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="items"
      :row-key="(r: RecoveryItem) => r.id"
      :pagination="pagination"
      :scroll-x="940"
      size="small"
    />

    <NModal
      :show="addShow"
      preset="card"
      title="登记回收项"
      :style="modalStyle"
      @update:show="(v: boolean) => (addShow = v)"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem label="回收类型">
          <NSelect
            :value="addForm.type"
            :options="typeOptions"
            @update:value="(v: RecoveryType) => (addForm.type = v)"
          />
        </NFormItem>
        <NFormItem label="名称">
          <NInput
            :value="addForm.name"
            placeholder="必填：如 成品库存 / 专用模具"
            @update:value="(v: string) => (addForm.name = v)"
          />
        </NFormItem>
        <NFormItem label="数量">
          <NInputNumber
            :value="addForm.quantity"
            :min="1"
            :precision="0"
            @update:value="(v: number | null) => (addForm.quantity = v)"
          />
        </NFormItem>
        <NFormItem label="金额(万)">
          <NInputNumber
            :value="addForm.amount"
            :min="0"
            :precision="1"
            @update:value="(v: number | null) => (addForm.amount = v)"
          />
        </NFormItem>
        <NFormItem label="备注">
          <NInput
            :value="addForm.note"
            type="textarea"
            :rows="2"
            placeholder="选填"
            @update:value="(v: string) => (addForm.note = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addShow = false">取消</NButton>
          <NButton type="primary" @click="submitAdd">登记</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(handleTarget)"
      preset="card"
      :title="`${handleTitle[handleMode]} · ${handleTarget?.name ?? ''}`"
      :style="modalStyle"
      @update:show="(v: boolean) => !v && (handleTarget = null)"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem label="负责人">
          <NInput
            :value="handleForm.handler"
            placeholder="必填"
            @update:value="(v: string) => (handleForm.handler = v)"
          />
        </NFormItem>
        <NFormItem label="说明">
          <NInput
            :value="handleForm.note"
            type="textarea"
            :rows="3"
            :placeholder="notePlaceholder[handleMode]"
            @update:value="(v: string) => (handleForm.note = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleTarget = null">取消</NButton>
          <NButton :type="handleMode === 'writeoff' ? 'warning' : 'primary'" @click="submitHandle">确认</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 12px;
}
.p-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.p-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.p-tools {
  display: flex;
  gap: 8px;
  align-items: center;
}
.case-select {
  width: 300px;
}
.settle-strip {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.settle-text {
  font-size: 13px;
  color: var(--pv-text-2);
}
.settle-bar {
  width: 320px;
}
.row-actions {
  display: flex;
  gap: 2px;
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.num {
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--pv-faint);
}
</style>
