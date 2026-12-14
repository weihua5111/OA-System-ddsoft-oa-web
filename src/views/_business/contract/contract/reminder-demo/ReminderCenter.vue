<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NIcon, NTabPane, NTabs, NTag, NTimeline, NTimelineItem, useMessage } from 'naive-ui';
import { CheckCircleOutlined } from '@vicons/antd';
import {
  type ReminderItem,
  dismissReminder,
  getReminderSummary,
  getReminders,
  resetReminders
} from '../demo/api/reminder';
import { formatDate } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';

const router = useRouter();
const message = useMessage();

const list = ref<ReminderItem[]>([]);
const summary = ref({ high: 0, medium: 0, low: 0, open: 0, total: 0 });
const loading = ref(false);
const activeTab = ref('open');

const CATEGORY_MAP: Record<
  ReminderItem['category'],
  { label: string; tag: 'info' | 'warning' | 'error' | 'success' | 'primary' }
> = {
  contract: { label: '合同到期', tag: 'warning' },
  payment: { label: '收付款', tag: 'error' },
  task: { label: '履约任务', tag: 'primary' },
  risk: { label: '风险', tag: 'error' },
  counterparty: { label: '相对方', tag: 'info' }
};

async function load() {
  loading.value = true;
  try {
    const [items, s] = await Promise.all([getReminders(), getReminderSummary()]);
    list.value = items;
    summary.value = s;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const viewList = computed(() => {
  if (activeTab.value === 'open') return list.value.filter(i => !i.dismissed);
  if (activeTab.value === 'dismissed') return list.value.filter(i => i.dismissed);
  return list.value.filter(i => i.category === activeTab.value && !i.dismissed);
});

const tabs = computed(() => [
  { name: 'open', label: `待处理（${summary.value.open}）` },
  ...(['contract', 'payment', 'task', 'risk', 'counterparty'] as const).map(k => ({
    name: k,
    label: `${CATEGORY_MAP[k].label}（${list.value.filter(i => i.category === k && !i.dismissed).length}）`
  })),
  { name: 'dismissed', label: '已忽略' }
]);

async function dismiss(item: ReminderItem) {
  await dismissReminder(item.id);
  load();
}
async function reset() {
  await resetReminders();
  message.success('提醒已全部恢复');
  load();
}

function go(item: ReminderItem) {
  if (item.category === 'contract') router.push(`/oa/contract/detail/${item.bizId}`);
  else if (item.category === 'payment') router.push(`/payments?overdue=1`);
  else if (item.category === 'task') router.push('/oa/contract/homes/fulfillment');
  else if (item.category === 'risk') router.push(`/oa/contract/detail/${item.bizId}?tab=risks`);
  else router.push('/oa/contract/homes/counterparty');
}
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="REMINDER"
      title="提醒中心"
      subtitle="合同到期、收付款、履约任务与风险事项的自动提醒聚合"
      :actions="[{ label: '恢复全部', key: 'refresh' }]"
      @action="reset"
    />

    <div class="grid grid-cols-4 mb-4 gap-3">
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">待处理提醒</div>
        <div class="mt-1 text-18px font-semibold" style="color: #dc2626">{{ summary.open }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">高优先级</div>
        <div class="mt-1 text-18px font-semibold" style="color: #dc2626">{{ summary.high }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">中优先级</div>
        <div class="mt-1 text-18px font-semibold" style="color: #d97706">{{ summary.medium }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">累计提醒</div>
        <div class="mt-1 text-18px font-semibold" style="color: #2563eb">{{ summary.total }}</div>
      </NCard>
    </div>

    <NCard :bordered="false" class="!shadow-sm">
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane v-for="t in tabs" :key="t.name" :name="t.name" :tab="t.label">
          <NEmpty v-if="!loading && !viewList.length" description="暂无提醒" class="py-10" />
          <NTimeline v-else>
            <NTimelineItem
              v-for="item in viewList"
              :key="item.id"
              :type="item.level === 'high' ? 'error' : item.level === 'medium' ? 'warning' : 'info'"
            >
              <template #header>
                <div class="flex items-center gap-2">
                  <span class="text-14px font-medium">{{ item.title }}</span>
                  <NTag size="tiny" :type="CATEGORY_MAP[item.category].tag" :bordered="false">
                    {{ CATEGORY_MAP[item.category].label }}
                  </NTag>
                </div>
              </template>
              <template #default>
                <div class="text-13px text-gray-600">{{ item.desc }}</div>
                <div class="mt-1.5 flex items-center gap-2">
                  <span class="text-12px text-gray-400">{{ formatDate(item.date) }}</span>
                  <NButton size="tiny" text type="primary" @click="go(item)">去处理</NButton>
                  <NButton v-if="!item.dismissed" size="tiny" text type="default" @click="dismiss(item)">
                    <template #icon>
                      <NIcon><CheckCircleOutlined /></NIcon>
                    </template>
                    忽略
                  </NButton>
                </div>
              </template>
            </NTimelineItem>
          </NTimeline>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>
