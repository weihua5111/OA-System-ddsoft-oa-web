<script setup lang="ts">
/**
 * 20260804-重构：抄送 Tab
 *
 * 重构要点：复用 useMessageList + MessageListPanel，与 FlowTodoTab 保持一致。
 *
 * 20261202-chenweihua：onMounted 先主动 fetch 未读数给父组件设 tab bar 角标。
 * useMessageList 默认 fetch 查全部（readFlag=''），返回的 totalCount 是全部数，
 * 不是未读数；所以 emitUnread 关掉避免覆盖，手动用 readFlag:'0' 单独查未读 emit。
 */
import { onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SysMessage } from '@/service/api/notification';
import { fetchMessageList } from '@/service/api/notification';
import { useMessageList } from '@/composables/use-message-list';
import MessageListPanel from './MessageListPanel.vue';

const props = withDefaults(defineProps<Props>(), {
  showRead: true,
  pageSize: 10
});

const emit = defineEmits<{
  (e: 'unreadCountChange', count: number): void;
  (e: 'viewDetails', message: SysMessage): void;
}>();

const { t } = useI18n();
const win = window;

defineOptions({ name: 'CarbonCopyTab' });

interface Props {
  showRead?: boolean;
  pageSize?: number;
}

const {
  messageList,
  totalCount,
  pagination,
  loading,
  checkedMessages,
  isAllSelected,
  isIndeterminate,
  readFlag,
  fetch,
  handlePageChange,
  handlePageSizeChange,
  handleReadFlagChange,
  handleCheck,
  handleSelectAll,
  handleMarkOne,
  handleMarkSelectedRead,
  handleMarkAllRead,
  reset
} = useMessageList({
  defaultReadFlag: props.showRead ? '' : '0',
  pageSize: props.pageSize,
  /** 关掉自动 emit：默认 fetch 查全部，totalCount 是全部数而非未读数，会覆盖 tab bar 角标 */
  emitUnread: false,
  buildParams: () => ({ functionCode: '204' })
});

defineExpose({ refresh: fetch, reset });

/**
 * 20261202-chenweihua：主动 fetch 未读数并 emit 给父组件。
 * 父组件 index.vue 用这个值设抄送 tab 右上角的未读角标。
 * 不能等用户切到抄送 tab 才触发（之前 v-if 懒加载的问题），
 * 也不能用 useMessageList 默认 fetch 的全部数覆盖。
 */
async function fetchUnreadCount() {
  try {
    const { data, error } = await fetchMessageList({
      functionCode: '204',
      readFlag: '0',
      pageNo: 1,
      pageSize: 1
    });
    if (!error && data) {
      emit('unreadCountChange', Number(data.totalCount || 0));
    }
  } catch {
    // 静默失败 —— 父组件的 refreshTabUnreadCounts 也会尝试 fetch 作为兜底
  }
}

onMounted(async () => {
  await fetchUnreadCount(); // 先给 tab bar 设正确的未读角标
  fetch(); // 再 fetch 列表用于展示（默认全部）
});

/**
 * 标记已读后，未读数 -1，主动 fetch 一次最新未读数更新角标。
 * 不直接用 totalCount - 1，因为 totalCount 是全部数（未读+已读），语义不同。
 */
async function handleMarkSelectedReadWrapper() {
  handleMarkSelectedRead();
  await fetchUnreadCount();
}

async function handleMarkAllReadWrapper() {
  handleMarkAllRead();
  emit('unreadCountChange', 0); // 全部已读 → 角标直接设 0，不用再 fetch
}

async function handleMarkOneWrapper(message: SysMessage) {
  handleMarkOne(message);
  await fetchUnreadCount();
}

function handleViewDetails(message: SysMessage) {
  emit('viewDetails', message);
}

watch(
  () => props.showRead,
  val => {
    handleReadFlagChange(val ? '' : '0');
  }
);
</script>

<template>
  <MessageListPanel
    v-model:read-flag="readFlag"
    :message-list="messageList"
    :loading="loading"
    :total-count="totalCount"
    :page="pagination.page"
    :page-size="pagination.pageSize"
    :checked-messages="checkedMessages"
    :is-all-selected="isAllSelected"
    :is-indeterminate="isIndeterminate"
    :show-read-filter="true"
    :show-checkbox="true"
    :empty-text="t('page.notification.noCarbonCopy')"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
    @check="handleCheck"
    @select-all="handleSelectAll"
    @mark-selected-read="handleMarkSelectedReadWrapper"
    @mark-all-read="handleMarkAllReadWrapper"
    @delete-selected="win.$message?.warning(t('page.notification.deleteNotSupported'))"
    @delete-one="win.$message?.warning(t('page.notification.deleteNotSupported'))"
    @mark-one="handleMarkOneWrapper"
    @view-details="handleViewDetails"
    @refresh="fetch"
    @read-flag-change="(v: '' | '0' | '1') => handleReadFlagChange(v)"
  />
</template>
