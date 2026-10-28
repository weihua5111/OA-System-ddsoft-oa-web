<script setup lang="ts">
/**
 * 客户详情 · 客户动态时间轴
 *
 * 20261027-chenweihua：原型的「客户动态」是一段按日期分组的时间轴，条目分五类：
 * 跟进 / 资料 / 商机 / 合同 / 联系人。顶部有「写跟进 / 只看跟进」两个动作。
 *
 * <p>实现口径：库里能直接取到的是跟进记录、商机、订单、联系人四类；
 * 「资料」（客户资料变更）与「合同」需要变更流水表与合同表，本轮没有 ——
 * 页面上照原型的结构给出这两类的入口，但明确标注无数据源，不塞假条目。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { crmContactApi, crmFollowupApi, crmOpportunityApi, crmOrderApi } from '@/service/api/cmrs';
import { CRM_BIZ_TYPE_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmContact, CrmFollowType, CrmFollowup, CrmOpportunity, CrmOrder } from '@/types/api/cmrs';

interface Props {
  /** 客户 id */
  customerId: string;
}

const props = defineProps<Props>();

/** 动态条目类型（对应原型的五类） */
type DynamicKind = 'followup' | 'profile' | 'opportunity' | 'contract' | 'contact';

interface DynamicItem {
  id: string;
  kind: DynamicKind;
  kindLabel: string;
  title: string;
  operator: string;
  time: string;
}

const followups = ref<CrmFollowup[]>([]);
const opportunities = ref<CrmOpportunity[]>([]);
const orders = ref<CrmOrder[]>([]);
const contacts = ref<CrmContact[]>([]);
const loading = ref(false);
/** 「只看跟进」：打开后只显示跟进类动态 */
const onlyFollowup = ref(false);

async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    const [followupRes, oppRes, orderRes, contactRes] = await Promise.all([
      crmFollowupApi.page({ bizType: 'customer', bizId: props.customerId, pageNum: 1, pageSize: 50 }),
      crmOpportunityApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 50 }),
      crmOrderApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 50 }),
      crmContactApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 50 })
    ]);
    followups.value = followupRes.rows;
    opportunities.value = oppRes.rows;
    orders.value = orderRes.rows;
    contacts.value = contactRes.rows;
  } catch {
    // 20261027-chenweihua：请求层已冒泡，这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 把四类数据摊平成统一的时间线条目 */
const items = computed<DynamicItem[]>(() => {
  const list: DynamicItem[] = [];
  followups.value.forEach(row => {
    list.push({
      id: `f-${row.id}`,
      kind: 'followup',
      kindLabel: '跟进',
      title: row.content,
      operator: formatCrmText(row.creatorName),
      time: formatCrmDateTime(row.followTime)
    });
  });
  opportunities.value.forEach(row => {
    list.push({
      id: `o-${row.id}`,
      kind: 'opportunity',
      kindLabel: '商机',
      title: `新增商机 ${row.oppName}`,
      operator: formatCrmText(row.ownerName),
      time: formatCrmDateTime(row.createTime)
    });
  });
  orders.value.forEach(row => {
    list.push({
      id: `d-${row.id}`,
      kind: 'opportunity',
      kindLabel: '订单',
      title: `新增订单 ${row.orderName}`,
      operator: formatCrmText(row.ownerName),
      time: formatCrmDateTime(row.createTime)
    });
  });
  contacts.value.forEach(row => {
    list.push({
      id: `c-${row.id}`,
      kind: 'contact',
      kindLabel: '联系人',
      title: `新增联系人 ${row.contactName}`,
      operator: formatCrmText(row.ownerName),
      time: formatCrmDateTime(row.createTime)
    });
  });
  const filtered = onlyFollowup.value ? list.filter(item => item.kind === 'followup') : list;
  return filtered.sort((left, right) => (left.time < right.time ? 1 : -1));
});

/** 按日期分组（原型是 03-23 这样的日期小标题） */
const groups = computed(() => {
  const buckets = new Map<string, DynamicItem[]>();
  items.value.forEach(item => {
    const day = item.time.slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) {
      bucket.push(item);
      return;
    }
    buckets.set(day, [item]);
  });
  return [...buckets.entries()].map(([day, list]) => ({ day, label: day.slice(5), list }));
});

/** 跟进类型中文 */
function followTypeLabel(type?: string | null): string {
  if (!type) return '—';
  return CRM_FOLLOW_TYPE_LABEL[type as CrmFollowType] ?? type;
}

watch(
  () => props.customerId,
  () => loadData().catch(() => undefined)
);

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <div class="crm-customer-dynamic">
    <NSpace :size="8" align="center" class="crm-customer-dynamic__actions">
      <NButton size="small" @click="onlyFollowup = !onlyFollowup">
        {{ onlyFollowup ? '显示全部动态' : '只看跟进' }}
      </NButton>
      <NText depth="3" class="crm-customer-dynamic__note">
        原型的「资料变更 / 合同」两类动态需要变更流水表与合同表，本轮暂无数据源
      </NText>
    </NSpace>

    <NSpin v-if="loading" size="small" />
    <NEmpty v-else-if="!groups.length" description="暂无客户动态" />

    <section v-for="group in groups" :key="group.day" class="crm-customer-dynamic__group">
      <h4 class="crm-customer-dynamic__day">{{ group.label }}</h4>
      <NCard v-for="item in group.list" :key="item.id" size="small" class="crm-customer-dynamic__item">
        <p class="crm-customer-dynamic__title">{{ item.title }}</p>
        <div class="crm-customer-dynamic__meta">
          <NTag size="small" :bordered="false">{{ item.kindLabel }}</NTag>
          <span>{{ item.operator }}</span>
          <span class="crm-customer-dynamic__time">{{ item.time }}</span>
        </div>
      </NCard>
    </section>

    <div v-if="!onlyFollowup" class="crm-customer-dynamic__legend">
      <NText depth="3">
        跟进类型取值：{{ Object.values(CRM_FOLLOW_TYPE_LABEL).join(' / ') }}；业务对象：
        {{ Object.values(CRM_BIZ_TYPE_LABEL).join(' / ') }}；跟进类型渲染口径 {{ followTypeLabel('visit') }}
      </NText>
    </div>
  </div>
</template>

<style scoped>
.crm-customer-dynamic__actions {
  margin-bottom: 8px;
}

.crm-customer-dynamic__note {
  font-size: 12px;
}

.crm-customer-dynamic__group {
  margin-bottom: 8px;
}

.crm-customer-dynamic__day {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 13px;
  color: rgb(var(--n-text-color-3));
}

.crm-customer-dynamic__item {
  margin-bottom: 8px;
}

.crm-customer-dynamic__title {
  margin: 0 0 6px;
  line-height: 1.6;
}

.crm-customer-dynamic__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-customer-dynamic__time {
  margin-left: auto;
}

.crm-customer-dynamic__legend {
  margin-top: 8px;
  font-size: 12px;
}
</style>
