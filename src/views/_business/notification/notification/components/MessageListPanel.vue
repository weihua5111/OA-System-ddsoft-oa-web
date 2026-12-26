<script setup lang="ts">
/**
 * 20260804-重构：消息列表通用面板组件。
 *
 * 设计目标：让"消息通知"页 + FlowTodoTab / CarbonCopyTab / SystemMessageTab
 * 都用同一个列表 UI（操作栏 + 列表 + 空态 + 分页），避免每个 tab 重复写。
 */
import dayjs from 'dayjs';
import type { SysMessage } from '@/service/api/notification';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  pageSizes: () => [10, 20, 50, 100],
  emptyText: '',
  checkedMessages: () => [],
  isAllSelected: false,
  isIndeterminate: false,
  /** 20261202-chenweihua：是否显示内部操作栏；false 时由外部（如 index.vue 的 toolbar-row）负责渲染 */
  showActionBar: true
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'MessageListPanel' });

interface Props {
  messageList: SysMessage[];
  loading: boolean;
  totalCount: number;
  page: number;
  pageSize: number;
  pageSizes?: number[];
  /** 列表为空时显示的描述 */
  emptyText?: string;
  checkedMessages?: SysMessage[];
  isAllSelected?: boolean;
  isIndeterminate?: boolean;
  /** 是否显示内部操作栏（复选框 + 批量操作按钮），默认 true；false 时外部自行渲染 */
  showActionBar?: boolean;
}

interface Emits {
  (e: 'update:page', page: number): void;
  (e: 'update:pageSize', size: number): void;
  (e: 'check', message: SysMessage): void;
  (e: 'selectAll'): void;
  (e: 'markSelectedRead'): void;
  (e: 'markAllRead'): void;
  (e: 'deleteSelected'): void;
  (e: 'deleteOne', message: SysMessage): void;
  (e: 'viewDetails', message: SysMessage): void;
  (e: 'markOne', message: SysMessage): void;
  (e: 'refresh'): void;
}

function isChecked(message: SysMessage): boolean {
  return props.checkedMessages.some(m => m.id === message.id);
}

/**
 * 20261202-chenweihua：修日期格式——之前 dateStr.slice(0, -3) 只截掉毫秒尾巴，
 * 输出 "2026-12-01T08:40:45" 还是 ISO 格式，非常丑。
 * 改用 dayjs 格式化成 "YYYY-MM-DD HH:mm"（PM 模块同样做法）。
 */
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = dayjs(dateStr);
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm') : dateStr;
}

/** 20260804-重构：functionName → tag type 颜色统一映射（与 FlowTodoTab/CarbonCopyTab 一致） */
function getEventTagType(functionName: string): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error'> = {
    流程待办: 'success',
    业务待办: 'success',
    流程抄送: 'info',
    任务转交: 'warning',
    加签通知: 'warning',
    催办通知: 'error',
    状态变更: 'info',
    订阅通知: 'default',
    催办: 'error'
  };
  return (map[functionName] as any) || 'default';
}
</script>

