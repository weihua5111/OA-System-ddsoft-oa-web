<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 我的单据 /reservation/my：Tab 按 bizForm 动态生成，Tab 名从 navLabels 取。
 * 列表展示状态标签与时段，点击进订单详情。
 *
 * 依赖：订单接口、StatusTag
 * 约束：Tab/动作文案全部走配置；筛选与状态映射不做业务分支。
 * UI：NaiveUI（NTabs/NCard/NButton/NText/NEmpty/NPagination）
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchOrderPage } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import StatusTag from '../components/StatusTag.vue';

const router = useRouter();
const { t } = usePortalText();

const bizForms: Api.Reservation.BizForm[] = ['booking', 'signup', 'workorder', 'repair', 'onsite'];
const activeTab = ref<Api.Reservation.BizForm>('booking');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;

/**
 * Tab 名：navLabels.{my_booking}/... → 通用档 my_{bizForm} → nav.my。
 * 20261007-chenweihua：通用档在 portal-copy.ts 的 COMMON_COPY.nav 里，
 * 五个形态的键都在，门户未配文案时也能显示正确名称。
 */
function tabName(f: Api.Reservation.BizForm) {
  return t('nav', `my_${f}`);
}

async function load() {
  try {
    const res = await fetchOrderPage({ pageNum: pageNum.value, pageSize, bizForm: activeTab.value });
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：flatRequest 对 biz 500 直接 re-throw，补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[my] load failed:', e);
    rows.value = [];
    total.value = 0;
  }
}

function switchTab(f: string) {
  activeTab.value = f as Api.Reservation.BizForm;
  pageNum.value = 1;
  load();
}

function open(id: string) {
  router.push(`/reservation/order-detail?id=${id}`);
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
  <div class="rsv-my">
    <!-- Tab 按形态动态生成 -->
    <NTabs :value="activeTab" type="line" @update:value="switchTab">
      <NTabPane v-for="f in bizForms" :key="f" :name="f" :tab="tabName(f)" />
    </NTabs>

    <div class="rsv-my__list">
      <NCard v-for="o in rows" :key="o.id" size="small" class="rsv-my__row" @click="open(o.id)">
        <div class="rsv-my__row-inner">
          <div class="rsv-my__main">
            <strong>{{ o.serviceName }}</strong>
            <NText depth="3" class="rsv-my__no">{{ o.orderNo }}</NText>
          </div>
          <NText depth="2" class="rsv-my__time">{{ o.slotTime }}</NText>
          <StatusTag :status="o.status" small />
        </div>
      </NCard>
      <NEmpty v-if="!rows.length" description="--" class="rsv-my__empty" />
    </div>

    <!-- 简易分页：上一页/下一页即可，避免引入重表格 -->
    <div class="rsv-my__pager">
      <NButton size="small" secondary :disabled="pageNum <= 1" @click="prevPage">←</NButton>
      <NText depth="3">{{ pageNum }} / {{ Math.max(1, Math.ceil(total / pageSize)) }}</NText>
      <NButton size="small" secondary :disabled="pageNum >= Math.ceil(total / pageSize)" @click="nextPage">→</NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-my__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-my__row {
  cursor: pointer;
}
.rsv-my__row-inner {
  display: flex;
  align-items: center;
  gap: 16px;
}
.rsv-my__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-my__main strong {
  font-size: 14px;
}
.rsv-my__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-my__time {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.rsv-my__empty {
  padding: 40px 0;
}
.rsv-my__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
</style>
