<script setup lang="ts">
/**
 * 客户详情 · 跟进记录页签
 *
 * 20261029-chenweihua：原型的「跟进记录」不是表格而是一条**时间轴**：
 * 日期徽标分组，每条是「人 + 跟进(方式) + 时间 + 内容 + 来自客户」，
 * 右侧有「详情 / 评论」两个动作，点开评论是一条评论列表 + 输入框。
 *
 * <p>数据由详情页统一取一次后传进来 ——
 * 跟进记录同时要喂给「相关附件」页签，父子各自请求会拿到两份时间点不一致的数据。
 */
import { computed, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmFollowupApi } from '@/service/api/crms';
import { CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmExportTaskColumn, CrmFollowup } from '@/types/api/crms';
import CustomerFollowupDetailModal from './CustomerFollowupDetailModal.vue';

interface Props {
  /** 跟进记录（详情页统一取数后传进来） */
  rows: CrmFollowup[];
  /** 加载中 */
  loading?: boolean;
  /** 客户 id */
  customerId: string;
  /** 客户名称 */
  customerName?: string;
}

const props = defineProps<Props>();

const message = useMessage();
const dialog = useDialog();

/** 时间范围筛选 */
const timeRange = ref<[number, number] | null>(null);
/** 搜索关键词 */
const keyword = ref('');
/** 展开评论的跟进 id */
const expandedId = ref('');
/** 评论输入 */
const commentText = ref('');
/** 详情弹窗 */
const detailShow = ref(false);
const detailTarget = ref<CrmFollowup | null>(null);

const PAGE_SIZE = 10;
const page = ref(1);

/** 跟进方式文案 */
function followTypeLabel(row: CrmFollowup): string {
  return CRM_FOLLOW_TYPE_LABEL[row.followType] ?? row.followType;
}

/** 过滤后的跟进 */
const filtered = computed<CrmFollowup[]>(() => {
  const text = keyword.value.trim();
  return props.rows.filter(row => {
    if (text && !row.content.includes(text)) return false;
    if (!timeRange.value) return true;
    const day = row.followTime.slice(0, 10);
    const start = formatDay(timeRange.value[0]);
    const end = formatDay(timeRange.value[1]);
    return day >= start && day <= end;
  });
});

function formatDay(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 当前页 */
const pageRows = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE;
  return filtered.value.slice(start, start + PAGE_SIZE);
});

/** 按日期分组（原型是 03-23 这样的日期徽标） */
/** 空态文案：带上客户名，用户一眼知道这是谁的记录 */
const emptyText = computed(() => (props.customerName ? `暂无 ${props.customerName} 的跟进记录` : '暂无跟进记录'));

const groups = computed(() => {
  const buckets = new Map<string, CrmFollowup[]>();
  pageRows.value.forEach(row => {
    const day = row.followTime.slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) {
      bucket.push(row);
      return;
    }
    buckets.set(day, [row]);
  });
  return [...buckets.entries()].map(([day, list]) => ({ day, label: day.slice(5), list }));
});

/** 导出列（与原型字段一致） */
const exportColumns = computed<CrmExportTaskColumn[]>(() => [
  { key: 'followType', title: '跟进方式' },
  { key: 'content', title: '跟进内容' },
  { key: 'followTime', title: '跟进时间' },
  { key: 'creatorName', title: '记录人' },
  { key: 'nextFollowupTime', title: '下次跟进' },
  { key: 'nextContent', title: '下次计划' }
]);

const exportQuery = computed<Record<string, unknown>>(() => ({
  bizType: 'customer',
  bizId: props.customerId
}));

/** 打开详情 */
function openDetail(row: CrmFollowup): void {
  detailTarget.value = row;
  detailShow.value = true;
}

