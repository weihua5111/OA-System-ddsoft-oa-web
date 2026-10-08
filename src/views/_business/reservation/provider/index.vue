<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 受约人工作台 /reservation/provider：任务四栏（待确认/待服务/服务中/已完成）。
 * hostCanModify=1 的服务在卡片上显示改期/改人入口（访客预约场景关键交互）。
 *
 * 依赖：workbench 接口、runtime hook（按服务取 hostCanModify）、StatusTag
 * 约束：Tab/按钮文案全部走配置；四栏是同一接口不同 tab，不做业务分支。
 * UI：NaiveUI（NTabs/NCard/NButton/NText/NEmpty/NSpace）
 */
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { fetchServiceRuntimeConfig, fetchWorkbenchPending } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';
import ScheduleCalendar from '../components/ScheduleCalendar.vue';

const router = useRouter();
const { t } = usePortalText();

/** 四栏 tab：与后端 workbench/pending 的 tab 约定一致 */
const tabs = ['pending_confirm', 'pending_service', 'serving', 'finished'] as const;
const activeTab = ref<string>('pending_confirm');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;

/**
 * 20261007-chenweihua: hostCanModify 必须按行内 serviceId 逐服务判断。
 * 不能在挂载时对空列表静态求值一次（旧写法永远 false）；
 * 这里维护 serviceId→布尔 的响应式映射，runtime.ts 的模块级缓存保证同一服务只发一次请求。
 */
const hostCanModifyMap = ref<Record<string, boolean>>({});

watch(
  () => [...new Set(rows.value.map(o => o.serviceId).filter((x): x is string => Boolean(x)))],
  ids => {
    ids.forEach(async sid => {
      if (hostCanModifyMap.value[sid] !== undefined) return;
      try {
        const res = await fetchServiceRuntimeConfig(sid);
        hostCanModifyMap.value[sid] = res.data?.hostCanModify ?? false;
      } catch (e) {
        // 20261008-审计修复：补 catch 防 Uncaught (in promise)
        // eslint-disable-next-line no-console
        console.error('[provider] fetch runtime config failed:', e);
      }
    });
  },
  { immediate: true }
);

/** 卡片级判断：未配置或后端未回 serviceId 时默认不显示改期/改人 */
function canModify(o: Api.Reservation.Order) {
  return o.serviceId ? (hostCanModifyMap.value[o.serviceId] ?? false) : false;
}

/** Tab 文案：nav.{tab_xxx} 缺失时退回 action 配置里对应的动作名 */
function tabName(tab: string) {
  const navKey = t('nav', `provider_${tab}`);
  if (navKey !== `provider_${tab}`) return navKey;
  return t('action', tab.replace('pending_', ''));
}

async function load() {
  try {
    const res = await fetchWorkbenchPending({ pageNum: pageNum.value, pageSize, tab: activeTab.value });
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[provider] load failed:', e);
    rows.value = [];
    total.value = 0;
  }
}

function switchTab(tab: string) {
  activeTab.value = tab;
  pageNum.value = 1;
  load();
}

function openDetail(id: string) {
  router.push(`/reservation/order-detail?id=${id}`);
}

/**
 * 改期/改人：进详情页后由动作栏处理，这里只带动作类型做入口跳转。
 * 20261007-chenweihua（P4 审计修复）：原实现两个按钮共用 openModify，
 * 只带 ?modify=1 —— 但详情页从头到尾没人读这个 query，用户点完回到原页，
 * 表现是「点了没反应」。必须带上具体动作，详情页才知道该弹改期还是改人面板。
 */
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

onMounted(load);
</script>

<template>
  <div class="rsv-provider">
    <!-- P4-17「我的日程」：日历在上、四栏在下。受约人先看整体安排，再钻某天的具体任务 -->
    <ScheduleCalendar class="rsv-provider__sched" />

    <NTabs :value="activeTab" type="line" @update:value="switchTab">
      <NTabPane v-for="tab in tabs" :key="tab" :name="tab" :tab="tabName(tab)" />
    </NTabs>

    <div class="rsv-provider__grid">
      <NCard v-for="o in rows" :key="o.id" size="small" class="rsv-provider__card" @click="openDetail(o.id)">
        <div class="rsv-provider__head">
          <strong>{{ o.serviceName }}</strong>
          <StatusTag :status="o.status" small />
        </div>
        <div class="rsv-provider__meta">
          <span>{{ o.orderNo }}</span>
          <span>{{ o.slotTime }}</span>
        </div>
        <!-- hostCanModify=1 时才出现改期/改人入口，文案走 actionLabels -->
        <NSpace v-if="canModify(o)" size="small" class="rsv-provider__acts" @click.stop>
          <NButton size="tiny" secondary type="primary" @click="openModify(o.id, 'reschedule')">
            {{ t('action', 'reschedule') }}
          </NButton>
          <NButton size="tiny" secondary type="primary" @click="openModify(o.id, 'transfer')">
            {{ t('action', 'transfer') }}
          </NButton>
        </NSpace>
      </NCard>
      <NEmpty v-if="!rows.length" description="--" class="rsv-provider__empty" />
    </div>

    <div class="rsv-provider__pager">
      <NButton size="small" secondary :disabled="pageNum <= 1" @click="prevPage">←</NButton>
      <NText depth="3">{{ pageNum }} / {{ Math.max(1, Math.ceil(total / pageSize)) }}</NText>
      <NButton size="small" secondary :disabled="pageNum >= Math.ceil(total / pageSize)" @click="nextPage">→</NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-provider__sched {
  margin-bottom: 16px;
}
.rsv-provider__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
}
.rsv-provider__card {
  cursor: pointer;
}
.rsv-provider__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.rsv-provider__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 8px;
  font-size: 12px;
  color: #64748b;
  font-variant-numeric: tabular-nums;
}
.rsv-provider__acts {
  margin-top: 10px;
}
.rsv-provider__empty {
  grid-column: 1 / -1;
  padding: 48px 0;
}
.rsv-provider__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
</style>
