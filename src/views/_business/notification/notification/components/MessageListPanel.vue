<script setup lang="ts">
/**
 * 20260804-重构：消息列表通用面板组件。
 *
 * 设计目标：让"消息通知"页 + FlowTodoTab / CarbonCopyTab / SystemMessageTab
 * 都用同一个列表 UI（操作栏 + 列表 + 空态 + 分页），避免每个 tab 重复写。
 */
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

function getAvatarUrl(message: SysMessage): string {
  if (message.userPhoto) return message.userPhoto;
  if (message.userName === '小助理') return '/image/xiaozhulitouxiang_nan.svg';
  return '';
}

function getAvatarFallbackText(message: SysMessage): string {
  const name = String(message.userName || message.moduleName || '').trim();
  return name ? name.slice(0, 1) : '知';
}

function isChecked(message: SysMessage): boolean {
  return props.checkedMessages.some(m => m.id === message.id);
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  return dateStr.slice(0, -3);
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
          <div class="message-avatar">
            <NAvatar v-if="getAvatarUrl(message)" :src="getAvatarUrl(message)" :size="40" round />
            <div v-else class="avatar-placeholder" :title="message.userName || '系统通知'">
              <span class="avatar-placeholder-text">{{ getAvatarFallbackText(message) }}</span>
            </div>
            <span v-if="message.readFlag === '0'" class="unread-dot"></span>
          </div>
          <div class="message-content">
            <div class="message-header">
              <span class="username" :class="{ bold: message.readFlag === '0' }">{{ message.userName }}</span>
              <NTag v-if="message.moduleName" size="small" type="info">{{ message.moduleName }}</NTag>
              <NTag v-if="message.functionName" size="small" :type="getEventTagType(message.functionName)">
                {{ message.functionName }}
              </NTag>
              <span class="message-date">{{ formatDate(message.createDate) }}</span>
            </div>
            <div class="message-body">
              <NEllipsis class="message-text">{{ message.content }}</NEllipsis>
            </div>
          </div>
          <div class="message-actions" @click.stop>
            <NTooltip>
              <template #trigger>
                <NButton
                  quaternary
                  circle
                  size="small"
                  :disabled="message.readFlag === '1'"
                  :aria-label="$t('common.ariaLabel.confirm')"
                  @click="emit('markOne', message)"
                >
                  <template #icon>
                    <SvgIcon icon="mdi:email-check-outline" />
                  </template>
                </NButton>
              </template>
              {{ $t('page.notification.markAsRead') }}
            </NTooltip>
            <NTooltip>
              <template #trigger>
                <NButton
                  quaternary
                  circle
                  size="small"
                  type="error"
                  :aria-label="$t('common.ariaLabel.delete')"
                  @click="emit('deleteOne', message)"
                >
                  <template #icon>
                    <SvgIcon icon="mdi:delete-outline" />
                  </template>
                </NButton>
              </template>
              {{ $t('page.notification.delete') }}
            </NTooltip>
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

      .message-actions {
        opacity: 1;
      }
    }

    &.unread {
      background-color: rgba(24, 144, 255, 0.05);
    }

    .message-checkbox {
      margin-right: 12px;
    }

    .message-avatar {
      position: relative;
      margin-right: 12px;
      flex-shrink: 0;

      .avatar-placeholder {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: linear-gradient(135deg, var(--primary-color), color-mix(in srgb, var(--primary-color) 65%, white));
        display: flex;
        justify-content: center;
        align-items: center;

        .avatar-placeholder-text {
          font-size: 14px;
          font-weight: 600;
          line-height: 1;
          color: #fff;
          user-select: none;
        }
      }

      .unread-dot {
        position: absolute;
        top: 0;
        right: 0;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: #ff4d4f;
        border: 2px solid #fff;
      }
    }

    .message-content {
      flex: 1;
      min-width: 0;

      .message-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
        flex-wrap: wrap;

        .username {
          font-size: 14px;
          color: var(--text-color-1);

          &.bold {
            font-weight: 600;
          }
        }

        .message-date {
          margin-left: auto;
          font-size: 12px;
          color: var(--text-color-3);
        }
      }

      .message-body {
        .message-text {
          font-size: 13px;
          color: var(--text-color-2);
          max-width: 100%;
        }
      }
    }

    .message-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: 12px;
      opacity: 0;
      transition: opacity 0.2s;
    }
  }

  .pagination-wrapper {
    display: flex;
    justify-content: flex-end;
    padding: 12px 0 0;
  }
}
</style>