/** 删除跟进 */
function handleRemove(row: CrmFollowup): void {
  dialog.warning({
    title: '确认提示',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmFollowupApi.remove(row.id);
        message.success('跟进记录已删除');
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 发表评论 */
function handleComment(): void {
  message.warning('跟进评论暂未接入后端，评论内容无法保存');
}

/** 展开评论 */
function toggleComment(row: CrmFollowup): void {
  expandedId.value = expandedId.value === row.id ? '' : row.id;
  commentText.value = '';
}
</script>

<template>
  <div class="crm-customer-followup">
    <div class="crm-customer-followup__bar">
      <span class="crm-customer-followup__title">
        <span class="crm-customer-followup__flag" />
        跟进记录
      </span>
      <NSpace :size="8" align="center" :wrap="true">
        <CrmExportDropdown module="followup" :query="exportQuery" :columns="exportColumns" file-name="客户跟进记录" />
      </NSpace>
    </div>

    <div class="crm-customer-followup__filters">
      <NDatePicker
        :value="timeRange"
        type="daterange"
        clearable
        placeholder="时间范围"
        style="width: 220px"
        @update:value="
          v => {
            timeRange = v;
            page = 1;
          }
        "
      />
      <NInput
        :value="keyword"
        placeholder="搜索关键词"
        clearable
        style="width: 200px"
        @update:value="
          v => {
            keyword = v;
            page = 1;
          }
        "
      />
    </div>

    <NSpin :show="props.loading">
      <NEmpty v-if="!groups.length" :description="emptyText" />
      <section v-for="group in groups" :key="group.day" class="crm-customer-followup__group">
        <h4 class="crm-customer-followup__day">{{ group.label }}</h4>
        <NCard v-for="row in group.list" :key="row.id" size="small" class="crm-customer-followup__item">
          <div class="crm-customer-followup__head">
            <span class="crm-customer-followup__author">{{ formatCrmText(row.creatorName) }}</span>
            <span class="crm-customer-followup__type">跟进({{ followTypeLabel(row) }})</span>
            <span class="crm-customer-followup__time">{{ formatCrmDateTime(row.followTime) }}</span>
          </div>
          <p class="crm-customer-followup__content">{{ row.content }}</p>
          <div class="crm-customer-followup__foot">
            <NText depth="3">来自客户：{{ formatCrmText(row.bizName) }}</NText>
            <NSpace :size="8">
              <NButton size="tiny" @click="openDetail(row)">详情</NButton>
              <NButton size="tiny" @click="toggleComment(row)">评论</NButton>
              <NButton size="tiny" @click="handleRemove(row)">删除</NButton>
            </NSpace>
          </div>

          <div v-if="expandedId === row.id" class="crm-customer-followup__comments">
            <NAlert type="info" :bordered="false" size="small">
              跟进评论后端暂未接入，原型里这一条显示的是「评论(3)」这样的评论条数。
            </NAlert>
            <NInput :value="commentText" placeholder="请输入评论内容" @update:value="v => (commentText = v)" />
            <NButton type="primary" size="small" @click="handleComment">评论</NButton>
          </div>
        </NCard>
      </section>
    </NSpin>

    <CrmListFooter
      :page="page"
      :page-size="PAGE_SIZE"
      :item-count="filtered.length"
      :show-select="false"
      @update:page="v => (page = v)"
    />

    <CustomerFollowupDetailModal
      :show="detailShow"
      :followup="detailTarget"
      @update:show="v => (detailShow = v)"
      @saved="() => undefined"
    />
  </div>
</template>

<style scoped>
.crm-customer-followup__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-customer-followup__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}

.crm-customer-followup__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-customer-followup__filters {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-customer-followup__group {
  margin-bottom: 8px;
}

.crm-customer-followup__day {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 13px;
  color: rgb(var(--n-text-color-3));
}

.crm-customer-followup__item {
  margin-bottom: 8px;
}

.crm-customer-followup__head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.crm-customer-followup__author {
  font-weight: 600;
}

.crm-customer-followup__type {
  color: rgb(var(--n-text-color-3));
}

.crm-customer-followup__time {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-customer-followup__content {
  margin: 6px 0;
  line-height: 1.6;
}

.crm-customer-followup__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-customer-followup__comments {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
</style>
