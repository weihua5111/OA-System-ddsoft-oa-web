<script setup lang="ts">
/**
 * 客户详情 · 客户动态时间轴
 *
 * 20261029-chenweihua：原型的「客户动态」是一段按日期分组的时间轴，条目分五类：
 * 跟进 / 资料 / 商机 / 合同 / 联系人。顶部有「写跟进 / 只看跟进」两个动作。
 *
 * 20261103-chenweihua（BP-10）：「资料」那一类接上了 ——
 * 数据源是客户域的操作日志（GET /crm/customer/{id}/changes），
 * 客户状态变更、归属变更、建档、移入垃圾池都在里面。
 * 「合同」那一类在本仓对应**订单**（原型叫合同，我们库里是订单），
 * 原先把订单挂在「商机」那个 kind 上，两类混在一起，
 * 现在按原型把订单归到「合同」。
 *
 * <p>「只看跟进」过滤的是 kind，不是 changeType ——
 * 跟进流水本身也会写进操作日志（changeType='followup'），
 * 合并时要把它去掉，否则同一次跟进会显示两遍。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { crmOpportunityApi, crmOrderApi, getCrmCustomerChanges } from '@/service/api/crms';
import { CRM_CHANGE_TYPE_LABEL, CRM_CUSTOMER_FIELD_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmLabel } from '@/views/crms/utils/dict';
import type {
  CrmBizChangeLog,
  CrmContact,
  CrmFollowType,
  CrmFollowup,
  CrmOpportunity,
  CrmOrder
} from '@/types/api/crms';
import { fetchCustomerContacts, fetchCustomerFollowups } from './useCrmCustomerRelated';

interface Props {
  /** 客户 id */
  customerId: string;
  /** 客户名称（动态条目上的「来自客户：」用它） */
  customerName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 点「写跟进」 */
  writeFollowup: [];
  /** 点「活动详情」 */
  openActivity: [];
  /** 点某条动态的「评论」 */
  openComment: [row: CrmFollowup];
}>();

const router = useRouter();

/** 动态条目类型（对应原型的五类） */
type DynamicKind = 'followup' | 'profile' | 'opportunity' | 'contract' | 'contact';

interface DynamicItem {
  id: string;
  kind: DynamicKind;
  kindLabel: string;
  title: string;
  operator: string;
  time: string;
  /** 详情跳转地址 */
  detailPath?: string;
  /** 详情的主键 */
  detailId?: string;
  /** 跟进类条目带出原记录（评论要用） */
  followup?: CrmFollowup;
}

const followups = ref<CrmFollowup[]>([]);
const opportunities = ref<CrmOpportunity[]>([]);
const orders = ref<CrmOrder[]>([]);
const contacts = ref<CrmContact[]>([]);
/** 资料变更（来自客户操作日志） */
const changes = ref<CrmBizChangeLog[]>([]);
const loading = ref(false);
/** 「只看跟进」：打开后只显示跟进类动态 */
const onlyFollowup = ref(false);

async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    // 跟进与联系人走详情页共享取数：概览面板同一次挂载里要的是同一份 50 行，
    // 各打各的就是 20261106 普查里这两条 ×2 的来源
    const [followupRows, oppRes, orderRes, contactRows, changeRes] = await Promise.all([
      fetchCustomerFollowups(props.customerId),
      crmOpportunityApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 50 }),
      crmOrderApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 50 }),
      fetchCustomerContacts(props.customerId),
      getCrmCustomerChanges(props.customerId, { pageNum: 1, pageSize: 50 })
    ]);
    followups.value = followupRows;
    opportunities.value = oppRes.rows;
    orders.value = orderRes.rows;
    contacts.value = contactRows;
    changes.value = changeRes.rows;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/**
 * 资料变更的标题。
 *
 * 20261103-chenweihua：「字段名 / 旧值 / 新值」在操作日志页签里是三列，
 * 挤进时间轴的一行标题里就写成「客户状态：潜在 → 跟进中」这种可读的句子。
 */
function profileTitle(row: CrmBizChangeLog): string {
  const field = row.changeField ? (CRM_CUSTOMER_FIELD_LABEL[row.changeField] ?? row.changeField) : '';
  if (!field) {
    return crmLabel(CRM_CHANGE_TYPE_LABEL, row.changeType);
  }
  const oldValue = formatCrmText(row.oldValue);
  const newValue = formatCrmText(row.newValue);
  if (oldValue === '—') {
    return `${field}：${newValue}`;
  }
  if (newValue === '—') {
    return `${field}：${oldValue}（已清空）`;
  }
  return `${field}：${oldValue} → ${newValue}`;
}

/**
 * 把操作日志摊平成「资料」类动态条目。
 *
 * 20261103-chenweihua：跟进流水（changeType='followup'）要排除 ——
 * 跟进已经有自己的一份数据源（跟进记录），再放一遍同一次跟进会显示两遍。
 */
