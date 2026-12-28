<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 受约人工作台 /reservation/provider：四栏任务（待确认/待服务/服务中/已完成）+ KPI + 日程。
 * 依赖：workbench 接口、runtime hook（hostCanModify）、StatusTag、ScheduleCalendar。
 * 约束：四栏同一接口不同 tab；改期/改人受 hostCanModify 控制；拒单必须填写原因。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NEmpty, NInput, NModal, NRadioButton, NRadioGroup, NSkeleton, NText } from 'naive-ui';
import { fetchServiceRuntimeConfig, fetchWorkbenchPending, handleProviderTask } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvStat from '../components/RsvStat.vue';
import RsvIcon from '../components/RsvIcon.vue';
import StatusTag from '../components/StatusTag.vue';
import ScheduleCalendar from '../components/ScheduleCalendar.vue';
import { shortTime } from '../shared/meta';

const router = useRouter();
const { t } = usePortalText();
const tabs = ['pending_confirm', 'pending_service', 'serving', 'finished'] as const;
const activeTab = ref<string>('pending_confirm');
/**
 * 20261228-chenweihua：任务列表与日程日历改为分段切换，只展示其中一个，默认展示任务列表。
 * naive-ui 2.45.3 没有 NSegmented，使用 NRadioGroup + NRadioButton 实现分段器。
 */
const viewMode = ref<'tasks' | 'calendar'>('tasks');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;
const loading = ref(false);
const loadFailed = ref(false);
const counts = ref<Record<string, number>>({});
const hostCanModifyMap = ref<Record<string, boolean>>({});
const rejectVisible = ref(false);
const rejectTaskId = ref('');
const rejectReason = ref('');
const handling = ref(false);
const schedKey = ref(0);
const PRIO_LABEL: Record<string, string> = { urgent: '紧急', high: '高', normal: '普通', low: '低' };
const TAB_ICON: Record<string, string> = {
  pending_confirm: 'flag',
  pending_service: 'calendar',
  serving: 'play',
  finished: 'check'
};
const TAB_TONE: Record<string, 'primary' | 'info' | 'warning' | 'success'> = {
  pending_confirm: 'warning',
  pending_service: 'primary',
  serving: 'info',
  finished: 'success'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

function prioLabel(prio?: string) {
  return prio ? (PRIO_LABEL[prio] ?? prio) : '普通';
}
function tabIcon(tab: string) {
  return TAB_ICON[tab] ?? 'list';
}
function tabTone(tab: string) {
  return TAB_TONE[tab] ?? 'primary';
}
function actionLabel(key: string, fallback: string) {
  const text = t('action', key);
  return text === key ? fallback : text;
}
/** Tab 文案：nav.provider_* 缺失时退回 action 配置里对应的动作名 */
function tabName(tab: string) {
  const navKey = t('nav', `provider_${tab}`);
  if (navKey !== `provider_${tab}`) return navKey;
  return t('action', tab.replace('pending_', ''));
}
/** 20261228-chenweihua：页签文案拼接任务数量，格式如「待我服务(5)」 */
function tabLabel(tab: string) {
  return `${tabName(tab)}(${counts.value[tab] ?? 0})`;
}

watch(
  () => [...new Set(rows.value.map(o => o.serviceId).filter((x): x is string => Boolean(x)))],
  ids => {
    ids.forEach(async sid => {
      if (hostCanModifyMap.value[sid] !== undefined) return;
      try {
        const res = await fetchServiceRuntimeConfig(sid);
        hostCanModifyMap.value[sid] = res?.data?.hostCanModify ?? false;
      } catch (e) {
        // 20261008-审计修复：补 catch 防 Uncaught (in promise)
        // eslint-disable-next-line no-console
        console.error('[provider] fetch runtime config failed:', e);
      }
    });
  },
  { immediate: true }
);

function canModify(o: Api.Reservation.Order) {
  return o.serviceId ? (hostCanModifyMap.value[o.serviceId] ?? false) : false;
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchWorkbenchPending({ pageNum: pageNum.value, pageSize, tab: activeTab.value });
    rows.value = res?.data?.rows ?? [];
    total.value = res?.data?.total ?? 0;
    counts.value[activeTab.value] = total.value;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[provider] load failed:', e);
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
  // 20261228-chenweihua：点击统计卡切换任务页签时，同步回到任务列表视图
  viewMode.value = 'tasks';
  load();
}
function openDetail(id: string) {
  router.push(`/reservation/order-detail?id=${id}`);
}
/** 改期/改人带具体 action 跳详情，详情页据此弹出对应面板 */
function openModify(id: string, action: 'reschedule' | 'transfer') {
  router.push({ path: '/reservation/order-detail', query: { id, action } });
}
function prevPage() {
  pageNum.value -= 1;
  load();
}
function nextPage() {
  pageNum.value += 1;
  load();
}

async function acceptTask(o: Api.Reservation.Order) {
  if (!o.taskId || handling.value) return;
  handling.value = true;
  try {
    const res = await handleProviderTask({ taskId: o.taskId, action: 'accept' });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '接单失败');
      return;
    }
    window.$message?.success('接单成功');
    schedKey.value += 1;
    await load();
    // 20261228-chenweihua：页签显示数量，操作后同步刷新各页签计数
    loadCounts();
  } catch (e) {
    // 20261009-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[provider] accept failed:', e);
    window.$message?.error('接单失败，请重试');
  } finally {
    handling.value = false;
  }
}

