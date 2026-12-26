<script setup lang="ts">
// 20261114-chenweihua：采购订单履约协同页（三单 → 交期承诺 → ASN 到货 → 质检 → 变更审批闭环）。
// 依赖：demo/fulfillment（数据与派生口径）、Pv* 壳组件。被依赖：路由 /partner/orders。
// 约束：OTIF / 逾期 / 合格率 / 交付周期一律取数据层派生函数，页面不实现任何指标公式；
//       字段校验与提示统一在数据层（页面只在成功时关弹窗），写操作不调后端接口。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NProgress, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  ACTIVE_ORDER_STATUS,
  type Asn,
  ORDER_FORM_FIELDS,
  ORDER_FORM_KEYS,
  type OrderChange,
  type OrderStatus,
  type PurchaseOrder,
  type QcInput,
  applyOrderChange,
  approveOrderChange,
  asnsOfOrder,
  changeTypeLabel,
  confirmOrder,
  createOrder,
  fdb,
  finishQc,
  fulfillmentMetrics,
  isDelayedOrder,
  orderProgress,
  orderStatusLabel,
  orderStatusTagType,
  otifRate,
  partnerName,
  qualityPassRate,
  receiveAsn
} from './demo/fulfillment';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvOrderDetail from './components/PvOrderDetail.vue';
import PvPage from './components/PvPage.vue';
// 20261226-chenweihua：弹窗内规则说明收成弹窗标题旁问号悬停提示
import PvHelpTip from './components/PvHelpTip.vue';
import PvQcPanel from './components/PvQcPanel.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvPurchaseOrders' });

// 筛选状态
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const lateFilter = ref<'all' | 'late'>('all');
const cardFilter = ref<'all' | 'active' | 'late' | 'settled'>('all');
const searchValues = reactive<Record<string, string | null>>({ partner: null, status: null, late: null });

const partnerOptions = computed(() =>
  db.partners.filter(p => fdb.orders.some(o => o.partnerId === p.id)).map(p => ({ label: p.shortName, value: p.id }))
);
const statusOptions = Object.entries(orderStatusLabel).map(([value, label]) => ({ label, value }));

// 指标卡（数值全部来自数据层派生函数）
const metrics = computed(() => fulfillmentMetrics());

// 20261114-chenweihua：五张卡结构相同，用元组表 + map 收敛，逐张展开对象会把页面撑过 500 行上限
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['active', '在执行订单数', m.activeOrderCount, 'mdi:truck-fast-outline', 'primary'],
    ['otif', 'OTIF 准时足量交付率', `${(otifRate() * 100).toFixed(1)}%`, 'mdi:target', 'success'],
    ['late', '逾期订单数', m.delayedOrderCount, 'mdi:calendar-alert', 'danger'],
    ['qc', '质检一次合格率', `${(qualityPassRate() * 100).toFixed(1)}%`, 'mdi:check-decagram-outline', 'info'],
    ['cycle', '平均交付周期（天）', m.avgDeliveryDays, 'mdi:timer-sand', 'warning']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

/** 指标卡点击联动：卡片只改筛选条件，指标本身始终是全局口径 */
function pickCard(key?: string | null): void {
  if (key === 'active') cardFilter.value = cardFilter.value === 'active' ? 'all' : 'active';
  else if (key === 'late') cardFilter.value = cardFilter.value === 'late' ? 'all' : 'late';
  else if (key === 'otif' || key === 'cycle') cardFilter.value = cardFilter.value === 'settled' ? 'all' : 'settled';
}

