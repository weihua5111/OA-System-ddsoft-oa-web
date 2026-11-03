<script setup lang="ts">
/**
 * 订单详情 · 跟进记录时间轴
 *
 * 20261029-chenweihua：原型的「跟进记录」页签**不是表格，而是按日期分组的时间轴** ——
 * 每条：头像 + 姓名 + 跟进(方式) + 时间 + 跟进内容 + 「来自订单：xxx」+ 详情 / 评论。
 * 早先的实现给的是表格，与原型结构对不上，这里按原型改回时间轴。
 *
 * 20261029-chenweihua：时间范围 / 搜索关键词在前端过滤 ——
 * 跟进接口一次取回本页全部记录，翻页漏掉的记录本来就看不见，
 * 再让后端按关键词过滤只会让「翻到第二页就没了」的现象更严重。
 *
 * 20261029-chenweihua：「评论」按钮保留但禁用 ——
 * 原型里评论是一段可展开的评论流，后端本轮没有评论接口，
 * 给一个点不动的按钮并写明原因，比塞一条假评论强。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDatePicker, NInput, NSpace, NTooltip } from 'naive-ui';
import { CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import type { CrmFollowType, CrmFollowup } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/crms/utils/export';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';

interface Props {
  /** 跟进记录 */
  followups: CrmFollowup[];
  /** 来源业务对象名称（「来自订单：xxx」） */
  bizName?: string | null;
  /** 加载中 */
  loading?: boolean;
}

const props = defineProps<Props>();

const keyword = ref('');
/** 时间范围：NDatePicker 的 formatted-value 给的是 'yyyy-MM-dd' 字符串对 */
const dateRange = ref<[string, string] | null>(null);
const page = ref(1);
const pageSize = 10;
/** 展开详情的条目 id */
const expandedId = ref('');

function followTypeLabel(type?: string | null): string {
  if (!type) return '—';
  return CRM_FOLLOW_TYPE_LABEL[type as CrmFollowType] ?? type;
}

/** 关键词命中：内容或跟进人 */
function matchKeyword(row: CrmFollowup, kw: string): boolean {
  if (!kw) return true;
  const creator = row.creatorName ?? '';
  return row.content.includes(kw) || creator.includes(kw);
}

/** 时间范围命中：跟进日期落在区间内（按 yyyy-MM-dd 比较，避开时区） */
function matchRange(row: CrmFollowup, range: [string, string] | null): boolean {
  if (!range) return true;
  const day = (row.followTime ?? '').slice(0, 10);
  if (!day) return false;
  return day >= range[0] && day <= range[1];
}

const filtered = computed(() => {
  const kw = keyword.value.trim();
  return props.followups.filter(row => matchKeyword(row, kw) && matchRange(row, dateRange.value));
});

/** 按日期分组（原型是 03-23 这样的日期小标题） */
const groups = computed(() => {
  const buckets = new Map<string, CrmFollowup[]>();
  filtered.value.forEach(row => {
    const day = (row.followTime ?? '').slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) {
      bucket.push(row);
      return;
    }
    buckets.set(day, [row]);
  });
  return [...buckets.entries()].map(([day, list]) => ({ day, label: day.slice(5), list }));
});

const total = computed(() => filtered.value.length);
const pagedGroups = computed(() => {
  const start = (page.value - 1) * pageSize;
  return groups.value.slice(start, start + pageSize);
});

watch([keyword, dateRange], () => {
  page.value = 1;
});

function toggleDetail(id: string): void {
  expandedId.value = expandedId.value === id ? '' : id;
}

/** 导出当前筛选结果（前端拼 CSV，只含当前页能取到的数据） */
function handleExport(): void {
  exportCrmCsv(
    filtered.value,
    [
      { title: '跟进方式', key: 'followType', get: row => followTypeLabel(row.followType) },
      { title: '跟进内容', key: 'content' },
      { title: '跟进时间', key: 'followTime', get: row => formatCrmDateTime(row.followTime) },
      { title: '下次跟进', key: 'nextFollowupTime', get: row => formatCrmDateTime(row.nextFollowupTime) },
      { title: '跟进人', key: 'creatorName', get: row => formatCrmText(row.creatorName) }
    ],
    buildCrmExportFileName('订单跟进记录')
  );
}
</script>

