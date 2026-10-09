<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 派单工作台 /reservation/workbench：待受理/待派单双 Tab + 派单面板。
 * 派单面板展示候选受约人及命中原因（能力匹配/负载最低/距离最近），支持手动/自动派单与转派。
 *
 * 依赖：workbench 接口（pending/manual/auto/transfer）
 * 约束：Tab 与按钮文案走配置；候选的 matchReason 由后端聚合，前端只展示。
 * UI：NaiveUI（NTabs/NCard/NButton/NInput/NTag/NEmpty/NSpin/NPagination）
 */
import { onMounted, ref } from 'vue';
import {
  fetchDispatchCandidates,
  fetchWorkbenchPending,
  manualDispatch,
  transferOrder,
  urgeWorkbenchTask
} from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const tabs = ['pending_accept', 'pending_dispatch', 'sla_warn'] as const;
const activeTab = ref<string>('pending_dispatch');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;

/** 派单面板状态：当前操作的订单 + 候选列表 */
const panelOrder = ref<Api.Reservation.Order | null>(null);
const candidates = ref<Api.Reservation.DispatchCandidate[]>([]);
const panelLoading = ref(false);
const transferTarget = ref('');
const transferReason = ref('');
const showTransfer = ref(false);

/** 催办弹窗态：目标订单 + 催办原因 */
const urgeTarget = ref<Api.Reservation.Order | null>(null);
const urgeReason = ref('');
const urgeLoading = ref(false);

function openUrge(o: Api.Reservation.Order) {
  urgeTarget.value = o;
  urgeReason.value = '';
}

