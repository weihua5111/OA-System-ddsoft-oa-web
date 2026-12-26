<script setup lang="ts">
/**
 * 20260804-重构：流程待办 Tab
 *
 * 重构要点：
 * - 复用 useMessageList composable（分页/选中/标记已读）
 * - 复用 MessageListPanel 组件（列表 UI）
 * - v-model 暴露 readFlag，方便父组件统一管理
 */
import { onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SysMessage } from '@/service/api/notification';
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

defineOptions({ name: 'FlowTodoTab' });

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
  emitUnread: true,
  buildParams: () => ({ moduleCode: '01', functionCode: '201' }),
  onUnreadCountChange: count => emit('unreadCountChange', count)
});

/** 暴露给父组件的主动刷新 */
defineExpose({ refresh: fetch, reset });

/** 首次挂载主动 fetch（即使父组件没有 v-show） */
onMounted(() => {
  fetch();
});

/** viewDetails 转交父组件处理跳转逻辑（按用户原设计，isRiCheng/contentUrl） */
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
    :empty-text="t('page.notification.noFlowTodo')"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
    @check="handleCheck"
    @select-all="handleSelectAll"
    @mark-selected-read="handleMarkSelectedRead"
    @mark-all-read="handleMarkAllRead"
    @delete-selected="win.$message?.warning(t('page.notification.deleteNotSupported'))"
    @delete-one="win.$message?.warning(t('page.notification.deleteNotSupported'))"
    @mark-one="handleMarkOne"
    @view-details="handleViewDetails"
    @refresh="fetch"
    @read-flag-change="(v: '' | '0' | '1') => handleReadFlagChange(v)"
  />
</template>