<template>
  <div class="crm-order-timeline">
    <div class="crm-order-timeline__bar">
      <span class="crm-order-timeline__title">
        <span class="crm-order-timeline__flag" />
        跟进记录
      </span>
      <NSpace :size="8" align="center" :wrap="true">
        <NDatePicker
          :formatted-value="dateRange"
          type="daterange"
          size="small"
          clearable
          @update:formatted-value="v => (dateRange = v)"
        />
        <NInput :value="keyword" size="small" placeholder="搜索关键词" clearable @update:value="v => (keyword = v)" />
        <NButton size="small" type="primary" @click="handleExport">导出</NButton>
      </NSpace>
    </div>

    <NSpin :show="props.loading">
      <NEmpty v-if="!pagedGroups.length" description="暂无跟进记录" size="small" />

      <section v-for="group in pagedGroups" :key="group.day" class="crm-order-timeline__group">
        <h4 class="crm-order-timeline__day">{{ group.label }}</h4>
        <NCard v-for="row in group.list" :key="row.id" size="small" class="crm-order-timeline__item">
          <div class="crm-order-timeline__head">
            <span class="crm-order-timeline__avatar">👤</span>
            <span class="crm-order-timeline__who">{{ formatCrmText(row.creatorName) }}</span>
            <span class="crm-order-timeline__type">跟进({{ followTypeLabel(row.followType) }})</span>
            <span class="crm-order-timeline__time">{{ formatCrmDateTime(row.followTime) }}</span>
          </div>
          <p class="crm-order-timeline__content">{{ row.content }}</p>
          <p class="crm-order-timeline__source">来自订单：{{ formatCrmText(props.bizName ?? row.bizName) }}</p>

          <div v-if="expandedId === row.id" class="crm-order-timeline__detail">
            <p>跟进方式：{{ followTypeLabel(row.followType) }}</p>
            <p>跟进时间：{{ formatCrmDateTime(row.followTime) }}</p>
            <p>下次跟进：{{ formatCrmDateTime(row.nextFollowupTime) }}</p>
            <p>下次跟进内容：{{ formatCrmText(row.nextContent) }}</p>
            <p>附件：{{ row.attachments?.length ?? 0 }} 个</p>
          </div>

          <NSpace :size="8" justify="end" class="crm-order-timeline__actions">
            <NButton size="small" @click="toggleDetail(row.id)">详情</NButton>
            <NTooltip>
              <template #trigger>
                <NButton size="small" disabled>评论</NButton>
              </template>
              评论接口后端暂未提供
            </NTooltip>
          </NSpace>
        </NCard>
      </section>
    </NSpin>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :show-select="false"
      @update:page="v => (page = v)"
    />
  </div>
</template>

<style scoped>
.crm-order-timeline__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-order-timeline__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}

.crm-order-timeline__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-order-timeline__group {
  margin-bottom: 8px;
}

.crm-order-timeline__day {
  display: inline-block;
  margin: 0 0 8px;
  padding: 2px 8px;
  font-size: 12px;
  color: #fff;
  background: rgb(var(--n-color-info));
  border-radius: 2px;
}

.crm-order-timeline__item {
  margin-bottom: 8px;
}

.crm-order-timeline__head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.crm-order-timeline__time {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-order-timeline__content {
  margin: 8px 0 4px;
  line-height: 1.6;
}

.crm-order-timeline__source {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-order-timeline__detail {
  margin-top: 8px;
  padding: 8px 12px;
  font-size: 12px;
  color: rgb(var(--n-text-color-2));
  background: rgb(var(--n-color-hover));
  border-radius: 4px;
}

.crm-order-timeline__detail p {
  margin: 0 0 4px;
}

.crm-order-timeline__actions {
  margin-top: 8px;
}
</style>
