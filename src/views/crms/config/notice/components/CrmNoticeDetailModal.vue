<script setup lang="ts">
/**
 * 公告详情弹窗（结构级 1:1 对齐原型《系统公告》的「公告详情」面板）
 *
 * 20261030-chenweihua：原型的详情面板从上到下是
 * 公告标题 → 正文 → 发布人员：/ 发布时间：/ 接收人员（全体成员）/ 浏览次数：999 + 查看浏览记录
 * → 页签（未浏览名单 / 浏览记录）→ 浏览记录表（部门 / 人员 / 浏览时间）→ 评论记录 + 请输入评论内容。
 *
 * <p>20261030-chenweihua：浏览记录、未浏览名单、评论这三块后端**没有表也没有接口**
 * （平台公告表只有标题 / 类型 / 正文 / 状态），
 * 所以表头与页签照原型给全，表格区如实写明没有数据源 —— 不塞假行充数。
 */
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NInput,
  NModal,
  NSpace,
  NTabPane,
  NTabs,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';
import { CRM_NOTICE_ALL_MEMBER, CRM_NOTICE_VIEW_COUNT_LABEL, CRM_NOTICE_VIEW_RECORD_COLUMNS } from '../noticeTexts';

/** 一行浏览记录 */
interface NoticeViewRecord {
  /** 行标识 */
  id: string;
  /** 部门 */
  dept: string;
  /** 人员 */
  person: string;
  /** 浏览时间 */
  time: string;
}

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 公告标题 */
  title: string;
  /** 公告正文 */
  content: string;
  /** 发布人员 */
  publisher: string;
  /** 发布时间 */
  publishTime: string;
  /** 接收人员 */
  receiver: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();

/** 当前页签 */
const tab = ref('view-record');

/** 全局提示 */
const message = useMessage();

/** 评论输入 */
const commentText = ref('');

/**
 * 浏览记录。
 *
 * 20261030-chenweihua：后端没有浏览记录表，这里先留空数组 ——
 * 空数组让表格显示「暂无数据」，比塞几行假数据诚实。
 */
const viewRecords = ref<NoticeViewRecord[]>([]);

/** 浏览次数（后端没有计数列，按浏览记录条数显示） */
const viewCount = computed(() => viewRecords.value.length);

/** 浏览记录的列 */
const viewColumns = computed<DataTableColumns<NoticeViewRecord>>(() => [
  { title: CRM_NOTICE_VIEW_RECORD_COLUMNS[0], key: 'dept', width: 140 },
  { title: CRM_NOTICE_VIEW_RECORD_COLUMNS[1], key: 'person', width: 140 },
  { title: CRM_NOTICE_VIEW_RECORD_COLUMNS[2], key: 'time', width: 170 }
]);

/**
 * 发表评论。
 *
 * 20261030-chenweihua：评论没有后端接口，点「评论」明确提示未落库，
 * 不把内容悄悄丢掉让人以为发出去了。
 */
function handleComment(): void {
  if (!commentText.value.trim()) return;
  message.warning('评论接口尚未接入（进度总表 BP 包），本次输入没有落库');
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    tab.value = 'view-record';
    commentText.value = '';
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '720px', maxHeight: '85vh' }"
    title="公告详情"
    class="crm-notice-detail"
    @update:show="v => emit('update:show', v)"
  >
    <h3 class="crm-notice-detail__title">{{ props.title }}</h3>
    <NText class="crm-notice-detail__content">{{ props.content }}</NText>

    <NDescriptions :column="2" label-placement="left" bordered size="small" class="crm-notice-detail__meta">
      <NDescriptionsItem label="发布人员：">{{ formatCrmText(props.publisher) }}</NDescriptionsItem>
      <NDescriptionsItem label="发布时间：">{{ formatCrmDateTime(props.publishTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="接收人员：">{{ props.receiver || CRM_NOTICE_ALL_MEMBER }}</NDescriptionsItem>
      <NDescriptionsItem :label="CRM_NOTICE_VIEW_COUNT_LABEL">
        <NSpace :size="8" align="center">
          <span>{{ viewCount }}</span>
          <NButton text type="primary" size="tiny" @click="tab = 'view-record'">查看浏览记录</NButton>
        </NSpace>
      </NDescriptionsItem>
    </NDescriptions>

    <NTabs :value="tab" type="line" class="crm-notice-detail__tabs" @update:value="v => (tab = v)">
      <NTabPane name="unread">
        <template #tab>未浏览名单</template>
      </NTabPane>
      <NTabPane name="view-record">
        <template #tab>浏览记录</template>
      </NTabPane>
    </NTabs>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="viewColumns"
      :data="viewRecords"
      :pagination="false"
      :scroll-x="crmScrollX(viewColumns)"
    >
      <template #empty>
        <NEmpty description="暂无浏览记录" size="small" />
      </template>
    </NDataTable>

    <NAlert type="info" :bordered="false" size="small" class="crm-notice-detail__gap">
      浏览记录与未浏览名单后端没有表也没有接口（平台公告表只有标题 / 类型 / 正文 / 状态），
      这里保留原型的页签与表头，数据区如实为空。
    </NAlert>

    <div class="crm-notice-detail__comment">
      <div class="crm-notice-detail__comment-title">评论记录</div>
      <NAlert type="info" :bordered="false" size="small" class="crm-notice-detail__comment-empty">
        暂无评论记录。
      </NAlert>
      <NSpace :size="8" align="center" class="crm-notice-detail__comment-bar">
        <NInput
          :value="commentText"
          placeholder="请输入评论内容"
          class="crm-notice-detail__comment-input"
          @update:value="v => (commentText = v)"
        />
        <NButton type="primary" @click="handleComment">评论</NButton>
      </NSpace>
    </div>
  </NModal>
</template>

<style scoped>
.crm-notice-detail__title {
  margin: 0 0 8px;
  font-size: 16px;
}

.crm-notice-detail__content {
  white-space: pre-wrap;
  line-height: 24px;
  margin-bottom: 12px;
}

.crm-notice-detail__meta {
  margin-bottom: 12px;
}

.crm-notice-detail__tabs {
  margin-bottom: 8px;
}

.crm-notice-detail__gap {
  margin: 8px 0 12px;
}

.crm-notice-detail__comment-title {
  font-weight: 600;
  margin-bottom: 8px;
}

.crm-notice-detail__comment-empty {
  margin-bottom: 8px;
}

.crm-notice-detail__comment-input {
  width: 320px;
}
</style>