const filteredOrders = computed(() =>
  fdb.orders.filter(o => {
    if (partnerFilter.value && o.partnerId !== partnerFilter.value) return false;
    if (statusFilter.value && o.status !== statusFilter.value) return false;
    if (lateFilter.value === 'late' && !isDelayedOrder(o)) return false;
    if (cardFilter.value === 'active' && !ACTIVE_ORDER_STATUS.includes(o.status)) return false;
    if (cardFilter.value === 'late' && !isDelayedOrder(o)) return false;
    if (cardFilter.value === 'settled' && o.status !== 'received' && o.status !== 'closed') return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return (
      o.poNo.toLowerCase().includes(k) ||
      partnerName(o.partnerId).toLowerCase().includes(k) ||
      o.items.some(i => i.sku.toLowerCase().includes(k) || i.product.toLowerCase().includes(k))
    );
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filteredOrders.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 详情抽屉
const detailShow = ref(false);
const detailId = ref('');

// 弹窗（字段驱动，一套渲染覆盖三类表单）
type ModalMode = 'create' | 'receive' | 'qc' | 'change';

const modalMode = ref<ModalMode>('create');
const modalShow = ref(false);
const qcFormPoId = ref('');
const qcFormKey = ref(0);
const form = reactive<Record<string, string | number>>({});

const modalTitle: Record<ModalMode, string> = {
  create: '新建采购订单',
  receive: '收货确认',
  qc: '质检登记',
  change: '申请订单变更'
};

const changeTypeOptions = [
  { label: changeTypeLabel.qty, value: 'qty' },
  { label: changeTypeLabel.price, value: 'price' },
  { label: changeTypeLabel.delivery, value: 'delivery' }
];
const receiveAsnList = computed<Asn[]>(() => fdb.asns.filter(a => a.status !== 'rejected' && a.status !== 'received'));
const receiveAsnOptions = computed(() =>
  receiveAsnList.value.map(a => ({
    label: `${a.asnNo}｜${partnerName(a.partnerId)}｜${a.items.reduce((s, i) => s + i.qty, 0)} 件`,
    value: a.id
  }))
);
const qcOrderAsns = computed(() => (qcFormPoId.value ? asnsOfOrder(qcFormPoId.value) : []));

/** 下拉项按来源键接上：字段清单在数据层，具体选项在页面取实时数据 */
function optionsOf(source?: string): { label: string; value: string }[] {
  if (source === 'partner') return partnerOptions.value;
  if (source === 'asn') return receiveAsnOptions.value;
  if (source === 'changeType') return changeTypeOptions;
  return [];
}

/** 表单字段清单取自数据层（订单域知识只有一处），下拉项在页面按来源键接上 */
const fields = computed(() =>
  ORDER_FORM_FIELDS[modalMode.value === 'qc' ? 'create' : modalMode.value].map(f => ({
    ...f,
    options: optionsOf(f.optionsFrom)
  }))
);

/** 打开弹窗：按模式铺默认值 */
function openModal(mode: ModalMode, po?: PurchaseOrder): void {
  modalMode.value = mode;
  ORDER_FORM_KEYS.forEach(k => {
    form[k] = '';
  });
  if (mode === 'create') {
    Object.assign(form, { qty: 100, unitPrice: 50, buyer: '采购部·周敏' });
  } else if (mode === 'receive') {
    const first = po ? asnsOfOrder(po.id).find(a => a.status !== 'rejected' && a.status !== 'received') : undefined;
    Object.assign(form, { asnId: first?.id ?? '', qty: first ? first.items.reduce((s, i) => s + i.qty, 0) : 0 });
  } else if (mode === 'qc') {
    qcFormPoId.value = po?.id ?? '';
    qcFormKey.value += 1;
  } else {
    Object.assign(form, { poId: po?.id ?? '', type: 'qty', before: String(po?.items[0]?.qty ?? '') });
  }
  modalShow.value = true;
}

/** 字段变更：选 ASN 时自动带出本次可收数量，避免手填错 */
function onFieldChange(key: string, value: string | number | null): void {
  form[key] = value ?? '';
  if (modalMode.value === 'receive' && key === 'asnId') {
    const asn = receiveAsnList.value.find(a => a.id === form.asnId);
    form.qty = asn ? asn.items.reduce((s, i) => s + i.qty, 0) : 0;
  }
}

// 提交动作（数据层返回 false 表示校验未过，弹窗保持打开）
async function submit(): Promise<void> {
  let ok = false;
  if (modalMode.value === 'create') {
    ok = await createOrder({
      partnerId: String(form.partnerId),
      rfqId: String(form.rfqId),
      product: String(form.product),
      sku: String(form.sku),
      qty: Number(form.qty),
      unitPrice: Number(form.unitPrice),
      promisedDate: String(form.promisedDate),
      buyer: String(form.buyer),
      remark: String(form.remark)
    });
  } else if (modalMode.value === 'receive') {
    ok = await receiveAsn(String(form.asnId), Number(form.qty));
  } else if (modalMode.value === 'change') {
    ok = await applyOrderChange({
      poId: String(form.poId),
      type: String(form.type) as OrderChange['type'],
      before: String(form.before),
      after: String(form.after),
      reason: String(form.reason),
      applicant: '采购部·周敏'
    });
  }
  if (ok) modalShow.value = false;
}

/** 质检登记：让步接收必须说明代价，否则数据层拦下并留痕提示 */
async function submitQc(payload: QcInput): Promise<void> {
  if (await finishQc(payload)) modalShow.value = false;
}

/** 审批变更：通过后才回写订单，驳回则订单保持原状 */
async function reviewChange(changeId: string, approved: boolean): Promise<void> {
  await approveOrderChange(changeId, approved, '采购总监·何静');
}

// 表格
/** 小号按钮渲染器：表格操作列按钮多，逐个展开会把列定义撑到几十行 */
function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

/** 状态标签渲染器 */
function statusTag(status: OrderStatus) {
  return h(
    NTag,
    { size: 'small', type: orderStatusTagType[status], bordered: false },
    { default: () => orderStatusLabel[status] }
  );
}

const orderColumns: DataTableColumns<PurchaseOrder> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 120,
    render: o => h('span', { class: 'p-name' }, partnerName(o.partnerId))
  },
  { title: '订单号', key: 'poNo', width: 130 },
  { title: '行数', key: 'lines', width: 70, render: o => String(o.items.length) },
  {
    title: '金额(万)',
    key: 'totalAmount',
    width: 110,
    sorter: (a, b) => a.totalAmount - b.totalAmount,
    render: o => h('span', { class: 'num' }, o.totalAmount.toFixed(4))
  },
  { title: '承诺交期', key: 'promisedDate', width: 110 },
  { title: '状态', key: 'status', width: 110, render: o => statusTag(o.status) },
  {
    title: '进度',
    key: 'progress',
    width: 130,
    render: o => h(NProgress, { type: 'line', percentage: Math.round(orderProgress(o) * 100), height: 8 })
  },
  { title: '变更次数', key: 'changeCount', width: 90 },
  {
    title: '操作',
    key: 'op',
    minWidth: 250,
    render: o =>
      h('div', { class: 'ops' }, [
        tinyBtn('查看详情', () => openDetail(o)),
        o.status === 'draft' ? tinyBtn('确认订单', () => confirmOrder(o.id), true) : null,
        tinyBtn('收货确认', () => openModal('receive', o)),
        tinyBtn('质检', () => openModal('qc', o)),
        tinyBtn('申请变更', () => openModal('change', o))
      ])
  }
];

function openDetail(po: PurchaseOrder): void {
  detailId.value = po.id;
  detailShow.value = true;
}
function onKeyword(v: string): void {
  keyword.value = v;
}
function onFilter(key: string, value: string | null): void {
  searchValues[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'late') lateFilter.value = value === 'late' ? 'late' : 'all';
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  statusFilter.value = null;
  lateFilter.value = 'all';
  cardFilter.value = 'all';
  searchValues.partner = null;
  searchValues.status = null;
  searchValues.late = null;
}
</script>

<template>
  <!-- 20261226-chenweihua：口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面；指标卡联动筛选提示一并并入 -->
  <PvPage
    title="采购订单履约协同"
    desc="三单（询价 → 比价 → 订单） → 交期承诺 → ASN 到货 → 质检 → 变更审批的闭环；OTIF、逾期与合格率口径统一在本模块。 为什么采购订单要做「三单 + 交期承诺 + 变更审批 + 让步接收」：三单（询价、比价、订单）让价格有寻源依据，交期承诺才立得住：没有交期承诺，OTIF 就无从考核，伙伴也无需为延期负责。数量 / 价格 / 交期一旦要改，必须走变更审批：变更直接改订单会绕过定价依据与供应承诺，口径无法追溯。让步接收是「不合格但仍收货」——它保住了产线连续性，代价是缺陷风险从供应商转移到我方产线与客户，必须留痕理由与补救措施。 点击指标卡可联动筛选：在执行 / 逾期 / 已完成。"
  >
    <!-- 20261226-chenweihua：页级检索条从台账面板里提到页头行，与标题同排，面板只留标题与表格 -->
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索订单号 / 伙伴 / SKU"
        :filters="[
          { key: 'partner', label: '伙伴', options: partnerOptions },
          { key: 'status', label: '订单状态', options: statusOptions },
          { key: 'late', label: '交期', options: [{ label: '仅逾期', value: 'late' }] }
        ]"
        :values="searchValues"
        @update:keyword="onKeyword"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="openModal('create')">＋ 新建采购订单</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.key === 'active' && cardFilter === 'active'"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <section class="panel">
      <h3 class="p-title">订单履约台账</h3>
      <NDataTable
        :ref="setTable"
        size="small"
        :bordered="false"
        striped
        :columns="orderColumns"
        :data="filteredOrders"
        :row-key="(o: PurchaseOrder) => o.id"
        :pagination="pagination"
        :max-height="460"
      />
    </section>

    <PvOrderDetail
      :show="detailShow"
      :po-id="detailId"
      @update:show="(v: boolean) => (detailShow = v)"
      @receive="async p => await receiveAsn(p.asnId, p.qty)"
      @qc="submitQc"
      @review="(p: { changeId: string; approved: boolean }) => reviewChange(p.changeId, p.approved)"
    />

    <NModal
      :show="modalShow"
      preset="card"
      class="pv-modal"
      :title="modalTitle[modalMode]"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <!-- 20261226-chenweihua：规则说明由表单下方整块文字收成弹窗标题旁问号悬停提示，不再占版面 -->
      <template #header-extra>
        <PvHelpTip v-if="modalMode === 'receive'">
          收齐订单全部数量 → 订单转「已收货」；只收一部分 → 订单转「部分收货」，累计收货量按 ASN 汇总回写。
        </PvHelpTip>
        <PvHelpTip v-else-if="modalMode === 'change'">提交后进入待审批，审批通过才回写订单。</PvHelpTip>
      </template>
      <PvQcPanel
        v-if="modalMode === 'qc'"
        :key="qcFormKey"
        :checks="[]"
        :asns="qcOrderAsns"
        editable
        @submit="submitQc"
      />
      <NForm v-else label-placement="left" label-width="92" size="small">
        <NFormItem v-for="f in fields" :key="f.key" :label="f.label">
          <NSelect
            v-if="f.type === 'select'"
            :value="String(form[f.key] ?? '')"
            :options="f.options"
            :placeholder="f.placeholder"
            @update:value="(v: string | number | null) => onFieldChange(f.key, v)"
          />
          <NInputNumber
            v-else-if="f.type === 'number'"
            :value="Number(form[f.key] ?? 0)"
            :min="0"
            @update:value="(v: number | null) => onFieldChange(f.key, v ?? 0)"
          />
          <NDatePicker
            v-else-if="f.type === 'date'"
            class="pv-date"
            :formatted-value="String(form[f.key] ?? '') || null"
            type="date"
            value-format="yyyy-MM-dd"
            @update:formatted-value="(v: number | string | null) => onFieldChange(f.key, v === null ? '' : String(v))"
          />
          <NInput
            v-else
            :value="String(form[f.key] ?? '')"
            :type="f.type === 'textarea' ? 'textarea' : 'text'"
            :rows="2"
            :placeholder="f.placeholder"
            @update:value="(v: string | null) => onFieldChange(f.key, v ?? '')"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submit">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 弹窗宽度走类而不是内联 style：本域禁静态内联样式 */
.pv-modal {
  width: 620px;
}
.pv-date {
  width: 100%;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
</style>
