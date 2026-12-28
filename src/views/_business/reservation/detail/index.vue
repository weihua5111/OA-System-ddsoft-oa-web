<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务详情 /reservation/detail?serviceId=：服务介绍 + 规则摘要 + 资源列表 + 多日可约时段。
 *
 * 20261228-chenweihua 重做：拆出 Hero/资源/时段/规则四个同目录子组件控制单文件行数，
 * 主文件负责取数、多日时段范围、选中态与下单跳转，补齐无 serviceId 引导与失败重试。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NSelect, NSkeleton } from 'naive-ui';
import { fetchResources, fetchServiceCatalog, fetchServiceDetail, fetchSlots } from '@/service/api/reservation';
import { addDays, localDateStr, useServiceRuntime } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { bizMeta, sceneIcon } from '../shared/meta';
import DetailHero from './DetailHero.vue';
import DetailResources from './DetailResources.vue';
import DetailSlots from './DetailSlots.vue';
import DetailRules from './DetailRules.vue';

const route = useRoute();
const router = useRouter();

const WEEK_LABEL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const DAY_SPAN = 7;

/** 日期文案：今天/明天特殊标注，其余显示 MM-DD */
function dayLabel(value: string, index: number) {
  if (index === 0) return '今天';
  if (index === 1) return '明天';
  return value.slice(5);
}

/** 未来 7 日选项：日期一律走本地时区，避免 UTC 口径导致早上 8 点前错一天 */
function buildDays() {
  return Array.from({ length: DAY_SPAN }, (_, i) => {
    const d = addDays(new Date(), i);
    const value = localDateStr(d);
    return { value, label: dayLabel(value, i), weekday: WEEK_LABEL[d.getDay()] };
  });
}

const dayOptions = buildDays();
const serviceId = (route.query.serviceId as string) ?? '';
const detail = ref<Api.Reservation.ServiceCatalogItem | null>(null);
const resources = ref<Api.Reservation.Resource[]>([]);
const slots = ref<Api.Reservation.Slot[]>([]);
const resourceId = ref('');
const selectedSlot = ref<string | null>(null);
const activeDay = ref(dayOptions[0].value);
const loading = ref(false);
const loadFailed = ref(false);
const serviceOptions = ref<Array<{ label: string; value: string }>>([]);
const pickingService = ref(false);
const pickingFailed = ref(false);

const runtime = useServiceRuntime(serviceId);
const config = computed(() => runtime.config.value);
const meta = computed(() => bizMeta(detail.value?.bizForm));
const heroIcon = computed(() => sceneIcon(detail.value?.sceneId, meta.value.icon));
/** 运行时配置优先，未就绪时回落服务目录上的时段模式 */
const effectiveSlotMode = computed<Api.Reservation.SlotMode>(
  () => config.value?.slotMode ?? detail.value?.slotMode ?? 'interval'
);
const quotaMode = computed(() => effectiveSlotMode.value === 'quota');

// 20261228-chenweihua：时段按当前选中资源过滤，避免多资源同一时刻重复展示
const visibleSlots = computed(() =>
  resourceId.value ? slots.value.filter(s => s.resourceId === resourceId.value) : slots.value
);

/** 今日无时段但其他日期有时段时，把选中日切到第一个有时段的日期 */
function syncActiveDay() {
  if (visibleSlots.value.some(s => s.slotTime.slice(0, 10) === activeDay.value)) return;
  const first = visibleSlots.value[0]?.slotTime?.slice(0, 10);
  if (first && dayOptions.some(d => d.value === first)) activeDay.value = first;
}

/** 切换资源：清理不属于该资源的已选时段 */
function selectResource(id: string) {
  resourceId.value = id;
  if (selectedSlot.value && !slots.value.some(s => s.id === selectedSlot.value && s.resourceId === id)) {
    selectedSlot.value = null;
  }
}

async function loadServiceOptions() {
  pickingService.value = true;
  pickingFailed.value = false;
  try {
    const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 100 });
    serviceOptions.value = (res?.data?.rows ?? []).map(s => ({ label: s.name, value: String(s.id) }));
  } catch (e) {
    // 20261228-chenweihua：服务选择器失败不白屏，展示可重试提示
    // eslint-disable-next-line no-console
    console.error('[detail] load service options failed:', e);
    pickingFailed.value = true;
    serviceOptions.value = [];
  } finally {
    pickingService.value = false;
  }
}

