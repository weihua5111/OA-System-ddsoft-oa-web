<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 调度工作台 /reservation/workbench：待受理/待派单/超时预警三 Tab + KPI 计数 + 派单面板。
 * 依赖：workbench 接口（pending/manual/auto/candidates/transfer/urge/accept）、RsvPageHead/RsvStat/StatusTag。
 * 约束：Tab 与按钮文案走门户配置；候选 matchReason 由后端聚合，前端只展示；写操作失败保留现场便于重试。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAlert, NButton, NEmpty, NInput, NSkeleton, NTabPane, NTabs, NText } from 'naive-ui';
import {
  acceptOrder,
  autoDispatch,
  fetchDispatchCandidates,
  fetchWorkbenchPending,
  manualDispatch,
  transferOrder,
  urgeWorkbenchTask
} from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvStat from '../components/RsvStat.vue';
import RsvIcon from '../components/RsvIcon.vue';
import WorkbenchRow from './WorkbenchRow.vue';
import DispatchPanel from './DispatchPanel.vue';
import WorkbenchDialogs from './WorkbenchDialogs.vue';
import { WORKBENCH_TABS, createWorkbenchMeta, logWorkbenchErr, notifyError } from './workbench-meta';
const router = useRouter();
const { t } = usePortalText();
const tabs = WORKBENCH_TABS;
const { tabIcon, tabTone, tabHint, tabName } = createWorkbenchMeta(t);
const activeTab = ref<string>('pending_dispatch');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;
const keyword = ref('');
const loading = ref(false);
const loadFailed = ref(false);
const actionId = ref('');
const counts = ref<Record<string, number>>({});
const panelOrder = ref<Api.Reservation.Order | null>(null);
const candidates = ref<Api.Reservation.DispatchCandidate[]>([]);
const panelLoading = ref(false);
const dispatching = ref(false);
const autoLoading = ref(false);
const transferTarget = ref('');
const transferReason = ref('');
const transferLoading = ref(false);
const showTransfer = ref(false);
const urgeTarget = ref<Api.Reservation.Order | null>(null);
const urgeReason = ref('');
const urgeLoading = ref(false);
const rejectTarget = ref<Api.Reservation.Order | null>(null);
const rejectReason = ref('');
const rejectLoading = ref(false);
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
function logErr(msg: string, e: unknown) {
  logWorkbenchErr(msg, e);
}
async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const params: { pageNum: number; pageSize: number; tab: string; keyword?: string } = {
      pageNum: pageNum.value,
      pageSize,
      tab: activeTab.value
    };
    const kw = keyword.value.trim();
    if (kw) params.keyword = kw;
    const res = await fetchWorkbenchPending(params);
    rows.value = res?.data?.rows ?? [];
    total.value = res?.data?.total ?? 0;
    counts.value[activeTab.value] = total.value;
  } catch (e) {
    // 20261008-审计修复：flatRequest 对 biz 500 直接 re-throw，需吞掉并露出失败态
    logErr('[workbench] load failed:', e);
    rows.value = [];
    total.value = 0;
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}
async function loadCounts() {
  const results = await Promise.allSettled(tabs.map(tab => fetchWorkbenchPending({ pageNum: 1, pageSize: 1, tab })));
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') counts.value[tabs[i]] = r.value?.data?.total ?? 0;
  });
}
function refresh() {
  load();
  loadCounts();
}
function switchTab(tab: string) {
  activeTab.value = tab;
  pageNum.value = 1;
  closePanel();
  load();
}
function applySearch() {
  pageNum.value = 1;
  load();
}
function clearSearch() {
  keyword.value = '';
  pageNum.value = 1;
  load();
}
function goDetail(id: string) {
  router.push(`/reservation/order-detail?id=${id}`);
}
function openReject(o: Api.Reservation.Order) {
  rejectTarget.value = o;
  rejectReason.value = '';
}
async function doAccept(o: Api.Reservation.Order) {
  if (actionId.value) return;
  actionId.value = o.id;
  try {
    const res = await acceptOrder({ id: o.id, accepted: true });
    if (res?.error) {
      notifyError(res.error, '受理失败');
      return;
    }
    window.$message?.success('受理成功');
    await load();
  } catch (e) {
    logErr('[workbench] accept failed:', e);
    window.$message?.error('受理失败，请重试');
  } finally {
    actionId.value = '';
  }
}
async function confirmReject() {
  if (!rejectTarget.value || rejectLoading.value) return;
  const reason = rejectReason.value.trim();
  if (!reason) {
    window.$message?.warning('请填写驳回原因');
    return;
  }
  const id = rejectTarget.value.id;
  rejectLoading.value = true;
  try {
    const res = await acceptOrder({ id, accepted: false, comment: reason });
    if (res?.error) {
      notifyError(res.error, '驳回失败');
      return;
    }
    window.$message?.success('已驳回');
    rejectTarget.value = null;
    rejectReason.value = '';
    await load();
  } catch (e) {
    logErr('[workbench] reject failed:', e);
    window.$message?.error('驳回失败，请重试');
  } finally {
    rejectLoading.value = false;
  }
}
/** 打开派单面板：候选走只读 /dispatch/candidates，和自动派单共用规则链但不改单 */
async function openPanel(order: Api.Reservation.Order) {
  panelOrder.value = order;
  candidates.value = [];
  panelLoading.value = true;
  showTransfer.value = false;
  transferTarget.value = '';
  transferReason.value = '';
  try {
    const res = await fetchDispatchCandidates(order.id);
    candidates.value = res?.data ?? [];
  } catch (e) {
    logErr('[workbench] load candidates failed:', e);
    candidates.value = [];
  } finally {
    panelLoading.value = false;
  }
}
function openTransferPanel(order: Api.Reservation.Order) {
  openPanel(order);
  showTransfer.value = true;
}
function closePanel() {
  panelOrder.value = null;
  candidates.value = [];
  showTransfer.value = false;
  transferTarget.value = '';
  transferReason.value = '';
}
async function dispatchTo(userId: string) {
  if (!panelOrder.value || dispatching.value) return;
  dispatching.value = true;
  try {
    const res = await manualDispatch({ orderId: panelOrder.value.id, providerUserId: userId });
    if (res?.error) {
      notifyError(res.error, '派单失败');
      return;
    }
    window.$message?.success('派单成功');
    closePanel();
    await load();
  } catch (e) {
    logErr('[workbench] dispatch failed:', e);
    window.$message?.error('派单失败，请重试');
  } finally {
    dispatching.value = false;
  }
}
async function doAutoDispatch() {
  if (!panelOrder.value || autoLoading.value) return;
  autoLoading.value = true;
  try {
    const res = await autoDispatch(panelOrder.value.id);
    if (res?.error) {
      notifyError(res.error, '自动派单失败');
      return;
    }
    const outcome = res.data?.outcome;
    if (outcome === 'assigned') window.$message?.success(`已自动派单给 ${res.data?.providerName ?? '匹配受约人'}`);
    else if (outcome === 'in_pool') window.$message?.warning(res.data?.reason || '暂无可用候选，已进入抢单池');
    else window.$message?.info(res.data?.reason || '未命中自动派单规则，请手动派单');
    closePanel();
    await load();
  } catch (e) {
    logErr('[workbench] auto dispatch failed:', e);
    window.$message?.error('自动派单失败，请重试');
  } finally {
    autoLoading.value = false;
  }
}
async function doTransfer() {
  if (!panelOrder.value || !transferTarget.value || transferLoading.value) return;
  transferLoading.value = true;
  try {
    const res = await transferOrder({
      orderId: panelOrder.value.id,
      toUserId: transferTarget.value,
      reason: transferReason.value
    });
    if (res?.error) {
      notifyError(res.error, '转派失败');
      return;
    }
    window.$message?.success('转派成功');
    closePanel();
    await load();
  } catch (e) {
    logErr('[workbench] transfer failed:', e);
    window.$message?.error('转派失败，请重试');
  } finally {
    transferLoading.value = false;
  }
}
function openUrge(o: Api.Reservation.Order) {
  urgeTarget.value = o;
  urgeReason.value = '';
}
async function confirmUrge() {
  if (!urgeTarget.value || !urgeTarget.value.taskId || urgeLoading.value) return;
  urgeLoading.value = true;
  try {
    const res = await urgeWorkbenchTask(urgeTarget.value.taskId, urgeReason.value);
    if (res?.error) {
      notifyError(res.error, '催办失败');
      return;
    }
    window.$message?.success('已发送催办');
    urgeTarget.value = null;
    urgeReason.value = '';
    await load();
  } catch (e) {
    logErr('[workbench] urge failed:', e);
    window.$message?.error('催办失败，请重试');
  } finally {
    urgeLoading.value = false;
  }
}
function prevPage() {
  pageNum.value -= 1;
  load();
}
function nextPage() {
  pageNum.value += 1;
  load();
}
onMounted(() => {
  load();
  loadCounts();
});
</script>

