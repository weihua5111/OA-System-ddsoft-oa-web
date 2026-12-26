<script setup lang="ts">
// 20261114-chenweihua：门户伙伴订单——草稿→提交→确认→发货→收货；取消仅限未发货且必填原因，确认超时与缺物流单号进巡检。
import { type ComponentPublicInstance, type VNode, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  PORTAL_CONFIRM_DAYS,
  type PortalOrder,
  cancelOrder,
  catalogItems,
  confirmOverdueDays,
  confirmReceive,
  createOrder,
  isConfirmOverdue,
  orderAmount,
  orderStatusLabel,
  orderStatusTagType,
  orderTimeline,
  ordersOf,
  ptdb,
  submitOrder
} from '../demo/portal';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const modalStyle = { width: '520px' };
const pid = computed(() => ptdb.partnerId);

// 订单列表
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const statusOptions = [
  ...Object.entries(orderStatusLabel).map(([value, label]) => ({ label, value })),
  { label: '确认超时', value: 'overdue' },
  { label: '发货缺单号', value: 'notrack' }
];
const filtered = computed(() =>
  ordersOf(pid.value).filter(o => {
    if (statusFilter.value === 'overdue') return isConfirmOverdue(o);
    if (statusFilter.value === 'notrack') return o.status === 'shipped' && !o.trackingNo;
    if (statusFilter.value && o.status !== statusFilter.value) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return o.orderNo.toLowerCase().includes(k) || o.product.toLowerCase().includes(k);
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function statusCell(o: PortalOrder) {
  const tags = [
    h(NTag, { size: 'small', type: orderStatusTagType[o.status], bordered: false }, () => orderStatusLabel[o.status])
  ];
  if (isConfirmOverdue(o)) {
    tags.push(h(NTag, { size: 'small', type: 'error', bordered: false }, () => `超时 ${confirmOverdueDays(o)} 天`));
  }
  return h('div', { class: 'tag-cell' }, tags);
}
function tinyBtn(label: string, type: 'primary' | 'warning' | 'error', onClick: () => void): VNode {
  return h(NButton, { size: 'tiny', type, quaternary: true, onClick }, { default: () => label });
}
function orderActions(o: PortalOrder): VNode {
  const btns: VNode[] = [];
  if (o.status === 'draft') {
    btns.push(tinyBtn('提交', 'primary', () => submitOrder(o.id)));
    btns.push(tinyBtn('取消', 'error', () => openCancel(o)));
  } else if (o.status === 'submitted' || o.status === 'confirmed') {
    btns.push(tinyBtn('取消', 'error', () => openCancel(o)));
  } else if (o.status === 'shipped') {
    btns.push(tinyBtn('收货', 'primary', () => confirmReceive(o.id)));
  }
  btns.push(tinyBtn('跟踪', 'warning', () => openTrack(o)));
  return h('div', { class: 'op-cell' }, btns);
}

const columns: DataTableColumns<PortalOrder> = [
  {
    title: '订单号',
    key: 'orderNo',
    minWidth: 140,
    render: o => h('div', { class: 'p-name' }, [h('div', o.orderNo), h('div', { class: 'p-sub' }, o.createdAt)])
  },
  {
    title: '产品',
    key: 'product',
    minWidth: 180,
    render: o => h('div', { class: 'p-name' }, [h('div', o.product), h('div', { class: 'p-sub' }, o.sku)])
  },
  { title: '数量', key: 'qty', width: 70, render: o => h('span', { class: 'num' }, o.qty) },
  { title: '单价(元)', key: 'price', width: 90, render: o => h('span', { class: 'num' }, o.price) },
  { title: '金额(万)', key: 'amount', width: 90, render: o => h('span', { class: 'num strong' }, orderAmount(o)) },
  { title: '状态', key: 'status', width: 150, render: o => statusCell(o) },
  { title: '操作', key: 'op', width: 150, render: o => orderActions(o) }
];

// 新建订单（保存为草稿）
const createShow = ref(false);
const createForm = reactive({ sku: '', qty: 10 as number | null, note: '' });
const skuOptions = computed(() => catalogItems().map(p => ({ label: `${p.sku} · ${p.product}`, value: p.sku })));
function openCreate(): void {
  createShow.value = true;
  Object.assign(createForm, { sku: '', qty: 10, note: '' });
}
async function submitCreate(): Promise<void> {
  const ok = await createOrder({ sku: createForm.sku, qty: createForm.qty ?? 0, note: createForm.note });
  if (ok) createShow.value = false;
}

// 取消订单（原因必填）
const cancelTarget = ref<PortalOrder | null>(null);
const cancelReason = ref('');
function openCancel(o: PortalOrder): void {
  cancelTarget.value = o;
  cancelReason.value = '';
}
async function submitCancel(): Promise<void> {
  if (!cancelTarget.value) return;
  const ok = await cancelOrder(cancelTarget.value.id, cancelReason.value);
  if (ok) cancelTarget.value = null;
}

// 跟踪时间线
const trackTarget = ref<PortalOrder | null>(null);
const trackSteps = computed(() => (trackTarget.value ? orderTimeline(trackTarget.value) : []));
function openTrack(o: PortalOrder): void {
  trackTarget.value = o;
}

function showConfirmOverdue(): void {
  statusFilter.value = 'overdue';
}
function showToReceive(): void {
  statusFilter.value = 'shipped';
}
function showNoTracking(): void {
  statusFilter.value = 'notrack';
}
defineExpose({ openCreate, showConfirmOverdue, showToReceive, showNoTracking });
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">我的订单（{{ filtered.length }} / {{ ordersOf(pid).length }} 单）</h3>
      <PvHelpTip>
        新建订单先存草稿，提交后进入平台确认；提交超 {{ PORTAL_CONFIRM_DAYS }} 天未确认即「确认超时」。 取消仅限草稿 /
        待确认 / 已确认且必填原因，已发货请走退货流程；收货后回写收货时间。
      </PvHelpTip>
    </div>
    <div class="toolbar">
      <NInput
        :value="keyword"
        placeholder="搜索订单号 / 产品"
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
      <NButton size="small" quaternary type="warning" @click="showConfirmOverdue">只看确认超时</NButton>
      <NButton size="small" type="primary" @click="openCreate">＋ 新建订单</NButton>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filtered"
      :row-key="(o: PortalOrder) => o.id"
      :pagination="pagination"
      :scroll-x="870"
      :max-height="420"
    />

    <NModal
      :show="createShow"
      preset="card"
      title="新建订单"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) createShow = false;
        }
      "
    >
      <p class="modal-info">
        按目录提货价下单（促销期内取促销价），保存为草稿后可在列表提交；金额 = 数量 × 单价 / 10000（万元）。
      </p>
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="产品">
          <NSelect
            :value="createForm.sku || null"
            :options="skuOptions"
            placeholder="选择目录内生效产品"
            filterable
            @update:value="(v: string | null) => (createForm.sku = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="数量">
          <NInputNumber
            :value="createForm.qty"
            :min="1"
            class="num-input"
            @update:value="(v: number | null) => (createForm.qty = v)"
          />
        </NFormItem>
        <NFormItem label="备注">
          <NInput
            :value="createForm.note"
            type="textarea"
            :rows="2"
            placeholder="选填"
            @update:value="(v: string) => (createForm.note = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">保存草稿</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!cancelTarget"
      preset="card"
      title="取消订单"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) cancelTarget = null;
        }
      "
    >
      <template v-if="cancelTarget">
        <p class="modal-info">
          {{ cancelTarget.orderNo }} · {{ cancelTarget.product }} × {{ cancelTarget.qty }}。
          撤单必须填写原因以便追溯；已发货订单不能直接取消，请走退货流程。
        </p>
        <NForm label-placement="left" label-width="92" size="small">
          <NFormItem label="取消原因">
            <NInput
              :value="cancelReason"
              type="textarea"
              :rows="3"
              placeholder="必填，如：客户项目取消"
              @update:value="(v: string) => (cancelReason = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelTarget = null">返回</NButton>
          <NButton type="error" @click="submitCancel">确认取消</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!trackTarget"
      preset="card"
      title="订单跟踪"
      :style="modalStyle"
      @update:show="
        (v: boolean) => {
          if (!v) trackTarget = null;
        }
      "
    >
      <template v-if="trackTarget">
        <p class="modal-info">
          {{ trackTarget.orderNo }} · {{ trackTarget.product }} × {{ trackTarget.qty }} · 金额
          {{ orderAmount(trackTarget) }} 万
          <template v-if="trackTarget.inquiryId">· 来自询价闭环</template>
        </p>
        <div class="track-list">
          <div v-for="(s, i) in trackSteps" :key="i" class="track-step" :class="{ done: s.done }">
            <span class="track-dot" />
            <div class="track-body">
              <div class="track-label">
                {{ s.label }}
                <span v-if="s.at" class="track-at">{{ s.at }}</span>
              </div>
              <div v-if="s.detail" class="track-detail">{{ s.detail }}</div>
            </div>
          </div>
        </div>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="trackTarget = null">关闭</NButton>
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
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.kw {
  width: 240px;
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
.track-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.track-step {
  display: flex;
  gap: 10px;
  padding: 6px 0;
}
.track-dot {
  flex: 0 0 auto;
  width: 10px;
  height: 10px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--pv-border);
}
.track-step.done .track-dot {
  background: var(--pv-primary);
}
.track-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-faint);
}
.track-step.done .track-label {
  color: var(--pv-text);
}
.track-at {
  margin-left: 8px;
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.track-detail {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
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
:deep(.strong) {
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.op-cell) {
  display: flex;
  gap: 2px;
}
:deep(.tag-cell) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
</style>
