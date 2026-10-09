<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 台账页 /reservation/admin/ledger：五种台账共用一个页面，标题与列按 bizForm 切换。
 * 预约台账看时段与爽约；工单台账看优先级与 SLA；维修台账看资产与配件；报名/上门各有侧重。
 *
 * 依赖：fetchOrderPage（同一订单接口按 bizForm 过滤）。
 * 约束：列定义集中在本页，切换 bizForm 只换列与标题，不复制页面。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NInput, NModal, NSpace, NTabPane, NTabs, NText } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOrderPage, reopenOrder } from '@/service/api/reservation';

const bizForms: Api.Reservation.BizForm[] = ['booking', 'signup', 'workorder', 'repair', 'onsite'];
const active = ref<Api.Reservation.BizForm>('booking');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 20;

/** 各形态差异列：公共列（单号/服务/状态/申请人/时间）之外的部分 */
const EXTRA_COLS: Record<
  Api.Reservation.BizForm,
  Array<{ key: keyof Api.Reservation.Order & string; title: string }>
> = {
  booking: [{ key: 'slotTime', title: 'slot' }],
  signup: [{ key: 'slotTime', title: 'session' }],
  workorder: [
    { key: 'prio', title: 'prio' },
    { key: 'slaFirstResponseAt', title: 'sla resp' },
    { key: 'slaResolveAt', title: 'sla resolve' }
  ],
  repair: [
    { key: 'prio', title: 'prio' },
    { key: 'providerUserName', title: 'provider' }
  ],
  onsite: [
    { key: 'providerUserName', title: 'provider' },
    { key: 'slotTime', title: 'slot' }
  ]
};

const cols = computed<DataTableColumns<Api.Reservation.Order>>(() => [
  { title: 'orderNo', key: 'orderNo' },
  { title: 'service', key: 'serviceName' },
  { title: 'applicant', key: 'applicantName' },
  { title: 'status', key: 'status' },
  ...EXTRA_COLS[active.value],
  { title: 'createTime', key: 'createTime' },
  {
    title: 'ops',
    key: '__ops',
    render: (row: Api.Reservation.Order) => {
      if (!canReopen(row.status)) return undefined;
      return h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openReopen(row) },
        { default: () => '重开' }
      );
    }
  }
]);

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

async function load() {
  try {
    const res = await fetchOrderPage({ pageNum: pageNum.value, pageSize, bizForm: active.value });
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[ledger] load failed:', e);
    rows.value = [];
    total.value = 0;
  }
}

function switchForm(f: string) {
  active.value = f as Api.Reservation.BizForm;
  pageNum.value = 1;
  load();
}

function prevPage() {
  if (pageNum.value > 1) {
    pageNum.value -= 1;
    load();
  }
}

function nextPage() {
  if (pageNum.value < pageCount.value) {
    pageNum.value += 1;
    load();
  }
}

/** 终态订单可重开（取消/驳回/爽约/过期/过号）；重开需要原因 */
const REOPENABLE = new Set(['cancelled', 'rejected', 'noshow', 'expired', 'passed']);
// 20261009-audit：原写法 `Boolean(status) && REOPENABLE.has(status)` 过不了类型检查——
// Boolean() 是函数调用，TS 不据此收窄 status，has() 收到 string | undefined 报 TS2345。
// 改成早返回，收窄自然成立。
function canReopen(status?: string): boolean {
  if (!status) return false;
  return REOPENABLE.has(status);
}

const reopenTarget = ref<Api.Reservation.Order | null>(null);
const reopenReason = ref('');
const reopening = ref(false);

function openReopen(row: Api.Reservation.Order) {
  reopenTarget.value = row;
  reopenReason.value = '';
}

async function confirmReopen() {
  if (!reopenTarget.value) return;
  reopening.value = true;
  try {
    const res = await reopenOrder({ id: String(reopenTarget.value.id), reason: reopenReason.value });
    if (!res.error) {
      reopenTarget.value = null;
      reopenReason.value = '';
      load();
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[ledger] reopen failed:', e);
  } finally {
    reopening.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="lg">
    <div class="lg__head">
      <NTabs type="line" size="small" :value="active" @update:value="switchForm">
        <NTabPane v-for="f in bizForms" :key="f" :name="f" :tab="f" />
      </NTabs>
      <span class="lg__total">{{ total }}</span>
    </div>

    <NDataTable :columns="cols" :data="rows" size="small" />

    <!-- 重开原因弹窗：终态订单 reopen 需注明原因并重新占用时段库存 -->
    <NModal
      :show="!!reopenTarget"
      title="重开订单"
      preset="card"
      :style="{ width: '420px' }"
      @update:show="(v: boolean) => !v && (reopenTarget = null)"
    >
      <NText v-if="reopenTarget" depth="2" class="lg__reopen-tip">
        {{ reopenTarget.orderNo }} · {{ reopenTarget.serviceName }}
      </NText>
      <NInput
        :value="reopenReason"
        type="textarea"
        :rows="3"
        placeholder="重开原因（必填）"
        @update:value="(v: string) => (reopenReason = v)"
      />
      <template #footer>
        <NSpace justify="end" :size="8">
          <NButton size="small" quaternary @click="reopenTarget = null">取消</NButton>
          <NButton size="small" type="primary" :loading="reopening" :disabled="!reopenReason" @click="confirmReopen">
            确认重开
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <NSpace class="lg__pager" justify="end" :size="12" align="center">
      <NButton size="small" :disabled="pageNum <= 1" @click="prevPage">&larr;</NButton>
      <span class="lg__page">{{ pageNum }} / {{ pageCount }}</span>
      <NButton size="small" :disabled="pageNum >= pageCount" @click="nextPage">&rarr;</NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.lg__head {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.lg__total {
  margin-left: auto;
  font-size: 13px;
  color: var(--n-text-color-3, #94a3b8);
  font-variant-numeric: tabular-nums;
}
.lg__pager {
  margin-top: 12px;
}
.lg__page {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.lg__reopen-tip {
  display: block;
  margin-bottom: 10px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
</style>