function buildProfileItems(): DynamicItem[] {
  const result: DynamicItem[] = [];
  changes.value.forEach(row => {
    if (row.changeType === 'followup') return;
    result.push({
      id: `p-${row.id}`,
      kind: 'profile',
      kindLabel: crmLabel(CRM_CHANGE_TYPE_LABEL, row.changeType),
      title: profileTitle(row),
      operator: formatCrmText(row.operatorName),
      time: formatCrmDateTime(row.createTime)
    });
  });
  return result;
}

/** 把各类数据摊平成统一的时间线条目 */
const items = computed<DynamicItem[]>(() => {
  const list: DynamicItem[] = [];
  followups.value.forEach(row => {
    list.push({
      id: `f-${row.id}`,
      kind: 'followup',
      kindLabel: `跟进(${followTypeLabel(row.followType)})`,
      title: row.content,
      operator: formatCrmText(row.creatorName),
      time: formatCrmDateTime(row.followTime),
      detailPath: '/crms/followup/list',
      detailId: row.id,
      followup: row
    });
  });
  opportunities.value.forEach(row => {
    list.push({
      id: `o-${row.id}`,
      kind: 'opportunity',
      kindLabel: '商机',
      title: `新增商机 ${row.oppName}`,
      operator: formatCrmText(row.ownerName),
      time: formatCrmDateTime(row.createTime),
      detailPath: '/crms/opportunity/detail',
      detailId: row.id
    });
  });
  orders.value.forEach(row => {
    list.push({
      id: `d-${row.id}`,
      kind: 'contract',
      kindLabel: '订单',
      title: `新增订单 ${row.orderName}`,
      operator: formatCrmText(row.ownerName),
      time: formatCrmDateTime(row.createTime),
      detailPath: '/crms/order/detail',
      detailId: row.id
    });
  });
  contacts.value.forEach(row => {
    list.push({
      id: `c-${row.id}`,
      kind: 'contact',
      kindLabel: '联系人',
      title: `新增联系人 ${row.contactName}`,
      operator: formatCrmText(row.ownerName),
      time: formatCrmDateTime(row.createTime),
      detailPath: '/crms/contact/detail',
      detailId: row.id
    });
  });
  list.push(...buildProfileItems());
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
      <NCheckbox :checked="onlyFollowup" @update:checked="v => (onlyFollowup = v)">只看跟进</NCheckbox>
      <NButton size="small" @click="emit('openActivity')">活动详情</NButton>
      <NButton size="small" type="primary" @click="emit('writeFollowup')">写跟进</NButton>
    </NSpace>

    <NSpin v-if="loading" size="small" />
    <NEmpty v-else-if="!groups.length" description="暂无客户动态" />

    <section v-for="group in groups" :key="group.day" class="crm-customer-dynamic__group">
      <h4 class="crm-customer-dynamic__day">{{ group.label }}</h4>
      <NCard v-for="item in group.list" :key="item.id" size="small" class="crm-customer-dynamic__item">
        <div class="crm-customer-dynamic__head">
          <NTag size="small" :bordered="false">{{ item.kindLabel }}</NTag>
          <span class="crm-customer-dynamic__operator">{{ item.operator }}</span>
          <span class="crm-customer-dynamic__time">{{ item.time }}</span>
        </div>
        <p class="crm-customer-dynamic__title">{{ item.title }}</p>
        <div class="crm-customer-dynamic__foot">
          <NText depth="3">来自客户：{{ formatCrmText(props.customerName) }}</NText>
          <NSpace :size="8">
            <NButton
              size="tiny"
              @click="
                item.detailPath && item.detailId
                  ? router.push({ path: item.detailPath, query: { id: item.detailId } })
                  : undefined
              "
            >
              详情
            </NButton>
            <NButton v-if="item.followup" size="tiny" @click="emit('openComment', item.followup)">评论</NButton>
          </NSpace>
        </div>
      </NCard>
    </section>

    <div v-if="!onlyFollowup" class="crm-customer-dynamic__legend">
      <NText depth="3">
        原型的五类动态对应本仓的：跟进 / 资料（客户资料与归属变更）/ 商机 / 订单（原型称合同）/ 联系人。
      </NText>
    </div>
  </div>
</template>

<style scoped>
.crm-customer-dynamic__actions {
  margin-bottom: 8px;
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

.crm-customer-dynamic__head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.crm-customer-dynamic__operator {
  font-weight: 600;
}

.crm-customer-dynamic__time {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-customer-dynamic__title {
  margin: 6px 0;
  line-height: 1.6;
}

.crm-customer-dynamic__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-customer-dynamic__legend {
  margin-top: 8px;
  font-size: 12px;
}
</style>
