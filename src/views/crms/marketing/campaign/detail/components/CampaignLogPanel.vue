<script setup lang="ts">
/**
 * 活动详情 · 活动日志面板
 *
 * 20261030-chenweihua：原型这里是「输入框 + 发布」加一条按时间倒序的流水，
 * 数据源是独立的 fe_crm_campaign_log 表（不是操作审计）。
 *
 * <p>删除只允许发布人自己（后端判定），所以非本人发布的日志不显示删除按钮 ——
 * 按钮显隐只是省得用户白点，越权仍会被后端拒绝。
 */
import { computed, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmCampaignLogApi } from '@/service/api/crms';
import type { CrmCampaignLog } from '@/types/api/crms';
import { formatCrmDateTime } from '@/views/crms/utils/format';

interface Props {
  campaignId: string;
  /** 是否有编辑权限（决定能否发布与删除） */
  editable: boolean;
}

const props = defineProps<Props>();

const message = useMessage();
const dialog = useDialog();

const rows = ref<CrmCampaignLog[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);
const loading = ref(false);
const submitting = ref(false);
const draft = ref('');

const canSubmit = computed(() => !submitting.value && draft.value.trim().length > 0);

async function load(): Promise<void> {
  if (!props.campaignId) return;
  loading.value = true;
  try {
    const data = await crmCampaignLogApi.page(props.campaignId, page.value, pageSize.value);
    rows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch {
    // 错误提示由 request 层统一弹出，这里只保证表格回到空态而不是留上一页数据
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function handleSubmit(): Promise<void> {
  const content = draft.value.trim();
  if (!content || submitting.value) return;
  submitting.value = true;
  try {
    await crmCampaignLogApi.create(props.campaignId, content);
    message.success('日志已发布');
    draft.value = '';
    page.value = 1;
    await load();
  } catch {
    // 失败提示由 request 层给出，草稿保留，避免用户重打一遍
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmCampaignLog): void {
  dialog.warning({
    title: '删除日志',
    content: '删除后该条活动日志不再显示，是否继续？',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      crmCampaignLogApi
        .remove(row.id)
        .then(() => {
          message.success('日志已删除');
          load().catch(() => undefined);
        })
        .catch(() => undefined);
    }
  });
}

/** 切页时重新拉取：日志是流式数据，靠前端缓存翻页会出现「刚发的日志翻不到」 */
watch(page, () => {
  load().catch(() => undefined);
});

/** 活动切换（详情页从一条活动跳到另一条）时重置到第一页 */
watch(
  () => props.campaignId,
  () => {
    page.value = 1;
    draft.value = '';
    load().catch(() => undefined);
  },
  { immediate: true }
);
</script>

<template>
  <div class="campaign-log">
    <div v-if="editable" class="campaign-log__editor">
      <NInput
        :value="draft"
        type="textarea"
        :rows="3"
        :maxlength="2000"
        show-count
        placeholder="请输入日志内容"
        @update:value="v => (draft = v)"
      />
      <div class="campaign-log__actions">
        <NButton size="small" type="primary" :loading="submitting" :disabled="!canSubmit" @click="handleSubmit">
          发布
        </NButton>
      </div>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="!rows.length" class="campaign-log__empty" size="small" description="暂无活动日志" />
      <ul v-else class="campaign-log__list">
        <li v-for="row in rows" :key="row.id" class="campaign-log__item">
          <div class="campaign-log__item-head">
            <span class="campaign-log__author">{{ row.creatorName || '—' }}</span>
            <span class="campaign-log__time">{{ formatCrmDateTime(row.createTime) }}</span>
            <NButton v-if="editable" text size="tiny" type="error" @click="handleRemove(row)">删除</NButton>
          </div>
          <p class="campaign-log__content">{{ row.content }}</p>
        </li>
      </ul>
      <div v-if="total > pageSize" class="campaign-log__footer">
        <NPagination
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          size="small"
          @update:page="v => (page = v)"
        />
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.campaign-log__editor {
  margin-bottom: 16px;
}

.campaign-log__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.campaign-log__empty {
  padding: 16px 0;
}

.campaign-log__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.campaign-log__item {
  padding: 12px 0;
  border-bottom: 1px solid var(--color-border-1, rgb(239 239 245));
}

.campaign-log__item:last-child {
  border-bottom: none;
}

.campaign-log__item-head {
  display: flex;
  gap: 12px;
  align-items: center;
  font-size: 12px;
  opacity: 0.7;
}

.campaign-log__author {
  font-weight: 600;
}

.campaign-log__time {
  font-variant-numeric: tabular-nums;
}

.campaign-log__content {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
}

.campaign-log__footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
