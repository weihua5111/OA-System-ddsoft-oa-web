<script setup lang="ts">
// 20261114-chenweihua：线索面板——新建/跟进中线索转化为商机（已验证阶段），转化回写留痕，一个线索只转化一次。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NIcon, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import { type Lead, convertLead, leadStatusLabel, leadStatusTagType, odb, oppOf } from '../demo/opportunity';
import { db } from '../demo/store';
import { useFitPageSize } from './useFitPageSize';

const keyword = ref('');
const statusFilter = ref<string | null>(null);

const statusOptions = Object.entries(leadStatusLabel).map(([value, label]) => ({ label, value }));

const filteredLeads = computed(() =>
  odb.leads.filter(l => {
    if (statusFilter.value && l.status !== statusFilter.value) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return (
      l.company.toLowerCase().includes(k) || l.leadNo.toLowerCase().includes(k) || l.contact.toLowerCase().includes(k)
    );
  })
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filteredLeads.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 承接伙伴只列「合格」主档，与商机报备口径一致
const partnerOptions = computed(() =>
  db.partners.filter(p => p.status === 'qualified').map(p => ({ label: p.shortName, value: p.id }))
);

const modalStyle = { width: '480px' };
const convertTarget = ref<Lead | null>(null);
const form = reactive({ partnerId: '', amount: 100 as number | null, closeAt: '' });

function openConvert(l: Lead): void {
  convertTarget.value = l;
  form.partnerId = '';
  form.amount = 100;
  form.closeAt = '';
}
async function submitConvert(): Promise<void> {
  if (!convertTarget.value) return;
  const ok = await convertLead({
    leadId: convertTarget.value.id,
    partnerId: form.partnerId,
    expectedAmount: form.amount ?? 0,
    expectedCloseAt: form.closeAt
  });
  if (ok) convertTarget.value = null;
}

const columns: DataTableColumns<Lead> = [
  {
    title: '线索 / 公司',
    key: 'company',
    minWidth: 180,
    render: l =>
      h('div', { class: 'p-name' }, [h('div', l.company), h('div', { class: 'p-sub' }, `${l.leadNo} · ${l.contact}`)])
  },
  { title: '区域', key: 'region', width: 70 },
  { title: '意向产品线', key: 'intentLine', width: 100 },
  { title: '来源', key: 'source', width: 90 },
  { title: '创建日期', key: 'createdAt', width: 105, render: l => h('span', { class: 'num' }, l.createdAt) },
  {
    title: '状态',
    key: 'status',
    width: 130,
    render: l => {
      const opp = l.convertedOppId ? oppOf(l.convertedOppId) : undefined;
      return h('div', { class: 'status-cell' }, [
        h(NTag, { size: 'small', type: leadStatusTagType[l.status], bordered: false }, () => leadStatusLabel[l.status]),
        opp ? h('span', { class: 'p-sub' }, opp.oppNo) : null
      ]);
    }
  },
  { title: '备注', key: 'note', minWidth: 140, render: l => l.note ?? '—' },
  {
    title: '操作',
    key: 'op',
    width: 90,
    render: l =>
      l.status === 'new' || l.status === 'following'
        ? h(
            NButton,
            { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openConvert(l) },
            { default: () => '转化' }
          )
        : h('span', { class: 'muted' }, l.status === 'converted' ? '已转化' : '已关闭')
  }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收成标题后的疑问号（与页头 desc 同款），检索条与标题同排靠右 -->
    <div class="p-head">
      <h3 class="p-title">线索池（{{ filteredLeads.length }} / {{ odb.leads.length }} 条）</h3>
      <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="p-help" :size="15" :component="HelpCircleOutline" />
        </template>
        线索转化直接生成「已验证」阶段商机并回写线索状态，承接伙伴必须是「合格」主档；无效线索保留原因留痕，不物理删除。
      </NTooltip>
      <div class="toolbar">
        <NInput
          :value="keyword"
          placeholder="搜索公司 / 编号 / 联系人"
          clearable
          class="kw"
          @update:value="(v: string) => (keyword = v)"
        />
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="状态"
          clearable
          class="sel"
          @update:value="(v: string | null) => (statusFilter = v)"
        />
      </div>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filteredLeads"
      :row-key="(l: Lead) => l.id"
      :pagination="pagination"
      :scroll-x="1000"
      :max-height="400"
    />

    <NModal
      :show="!!convertTarget"
      preset="card"
      title="线索转化为商机"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) convertTarget = null;
        }
      "
    >
      <template v-if="convertTarget">
        <p class="modal-info">
          {{ convertTarget.company }}（{{ convertTarget.region }} · {{ convertTarget.intentLine }}）。
          转化后进入「已验证」阶段，来源沿用线索来源。
        </p>
        <NForm label-placement="left" label-width="92" size="small">
          <NFormItem label="承接伙伴">
            <NSelect
              :value="form.partnerId || null"
              :options="partnerOptions"
              placeholder="仅合格伙伴"
              filterable
              @update:value="(v: string | null) => (form.partnerId = v ?? '')"
            />
          </NFormItem>
          <NFormItem label="预计金额(万)">
            <NInputNumber
              :value="form.amount"
              :min="1"
              class="num-input"
              @update:value="(v: number | null) => (form.amount = v)"
            />
          </NFormItem>
          <NFormItem label="预计关闭">
            <NDatePicker
              type="date"
              value-format="yyyy-MM-dd"
              class="num-input"
              :formatted-value="form.closeAt || null"
              @update:formatted-value="(v: number | string | null) => (form.closeAt = v ? String(v) : '')"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="convertTarget = null">取消</NButton>
          <NButton type="primary" @click="submitConvert">确定转化</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 疑问号口径说明 + 检索条同排靠右；半栏宽度放不下时检索条折行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.p-help:hover {
  color: var(--pv-primary);
}
.toolbar {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.kw {
  width: 260px;
}
.sel {
  width: 150px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.status-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>