function openReject(o: Api.Reservation.Order) {
  if (!o.taskId) return;
  rejectTaskId.value = o.taskId;
  rejectReason.value = '';
  rejectVisible.value = true;
}

async function confirmReject() {
  if (!rejectTaskId.value || !rejectReason.value || handling.value) return;
  handling.value = true;
  try {
    const res = await handleProviderTask({ taskId: rejectTaskId.value, action: 'reject', opinion: rejectReason.value });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '拒单失败');
      return;
    }
    window.$message?.success('已拒单');
    rejectVisible.value = false;
    schedKey.value += 1;
    await load();
    // 20261228-chenweihua：页签显示数量，操作后同步刷新各页签计数
    loadCounts();
  } catch (e) {
    // 20261009-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[provider] reject failed:', e);
    window.$message?.error('拒单失败，请重试');
  } finally {
    handling.value = false;
  }
}

onMounted(() => {
  load();
  loadCounts();
});
</script>

<template>
  <div class="rsv-page rsv-provider">
    <RsvPageHead title="受约人工作台" subtitle="接单、拒单与任务日程一屏处理" icon="user">
      <!-- 20261228-chenweihua：任务列表 / 日程日历分段切换放到页头中间，默认展示任务列表 -->
      <template #center>
        <NRadioGroup
          :value="viewMode"
          size="small"
          option-type="button"
          class="rsv-provider__seg"
          @update:value="(v: 'tasks' | 'calendar') => (viewMode = v)"
        >
          <NRadioButton value="tasks">任务列表</NRadioButton>
          <NRadioButton value="calendar">日程日历</NRadioButton>
        </NRadioGroup>
      </template>
      <template #actions>
        <NButton secondary :loading="loading" @click="refresh">
          <template #icon><RsvIcon name="refresh" :size="15" /></template>
          刷新
        </NButton>
      </template>
    </RsvPageHead>

    <section class="rsv-grid--stats">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="rsv-provider__kpi"
        :class="{ 'is-active': activeTab === tab }"
        @click="switchTab(tab)"
      >
        <RsvStat
          :label="tabName(tab)"
          :value="counts[tab] ?? 0"
          :icon="tabIcon(tab)"
          :tone="tabTone(tab)"
          hint="点击切换任务页签"
        />
      </button>
    </section>

    <!-- 20261228-chenweihua：日程与任务列表二选一展示，避免同屏内容过多看不全 -->
    <ScheduleCalendar v-if="viewMode === 'calendar'" :key="schedKey" class="rsv-provider__sched" />

    <section v-if="viewMode === 'tasks'" class="rsv-panel rsv-provider__panel">
      <NTabs :value="activeTab" type="line" @update:value="switchTab">
        <!-- 20261228-chenweihua：naive-ui 只渲染 NTabPane 的 #tab 插槽，仅写 :tab 属性时真实页面页签文字空白 -->
        <NTabPane v-for="tab in tabs" :key="tab" :name="tab" :tab="tabLabel(tab)">
          <template #tab>
            {{ tabLabel(tab) }}
          </template>
        </NTabPane>
      </NTabs>
      <div class="rsv-panel__body">
        <div v-if="loading && !rows.length" class="rsv-provider__grid">
          <div v-for="n in 3" :key="n" class="rsv-provider__sk">
            <NSkeleton text width="42%" :height="18" />
            <NSkeleton text :repeat="2" />
          </div>
        </div>
        <template v-else>
          <NAlert v-if="loadFailed && !rows.length" type="error" title="待办任务加载失败" class="rsv-provider__alert">
            请检查网络后重试，已加载的数据不会受影响。
          </NAlert>
          <div class="rsv-provider__grid">
            <NCard v-for="o in rows" :key="o.id" size="small" class="rsv-provider__card" @click="openDetail(o.id)">
              <div class="rsv-provider__head">
                <strong>{{ o.serviceName }}</strong>
                <StatusTag :status="o.status || ''" small />
              </div>
              <div class="rsv-provider__meta">
                <span class="rsv-provider__no">
                  <RsvIcon name="file" :size="12" />
                  {{ o.orderNo }}
                </span>
                <span>
                  <RsvIcon name="user" :size="12" />
                  申请人 {{ o.applicantName || '--' }}
                </span>
                <span>
                  <RsvIcon name="clock" :size="12" />
                  {{ shortTime(o.slotTime) }}
                </span>
                <span>
                  <RsvIcon name="pin" :size="12" />
                  {{ o.deptName || '--' }}
                </span>
              </div>
              <div class="rsv-provider__chips">
                <span
                  class="rsv-chip"
                  :class="o.prio === 'urgent' ? 'rsv-chip--danger' : o.prio === 'high' ? 'rsv-chip--warning' : ''"
                >
                  {{ prioLabel(o.prio) }}
                </span>
                <span v-if="o.providerUserName" class="rsv-chip">{{ o.providerUserName }}</span>
              </div>
              <div v-if="canModify(o)" class="rsv-provider__acts" @click.stop>
                <NButton size="tiny" secondary type="primary" @click="openModify(o.id, 'reschedule')">
                  {{ t('action', 'reschedule') }}
                </NButton>
                <NButton size="tiny" secondary type="primary" @click="openModify(o.id, 'transfer')">
                  {{ t('action', 'transfer') }}
                </NButton>
              </div>
              <div v-if="activeTab === 'pending_confirm' && o.taskId" class="rsv-provider__acts" @click.stop>
                <NButton size="tiny" type="primary" :loading="handling" @click="acceptTask(o)">
                  {{ actionLabel('provider_confirm', '接单') }}
                </NButton>
                <NButton size="tiny" secondary type="warning" :disabled="handling" @click="openReject(o)">
                  {{ t('action', 'provider_reject') }}
                </NButton>
              </div>
              <div class="rsv-provider__foot">
                <button type="button" class="rsv-provider__detail" @click.stop="openDetail(o.id)">查看详情 →</button>
              </div>
            </NCard>
            <NEmpty v-if="!rows.length" description="当前页签暂无待办任务" class="rsv-provider__empty" />
          </div>
        </template>
      </div>
    </section>

    <div v-if="viewMode === 'tasks'" class="rsv-provider__pager">
      <NButton size="small" secondary :disabled="pageNum <= 1" @click="prevPage">←</NButton>
      <NText depth="3">{{ pageNum }} / {{ pageCount }}</NText>
      <NButton size="small" secondary :disabled="pageNum >= pageCount" @click="nextPage">→</NButton>
    </div>

    <!-- 拒单原因：后端 reject 分支强校验 opinion -->
    <NModal
      :show="rejectVisible"
      preset="dialog"
      :title="t('action', 'provider_reject')"
      class="rsv-provider__modal"
      @update:show="(v: boolean) => (rejectVisible = v)"
    >
      <NText depth="2" class="rsv-provider__reject-tip">请填写拒单原因，提交后将释放该任务并通知调度员。</NText>
      <NInput
        :value="rejectReason"
        type="textarea"
        :rows="4"
        placeholder="例如：时间冲突 / 技能不匹配"
        @update:value="(v: string) => (rejectReason = v)"
      />
      <template #action>
        <NButton size="small" @click="rejectVisible = false">×</NButton>
        <NButton type="primary" size="small" :disabled="!rejectReason" :loading="handling" @click="confirmReject">
          {{ t('action', 'confirm') }}
        </NButton>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.rsv-provider__kpi {
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  border-radius: calc(var(--pv-radius) + 4px);
  transition: transform 0.15s ease;
}
.rsv-provider__kpi:hover {
  transform: translateY(-1px);
}
.rsv-provider__kpi.is-active :deep(.rsv-stat) {
  border-color: var(--pv-primary);
  box-shadow:
    0 0 0 2px var(--pv-primary-softer),
    var(--pv-shadow-sm);
}
.rsv-provider__seg {
  flex: none;
}
/* 20261228-chenweihua：分段器按钮文字垂直水平居中，修正默认行高造成的偏上 */
.rsv-provider__seg :deep(.n-radio-button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.rsv-provider__seg :deep(.n-radio__label) {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}
.rsv-provider__sched {
  margin-bottom: 14px;
}
.rsv-provider__panel {
  overflow: hidden;
}
/* 20261228-chenweihua：服务商待办页签左右留白 12px */
.rsv-provider__panel :deep(.n-tabs-nav-scroll-content) {
  padding-left: 12px;
  padding-right: 12px;
}
.rsv-provider__alert {
  margin-bottom: 12px;
}
.rsv-provider__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 12px;
}
.rsv-provider__sk {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  background: var(--pv-surface);
}
.rsv-provider__card {
  cursor: pointer;
  border-radius: calc(var(--pv-radius) + 2px);
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}
.rsv-provider__card:hover {
  transform: translateY(-2px);
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-md);
}
.rsv-provider__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  font-size: 14px;
}
.rsv-provider__head strong {
  color: var(--pv-text);
  line-height: 1.4;
}
.rsv-provider__meta {
  display: grid;
  grid-template-columns: 1fr;
  gap: 4px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-provider__meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.rsv-provider__no {
  color: var(--pv-text-2);
}
.rsv-provider__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.rsv-provider__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.rsv-provider__foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.rsv-provider__detail {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.rsv-provider__detail:hover {
  text-decoration: underline;
}
.rsv-provider__empty {
  grid-column: 1 / -1;
  padding: 42px 0;
}
.rsv-provider__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
}
.rsv-provider__reject-tip {
  display: block;
  margin-bottom: 10px;
  font-size: 12px;
}
</style>

<style>
/* 20261228-chenweihua：弹层内容被 teleport 到 body，scoped 样式作用不到，统一用唯一前缀类控制宽度 */
.rsv-provider__modal {
  width: 420px;
}
</style>