<template>
  <div class="message-list-panel">
    <!-- 操作栏（复选框 + 批量操作按钮）—— 20261202-chenweihua：showActionBar=false 时外部自行渲染，避免工具栏重复 -->
    <div v-if="showActionBar" class="action-bar">
      <div class="action-left">
        <NCheckbox :checked="isAllSelected" :indeterminate="isIndeterminate" @update:checked="emit('selectAll')" />
        <NButton text :disabled="checkedMessages.length === 0" @click="emit('markSelectedRead')">
          <template #icon>
            <SvgIcon icon="mdi:email-check-outline" />
          </template>
          {{ $t('page.notification.markAsRead') }}
        </NButton>
        <NButton text :disabled="totalCount === 0" @click="emit('markAllRead')">
          <template #icon>
            <SvgIcon icon="mdi:email-open-outline" />
          </template>
          {{ $t('page.notification.markAllRead') }}
        </NButton>
        <NButton text type="error" :disabled="checkedMessages.length === 0" @click="emit('deleteSelected')">
          <template #icon>
            <SvgIcon icon="mdi:delete-outline" />
          </template>
          {{ $t('page.notification.delete') }}
        </NButton>
      </div>
    </div>

    <!-- 列表：去掉硬编码 maxHeight，由 flex 链路从外到内自然撑满；列表少时不撑高，多时内部滚动 -->
    <NScrollbar class="list-scroll">
      <div v-if="loading" class="loading-container">
        <NSpin size="large" />
      </div>
      <template v-else-if="messageList.length > 0">
        <div
          v-for="message in messageList"
          :key="message.id"
          class="message-item"
          :class="{ unread: message.readFlag === '0' }"
          role="button"
          tabindex="0"
          @click="emit('viewDetails', message)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="message-checkbox" @click.stop>
            <NCheckbox :checked="isChecked(message)" @update:checked="emit('check', message)" />
          </div>
          <div class="message-content">
            <!-- 20261202-chenweihua：单行紧凑模式 —— header 信息 + 正文合并一行，超长省略 -->
            <div class="message-header">
              <span class="username" :class="{ bold: message.readFlag === '0' }">{{ message.userName }}</span>
              <NTag v-if="message.moduleName" size="small" type="info">{{ message.moduleName }}</NTag>
              <NTag v-if="message.functionName" size="small" :type="getEventTagType(message.functionName)">
                {{ message.functionName }}
              </NTag>
              <span class="message-text">{{ message.content }}</span>
            </div>
            <span class="message-date">{{ formatDate(message.createDate || '') }}</span>
          </div>
        </div>
      </template>
      <NEmpty v-else :description="emptyText || $t('page.notification.noData')" class="empty-container" />
    </NScrollbar>

    <!-- 分页 -->
    <div v-if="totalCount > 0" class="pagination-wrapper">
      <NPagination
        :page="page"
        :page-size="pageSize"
        :page-sizes="pageSizes"
        :item-count="totalCount"
        show-size-picker
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.message-list-panel {
  display: flex;
  flex-direction: column;
  /* 20261202-chenweihua：外层容器需要 height 才能让子元素 flex:1 生效；
     由父级（NCard.content）提供，这里只声明自己不主动撑高 */
  flex: 1 1 auto;
  min-height: 0;

  .action-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
    border-bottom: 1px solid var(--border-color);
    gap: 12px;
    flex-wrap: wrap;

    .action-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }

  /* 20261202-chenweihua：NScrollbar 是唯一撑高元素；min-height:0 保证 flex 收缩时能滚，
     不然父容器总被它的最小高度撑出外层滚动条 */
  .list-scroll {
    flex: 1 1 auto;
    min-height: 0;
  }

  .loading-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 240px;
  }

  .empty-container {
    min-height: 240px;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .message-item {
    display: flex;
    align-items: center;
    padding: 12px 8px;
    border-bottom: 1px solid var(--border-color);
    cursor: pointer;
    transition: background-color 0.2s;

    &:hover {
      background-color: var(--hover-color);
    }

    &.unread {
      background-color: rgba(24, 144, 255, 0.05);
    }

    .message-checkbox {
      margin-right: 12px;
    }

    .message-content {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 12px;

      /* 单行紧凑模式：header(username + tags + text) flex:1 超长省略，date flex-shrink:0 固定在右侧 */
      .message-header {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 1;
        min-width: 0;
        overflow: hidden;

        .username {
          font-size: 14px;
          color: var(--text-color-1);
          flex-shrink: 0;

          &.bold {
            font-weight: 600;
          }
        }

        /* NTag 不压缩 */
        :deep(.n-tag) {
          flex-shrink: 0;
        }

        .message-text {
          font-size: 13px;
          color: var(--text-color-2);
          flex: 1;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
      }

      .message-date {
        font-size: 12px;
        color: var(--text-color-3);
        flex-shrink: 0;
      }
    }
  }

  .pagination-wrapper {
    display: flex;
    justify-content: flex-end;
    padding: 12px 0 0;
  }
}
</style>