async function confirmUrge() {
  if (!urgeTarget.value || !urgeTarget.value.taskId) return;
  urgeLoading.value = true;
  try {
    // 20261009-audit：接出催办入口（P4-受理催办）；taskId 由后端 workbenchPending 补齐
    const res = await urgeWorkbenchTask(urgeTarget.value.taskId, urgeReason.value);
    if (!res.error) {
      urgeTarget.value = null;
      urgeReason.value = '';
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[workbench] urge failed:', e);
  } finally {
    urgeLoading.value = false;
  }
}

function tabName(tab: string) {
  return t('nav', `wb_${tab}`) !== `wb_${tab}` ? t('nav', `wb_${tab}`) : t('nav', tab);
}

async function load() {
  // 20261008-审计修复：flatRequest 对 biz 500 直接 re-throw，原实现无 catch
  // 会抛 Uncaught (in promise)；失败时清空列表并保留 total，避免页面白屏。
  try {
    const res = await fetchWorkbenchPending({ pageNum: pageNum.value, pageSize, tab: activeTab.value });
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[workbench] load failed:', e);
    rows.value = [];
    total.value = 0;
  }
}

function switchTab(tab: string) {
  activeTab.value = tab;
  pageNum.value = 1;
  closePanel();
  load();
}

/**
 * 打开派单面板：候选走只读的 /dispatch/candidates（与 auto 同一套规则链，但不改单）。
 * 20261007-chenweihua（P4 审计修复）：原实现调的是 POST /dispatch/auto——
 * 那会**真实执行自动派单**，即「打开面板」这个动作本身就把单派了出去，
 * 派单员只是想看看候选，订单却已被改；且返回类型（DispatchResultVO）与前端声明的
 * DispatchCandidate[] 不符，候选列表必然渲染为空。
 */
async function openPanel(order: Api.Reservation.Order) {
  panelOrder.value = order;
  candidates.value = [];
  panelLoading.value = true;
  try {
    const res = await fetchDispatchCandidates(order.id);
    candidates.value = res.data ?? [];
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[workbench] load candidates failed:', e);
    candidates.value = [];
  } finally {
    panelLoading.value = false;
  }
}

function closePanel() {
  panelOrder.value = null;
  candidates.value = [];
  showTransfer.value = false;
}

async function dispatchTo(userId: string) {
  if (!panelOrder.value) return;
  try {
    const res = await manualDispatch({ orderId: panelOrder.value.id, providerUserId: userId });
    if (!res.error) {
      closePanel();
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[workbench] dispatch failed:', e);
  }
}

async function doTransfer() {
  if (!panelOrder.value || !transferTarget.value) return;
  try {
    const res = await transferOrder({
      orderId: panelOrder.value.id,
      toUserId: transferTarget.value,
      reason: transferReason.value
    });
    if (!res.error) {
      showTransfer.value = false;
      transferTarget.value = '';
      transferReason.value = '';
      closePanel();
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[workbench] transfer failed:', e);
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

onMounted(load);
</script>

<template>
  <div class="rsv-wb">
    <NTabs :value="activeTab" type="line" @update:value="switchTab">
      <NTabPane v-for="tab in tabs" :key="tab" :name="tab" :tab="tabName(tab)" />
    </NTabs>

    <div class="rsv-wb__body">
      <div class="rsv-wb__list">
        <NCard v-for="o in rows" :key="o.id" size="small" :bordered="true" class="rsv-wb__row">
          <div class="rsv-wb__row-inner">
            <div class="rsv-wb__main">
              <strong>{{ o.serviceName }}</strong>
              <NText depth="3" class="rsv-wb__no">{{ o.orderNo }} · {{ o.applicantName }} · {{ o.deptName }}</NText>
            </div>
            <NTag v-if="o.slaResolveAt" type="warning" size="small" :bordered="false">{{ o.slaResolveAt }}</NTag>
            <NButton v-if="o.taskId" size="small" secondary @click="openUrge(o)">{{ t('action', 'urge') }}</NButton>
            <NButton type="primary" size="small" @click="openPanel(o)">{{ t('action', 'dispatch') }}</NButton>
          </div>
        </NCard>
        <NEmpty v-if="!rows.length" description="--" class="rsv-wb__empty" />
      </div>

      <!-- 派单面板：候选 + 命中原因 + 转派 -->
      <NCard v-if="panelOrder" size="small" class="rsv-wb__panel">
        <template #header>
          <span class="rsv-wb__panel-title">{{ panelOrder.orderNo }}</span>
        </template>
        <template #header-extra>
          <NButton quaternary circle size="tiny" @click="closePanel">×</NButton>
        </template>
        <NSpin v-if="panelLoading" class="rsv-wb__loading" />
        <template v-else>
          <div v-for="c in candidates" :key="c.userId" class="rsv-wb__cand">
            <div class="rsv-wb__cand-main">
              <strong>{{ c.userName }}</strong>
              <NText type="info" depth="2" class="rsv-wb__reason">{{ c.matchReason }}</NText>
            </div>
            <NText depth="3" class="rsv-wb__load">{{ c.loadToday }}</NText>
            <NButton size="tiny" secondary type="primary" @click="dispatchTo(c.userId)">
              {{ t('action', 'dispatch') }}
            </NButton>
          </div>
          <NButton dashed block size="tiny" class="rsv-wb__transfer-btn" @click="showTransfer = !showTransfer">
            {{ t('action', 'transfer') }}
          </NButton>
          <div v-if="showTransfer" class="rsv-wb__transfer">
            <NInput
              :value="transferTarget"
              :placeholder="t('nav', 'f_user_id')"
              size="small"
              @update:value="(v: any) => (transferTarget = v)"
            />
            <NInput
              :value="transferReason"
              :placeholder="t('action', 'reason')"
              size="small"
              @update:value="(v: any) => (transferReason = v)"
            />
            <NButton type="primary" size="small" @click="doTransfer">{{ t('action', 'confirm') }}</NButton>
          </div>
        </template>
      </NCard>
    </div>

    <!-- 催办弹窗：受理超时/待处理提醒，后端记录催办流水 -->
    <NModal
      :show="!!urgeTarget"
      :title="t('action', 'urge')"
      preset="card"
      :style="{ width: '420px' }"
      @update:show="(v: boolean) => !v && (urgeTarget = null)"
    >
      <NText v-if="urgeTarget" depth="2" class="rsv-wb__urge-tip">
        {{ urgeTarget.orderNo }} · {{ urgeTarget.serviceName }}
      </NText>
      <NInput
        :value="urgeReason"
        type="textarea"
        :rows="3"
        :placeholder="t('action', 'reason')"
        class="rsv-wb__urge-input"
        @update:value="(v: string) => (urgeReason = v)"
      />
      <template #footer>
        <NSpace justify="end" :size="8">
          <NButton size="small" quaternary @click="urgeTarget = null">{{ t('action', 'cancel') }}</NButton>
          <NButton size="small" type="primary" :loading="urgeLoading" @click="confirmUrge">
            {{ t('action', 'confirm') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <div class="rsv-wb__pager">
      <NButton size="small" secondary :disabled="pageNum <= 1" @click="prevPage">←</NButton>
      <NText depth="3">{{ pageNum }} / {{ Math.max(1, Math.ceil(total / pageSize)) }}</NText>
      <NButton size="small" secondary :disabled="pageNum >= Math.ceil(total / pageSize)" @click="nextPage">→</NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-wb__body {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.rsv-wb__list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-wb__row-inner {
  display: flex;
  align-items: center;
  gap: 16px;
}
.rsv-wb__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-wb__main strong {
  font-size: 14px;
}
.rsv-wb__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-wb__panel {
  width: 320px;
  position: sticky;
  top: 12px;
}
.rsv-wb__panel-title {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.rsv-wb__loading {
  display: block;
  padding: 24px 0;
}
.rsv-wb__cand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid rgb(0 0 0 / 6%);
}
.rsv-wb__cand-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-wb__cand-main strong {
  font-size: 13px;
}
.rsv-wb__reason {
  font-size: 12px;
}
.rsv-wb__load {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-wb__transfer-btn {
  margin-top: 10px;
  font-size: 12px;
}
.rsv-wb__transfer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}
.rsv-wb__empty {
  padding: 48px 0;
}
.rsv-wb__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
</style>
