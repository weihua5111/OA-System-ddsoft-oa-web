<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务详情 /reservation/detail?serviceId=：介绍 + 资源列表 + 时段日历。
 * 环节裁剪与展示规则只读 ServiceRuntimeConfig。
 * UI：NaiveUI（NCard/NButton/NEmpty/NText）
 */
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchResources, fetchServiceDetail, fetchSlots } from '@/service/api/reservation';
import { localDateStr, usePortalText, useServiceRuntime } from '@/hooks/reservation';
import SlotCalendar from '../components/SlotCalendar.vue';

const route = useRoute();
const router = useRouter();
const { t } = usePortalText();

const serviceId = (route.query.serviceId as string) ?? '';
const detail = ref<Api.Reservation.ServiceCatalogItem | null>(null);
const resources = ref<Api.Reservation.Resource[]>([]);
const slots = ref<Api.Reservation.Slot[]>([]);
const resourceId = ref<string>('');
const selectedSlot = ref<string | null>(null);

const runtime = useServiceRuntime(serviceId);

onMounted(async () => {
  try {
    const [d, r, s] = await Promise.all([
      fetchServiceDetail(serviceId),
      fetchResources({ pageNum: 1, pageSize: 50, serviceId }),
      fetchSlots({ serviceId, dateFrom: localDateStr(), dateTo: localDateStr() })
    ]);
    detail.value = d.data;
    resources.value = r.data?.rows ?? [];
    slots.value = s.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[detail] load failed:', e);
  }
});

function goBook() {
  const q = new URLSearchParams({ serviceId });
  if (selectedSlot.value) q.set('slotId', selectedSlot.value);
  if (resourceId.value) q.set('resourceId', resourceId.value);
  router.push(`/reservation/book?${q.toString()}`);
}
</script>

<template>
  <div class="rsv-detail">
    <header class="rsv-detail__head">
      <div>
        <h1>{{ detail?.name }}</h1>
        <p v-if="detail?.description">{{ detail.description }}</p>
      </div>
      <NButton type="primary" size="large" @click="goBook">{{ t('action', 'book') }}</NButton>
    </header>

    <section class="rsv-detail__section">
      <h2>{{ t('nav', 'services') }}</h2>
      <div class="rsv-detail__resources">
        <NCard
          v-for="r in resources"
          :key="r.id"
          size="small"
          :class="{ 'rsv-detail__resource--active': resourceId === r.id }"
          class="rsv-detail__resource"
          @click="resourceId = r.id"
        >
          <strong>{{ r.name }}</strong>
          <NText depth="3" class="rsv-detail__resource-summary">{{ r.summary }}</NText>
        </NCard>
      </div>
    </section>

    <NCard
      v-if="runtime.config.value && runtime.config.value.slotMode !== 'quota'"
      size="small"
      class="rsv-detail__section"
      :title="t('nav', 'slot')"
    >
      <SlotCalendar v-model="selectedSlot" :slots="slots" :slot-mode="runtime.config.value.slotMode" />
    </NCard>
  </div>
</template>

<style scoped>
.rsv-detail__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid rgb(0 0 0 / 8%);
}
.rsv-detail__head h1 {
  font-size: 22px;
  margin: 0 0 6px;
}
.rsv-detail__head p {
  color: var(--text-3);
  margin: 0;
  font-size: 13px;
}
.rsv-detail__section {
  margin-top: 20px;
}
.rsv-detail__section h2 {
  font-size: 15px;
  margin: 0 0 10px;
}
.rsv-detail__resources {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 10px;
}
.rsv-detail__resource {
  cursor: pointer;
}
.rsv-detail__resource--active {
  /* 20261007-chenweihua（P4 审计修复）：原为 var(--n-primary-color)，跟的是应用级主题色，
     不是门户主色——换肤后选中态不变色。改用门户契约变量。 */
  border-color: var(--rsv-primary, #0ea5e9);
}
.rsv-detail__resource-summary {
  display: block;
  font-size: 12px;
  margin-top: 4px;
}
</style>