async function load() {
  if (!serviceId) return;
  loading.value = true;
  loadFailed.value = false;
  try {
    const from = dayOptions[0].value;
    const to = dayOptions[dayOptions.length - 1].value;
    const [d, r, s] = await Promise.all([
      fetchServiceDetail(serviceId),
      fetchResources({ pageNum: 1, pageSize: 50, serviceId }),
      fetchSlots({ serviceId, dateFrom: from, dateTo: to })
    ]);
    // 20261228-chenweihua：详情缺失/业务报错进入失败态，让用户能重试
    if (d.error || !d.data) {
      if (d.error) {
        // eslint-disable-next-line no-console
        console.error('[detail] load failed:', d.error);
      }
      loadFailed.value = true;
      return;
    }
    detail.value = d.data;
    resources.value = r.data?.rows ?? [];
    slots.value = s.data ?? [];
    // 20261228-chenweihua：默认选中首个资源（或带入的资源），时段列表只展示该资源的时段
    const queryResource = route.query.resourceId as string | undefined;
    resourceId.value =
      queryResource && resources.value.some(item => item.id === queryResource)
        ? queryResource
        : (resources.value[0]?.id ?? '');
    syncActiveDay();
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[detail] load failed:', e);
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function pickService(id: string | null | undefined) {
  if (!id) return;
  router.push({ path: '/reservation/detail', query: { serviceId: id } });
}

function goPlaza() {
  router.push('/reservation');
}

function goBook() {
  if (!serviceId) return;
  const q = new URLSearchParams({ serviceId });
  if (selectedSlot.value) q.set('slotId', selectedSlot.value);
  if (resourceId.value) q.set('resourceId', resourceId.value);
  router.push(`/reservation/book?${q.toString()}`);
}

function bookResource(r: Api.Reservation.Resource) {
  resourceId.value = r.id;
  goBook();
}

function goRecurring() {
  if (!serviceId) return;
  router.push(`/reservation/recurring?serviceId=${serviceId}`);
}

onMounted(() => {
  if (!serviceId) {
    loadServiceOptions();
    return;
  }
  load();
});
</script>

<template>
  <div class="rsv-page detail">
    <RsvPageHead
      :title="detail?.name || '服务详情'"
      :subtitle="detail?.summary || '查看服务开放规则、可约资源与时段'"
      :icon="detail ? heroIcon : 'info'"
      eyebrow="服务详情"
    >
      <template #actions>
        <NButton secondary @click="goPlaza">
          <template #icon>
            <RsvIcon name="grid" :size="15" />
          </template>
          返回广场
        </NButton>
      </template>
    </RsvPageHead>

    <!-- 未带 serviceId：服务选择引导 -->
    <section v-if="!serviceId" class="rsv-panel pick">
      <div class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="search" :size="16" />
          选择服务
        </span>
      </div>
      <div class="rsv-panel__body">
        <RsvEmpty icon="layers" title="请选择要查看的服务" description="也可以返回服务广场按场景浏览全部可预约服务">
          <div class="pick__form">
            <NSelect
              :options="serviceOptions"
              :loading="pickingService"
              filterable
              placeholder="请选择要查看的服务"
              @update:value="pickService"
            />
          </div>
          <p v-if="pickingFailed" class="pick__err">服务列表加载失败，请稍后重试</p>
          <div class="pick__actions">
            <NButton v-if="pickingFailed" type="primary" @click="loadServiceOptions">重新加载</NButton>
            <NButton type="primary" secondary @click="goPlaza">返回服务广场</NButton>
          </div>
        </RsvEmpty>
      </div>
    </section>

    <!-- 加载骨架 -->
    <section v-else-if="loading && !detail" class="rsv-panel loading" aria-busy="true">
      <div class="rsv-panel__body loading__body">
        <NSkeleton circle :width="52" :height="52" />
        <NSkeleton text width="45%" :height="22" />
        <NSkeleton text :repeat="2" />
      </div>
    </section>

    <!-- 加载失败：重试 -->
    <section v-else-if="loadFailed" class="rsv-panel">
      <RsvEmpty icon="warn" title="服务详情加载失败" description="请检查网络或稍后重试，可重新加载该服务详情">
        <NButton type="primary" @click="load">重新加载</NButton>
      </RsvEmpty>
    </section>

    <template v-else-if="detail">
      <DetailHero :service="detail" @book="goBook" @recurring="goRecurring" />
      <div class="rsv-grid--sidebar">
        <div class="detail-main">
          <DetailResources
            :resources="resources"
            :selected-id="resourceId"
            @update:selected-id="selectResource"
            @book="bookResource"
          />
          <DetailSlots
            :slots="visibleSlots"
            :slot-mode="effectiveSlotMode"
            :quota-mode="quotaMode"
            :config-ready="Boolean(config)"
            :selected-slot="selectedSlot"
            :active-day="activeDay"
            :day-options="dayOptions"
            @update:selected-slot="selectedSlot = $event"
            @update:active-day="activeDay = $event"
            @book="goBook"
          />
        </div>
        <DetailRules :config="config" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.pick__form {
  width: min(420px, 100%);
  margin: 0 auto;
}
.pick__err {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--pv-error);
}
.pick__actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
}
.loading__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.detail-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
</style>