<template>
  <div class="rsv-page rsv-wb">
    <RsvPageHead title="调度工作台" subtitle="待受理、待派单与 SLA 超时预警一屏处理" icon="desktop" eyebrow="履约执行">
      <template #actions>
        <NButton secondary :loading="loading" @click="refresh">
          <template #icon><RsvIcon name="refresh" :size="15" /></template>
          刷新
        </NButton>
      </template>
    </RsvPageHead>

    <section class="rsv-grid--stats rsv-wb__kpis">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="rsv-wb__kpi"
        :class="{ 'is-active': activeTab === tab }"
        @click="switchTab(tab)"
      >
        <RsvStat
          :label="tabName(tab)"
          :value="counts[tab] ?? 0"
          :icon="tabIcon(tab)"
          :tone="tabTone(tab)"
          :hint="tabHint(tab)"
        />
      </button>
    </section>

    <NTabs :value="activeTab" type="line" class="rsv-wb__tabs" @update:value="switchTab">
      <!-- 20261228-chenweihua：naive-ui 的 NTabs 只认 NTabPane 的 #tab 插槽，只写 :tab 属性在真实页面标签会空白 -->
      <NTabPane v-for="tab in tabs" :key="tab" :name="tab" :tab="tabName(tab)">
        <template #tab>
          {{ tabName(tab) }}
        </template>
      </NTabPane>
    </NTabs>

    <section class="rsv-panel rsv-wb__main">
      <div class="rsv-panel__head">
        <div class="rsv-toolbar rsv-toolbar__grow">
          <NInput
            :value="keyword"
            clearable
            class="rsv-toolbar__grow rsv-wb__search"
            placeholder="搜索服务名称、单号或申请人"
            @update:value="(v: string) => (keyword = v)"
            @keyup.enter="applySearch"
          >
            <template #prefix><RsvIcon name="search" :size="15" /></template>
          </NInput>
          <NButton secondary @click="applySearch">查询</NButton>
          <NButton v-if="keyword" quaternary @click="clearSearch">清空</NButton>
        </div>
        <span class="rsv-wb__count">
          共
          <strong>{{ total }}</strong>
          条
        </span>
      </div>

      <div class="rsv-panel__body rsv-wb__body">
        <div class="rsv-wb__list">
          <div v-if="loading && !rows.length" class="rsv-wb__sk" aria-busy="true">
            <div v-for="n in 3" :key="n" class="rsv-wb__sk-card">
              <NSkeleton text width="36%" :height="18" />
              <NSkeleton text :repeat="2" />
            </div>
          </div>
          <template v-else>
            <NAlert v-if="loadFailed && !rows.length" type="error" title="待办列表加载失败" class="rsv-wb__alert">
              请检查网络或稍后重试，已加载的数据不会受影响。
            </NAlert>
            <WorkbenchRow
              v-for="o in rows"
              :key="o.id"
              :order="o"
              :action-id="actionId"
              @accept="doAccept"
              @reject="openReject"
              @transfer="openTransferPanel"
              @urge="openUrge"
              @detail="goDetail"
              @dispatch="openPanel"
            />
            <NEmpty v-if="!rows.length" description="当前页签暂无待办任务" class="rsv-wb__empty" />
          </template>
        </div>

        <DispatchPanel
          v-if="panelOrder"
          :panel-order="panelOrder"
          :candidates="candidates"
          :panel-loading="panelLoading"
          :dispatching="dispatching"
          :auto-loading="autoLoading"
          :transfer-loading="transferLoading"
          :transfer-target="transferTarget"
          :transfer-reason="transferReason"
          :show-transfer="showTransfer"
          @close="closePanel"
          @dispatch-to="dispatchTo"
          @auto="doAutoDispatch"
          @toggle-transfer="showTransfer = !showTransfer"
          @change-transfer-target="(v: string) => (transferTarget = v)"
          @change-transfer-reason="(v: string) => (transferReason = v)"
          @confirm-transfer="doTransfer"
        />
      </div>

      <div class="rsv-wb__pager">
        <NButton size="small" secondary :disabled="pageNum <= 1" @click="prevPage">←</NButton>
        <NText depth="3">{{ pageNum }} / {{ pageCount }}</NText>
        <NButton size="small" secondary :disabled="pageNum >= pageCount" @click="nextPage">→</NButton>
      </div>
    </section>

    <WorkbenchDialogs
      :urge-target="urgeTarget"
      :urge-reason="urgeReason"
      :urge-loading="urgeLoading"
      :reject-target="rejectTarget"
      :reject-reason="rejectReason"
      :reject-loading="rejectLoading"
      @close-urge="urgeTarget = null"
      @change-urge-reason="(v: string) => (urgeReason = v)"
      @confirm-urge="confirmUrge"
      @close-reject="rejectTarget = null"
      @change-reject-reason="(v: string) => (rejectReason = v)"
      @confirm-reject="confirmReject"
    />
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：工作台页签上下间距收紧 */
.rsv-wb {
  gap: 12px;
}
.rsv-wb__tabs {
  margin: -4px 0;
}
.rsv-wb__kpis {
  margin: 0;
}
.rsv-wb__kpi {
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  border-radius: calc(var(--pv-radius) + 4px);
  transition: transform 0.15s ease;
}
.rsv-wb__kpi:hover {
  transform: translateY(-1px);
}
.rsv-wb__kpi.is-active :deep(.rsv-stat) {
  border-color: var(--pv-primary);
  box-shadow:
    0 0 0 2px var(--pv-primary-softer),
    var(--pv-shadow-sm);
}
.rsv-wb__count {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.rsv-wb__count strong {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.rsv-wb__body {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.rsv-wb__list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-wb__sk {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-wb__sk-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  background: var(--pv-surface);
}
.rsv-wb__alert {
  margin-bottom: 2px;
}
.rsv-wb__empty {
  padding: 42px 0;
}
.rsv-wb__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  padding: 10px 0 14px;
}
@media (max-width: 960px) {
  .rsv-wb__body {
    flex-direction: column;
  }
}
</style>
