<script setup lang="ts">
/**
 * 20260804-重构：抄送 Tab
 *
 * 重构要点：复用 useMessageList + MessageListPanel，与 FlowTodoTab 保持一致。
 */
import { onMounted, watch } from 'vue';
import { useMessageList } from '@/composables/use-message-list';
import MessageListPanel from './MessageListPanel.vue';
import type { SysMessage } from '@/service/api/notification';

defineOptions({ name: 'CarbonCopyTab' });

interface Props {
  showRead?: boolean;
  pageSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  showRead: true,
  pageSize: 10
});

const emit = defineEmits<{
  (e: 'unreadCountChange', count: number): void;
  (e: 'viewDetails', message: SysMessage): void;
}>();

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
  emitUnread: true,
  buildParams: () => ({ functionCode: '204' }),
  onUnreadCountChange: count => emit('unreadCountChange', count)
});

defineExpose({ refresh: fetch, reset });

onMounted(() => {
  fetch();
});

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
    :empty-text="$t('page.notification.noCarbonCopy')"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
    @check="handleCheck"
    @select-all="handleSelectAll"
    @mark-selected-read="handleMarkSelectedRead"
    @mark-all-read="handleMarkAllRead"
    @delete-selected="$message?.warning($t('page.notification.deleteNotSupported'))"
    @delete-one="$message?.warning($t('page.notification.deleteNotSupported'))"
    @mark-one="handleMarkOne"
    @view-details="handleViewDetails"
    @refresh="fetch"
    @read-flag-change="(v: '' | '0' | '1') => handleReadFlagChange(v)"
  />
</template>
