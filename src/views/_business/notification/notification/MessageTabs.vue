<script setup lang="ts">
/**
 * 20260804-重构：顶部铃铛消息弹窗
 *
 * 重构要点：
 * - 不再重复实现 3 个 tab 的列表查询和分页，统一改为"弹窗里展示每类 tab 的前 N 条 + 一键已读 + 查看全部"
 * - 角标直接显示后端未读总数；移除 v-if 懒加载以保证角标立刻可见
 * - 数据来自 /fe/message/list，与 /notification/notification 共享同一接口
 */
import { computed, onMounted, reactive, ref } from 'vue';
import dayjs from 'dayjs';
import {
  type MessageQuery,
  type SysMessage,
  fetchMessageList,
  fetchMessageStatistics,
  markMessageAsRead
} from '@/service/api/notification';
import { $t } from '@/locales';
import MessageListPanel from './MessageListPanel.vue';

const props = withDefaults(defineProps<Props>(), {
  messageIcon: 'bell',
  messageTitle: '',
  show: false,
  messageFontSize: '16px',
  disabled: false
});

const emit = defineEmits<Emits>();

/** 20261202-chenweihua：统一用 dayjs 格式化通知时间（之前直接 .slice(0,-3) 只截掉毫秒，输出 ISO 残留） */
function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = dayjs(dateStr);
  return d.isValid() ? d.format('YYYY-MM-DD HH:mm') : dateStr;
}

defineOptions({ name: 'MessageTabs' });

interface Props {
  messageIcon?: string;
  messageTitle?: string;
  show?: boolean;
  messageFontSize?: string;
  disabled?: boolean;
}

interface Emits {
  (e: 'update:unreadCount', count: number): void;
  (e: 'viewAll'): void;
}

/** 弹窗显示 */
const popoverShow = ref(false);

/** 当前 Tab 索引（0=未读 1=流程待办 2=抄送） */
const currentTabIndex = ref(0);

/** 各 tab 未读数（角标） */
const counts = reactive({ unread: 0, flowTodo: 0, carbonCopy: 0 });

/** 当前 tab 的消息列表（弹窗内显示，限制 pageSize=6） */
const popupList = ref<SysMessage[]>([]);
const popupLoading = ref(false);
const POPUP_PAGE_SIZE = 6;

/** 当前 tab 的 fetch 配置 */
function buildPopupParams(): MessageQuery {
  if (currentTabIndex.value === 0) {
    return { readFlag: '0' };
  }
  if (currentTabIndex.value === 1) {
    return { moduleCode: '01', functionCode: '201', readFlag: '0' };
  }
  return { functionCode: '204', readFlag: '0' };
}

/** 拉弹窗当前 tab 的列表 */
async function refreshPopup() {
  popupLoading.value = true;
  try {
    const { data, error } = await fetchMessageList({
      ...buildPopupParams(),
      pageNo: 1,
      pageSize: POPUP_PAGE_SIZE
    });
    if (!error && data) {
      popupList.value = Array.isArray(data.data) ? data.data : [];
    } else {
      popupList.value = [];
    }
  } finally {
    popupLoading.value = false;
  }
}

/**
 * 20261202-chenweihua：刷新所有 tab 未读数（顶栏角标用）。
 *
 * 之前错误写法：total = counts.unread + counts.flowTodo + counts.carbonCopy，
 * 但 counts.unread 已经是全量未读（包含抄送/业务待办），再加就重复计算了，
 * 导致铃铛角标（73）远大于通知中心页面 "全部" tab 的角标（33）。
 * 修法：总未读直接用后端 fetchMessageStatistics 的 totalCount，
 * 子 tab 各自的未读数单独 fetch（仅弹窗内 tab 角标用，不参与求和）。
 */
async function refreshCounts() {
  const [statsRes, unreadRes, flowTodoRes, carbonCopyRes] = await Promise.allSettled([
    fetchMessageStatistics(),
    fetchMessageList({ readFlag: '0', pageNo: 1, pageSize: 1 }),
    fetchMessageList({ moduleCode: '01', functionCode: '201', readFlag: '0', pageNo: 1, pageSize: 1 }),
    fetchMessageList({ functionCode: '204', readFlag: '0', pageNo: 1, pageSize: 1 })
  ]);

  // 总未读 —— 来自后端专用接口，不会重复计算
  let total = 0;
  if (statsRes.status === 'fulfilled') {
    total = Number(statsRes.value.data?.totalCount || 0);
  }
  emit('update:unreadCount', total);

  // 子 tab 各自未读（只用于弹窗 tab 的小角标）
  if (unreadRes.status === 'fulfilled') counts.unread = Number(unreadRes.value.data?.totalCount || 0);
  if (flowTodoRes.status === 'fulfilled') counts.flowTodo = Number(flowTodoRes.value.data?.totalCount || 0);
  if (carbonCopyRes.status === 'fulfilled') counts.carbonCopy = Number(carbonCopyRes.value.data?.totalCount || 0);
}

/** Tab 切换 */
async function handleTabChange(index: number) {
  currentTabIndex.value = index;
  await refreshPopup();
}

/**
 * 20260804-新增：根据事件名映射 naive-ui NTag 颜色 type（与 CarbonCopyTab / FlowTodoTab 保持一致）。
 */
function getEventTagType(functionName: string): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error'> = {
    流程待办: 'success',
    流程抄送: 'info',
    任务转交: 'warning',
    加签通知: 'warning',
    催办通知: 'error',
    状态变更: 'info',
    订阅通知: 'default',
    // 兼容老数据
    催办: 'error'
  };
  return map[functionName] || 'default';
}

/** 单条已读 */
async function handleMarkOne(message: SysMessage) {
  if (!message.id || message.readFlag === '1') return;
  const { error } = await markMessageAsRead(Number(message.id));
  if (!error) {
    message.readFlag = '1';
    if (counts.unread > 0) counts.unread--;
    await refreshCounts();
  }
}

/** 一键已读当前 tab */
async function handleMarkAllReadInPopup() {
  const unread = popupList.value.filter(m => m.readFlag === '0' && m.id);
  if (unread.length === 0) return;
  await Promise.allSettled(unread.map(m => markMessageAsRead(Number(m.id))));
  unread.forEach(m => {
    m.readFlag = '1';
  });
  await refreshCounts();
}

/** 跳到通知中心 */
function handleViewAll() {
  popoverShow.value = false;
  emit('viewAll');
}

/** 视图详情（弹窗内点击） */
function handleViewDetails(message: SysMessage) {
  if (message.isRiCheng === 'true') {
    const id = message.contentUrl?.substring(message.contentUrl.indexOf('=') + 1);
    if (id && (window as any).$calendarIntegration?.show) {
      (window as any).$calendarIntegration.show(id);
    }
  } else if (message.contentUrl) {
    window.open(message.contentUrl);
  }
}

const tabs = computed(() => [
  { name: $t('page.notification.message'), count: counts.unread },
  { name: $t('page.notification.flowTodo'), count: counts.flowTodo },
  { name: $t('page.notification.carbonCopy'), count: counts.carbonCopy }
]);

const totalBadge = computed(() => counts.unread + counts.flowTodo + counts.carbonCopy);

onMounted(async () => {
  // 计数与弹窗数据互不依赖，并行加载
  await Promise.all([refreshCounts(), refreshPopup()]);
});
</script>

<template>
  <div class="message-tabs-wrapper">
    <NDropdown
      trigger="click"
      :disabled="disabled"
      placement="bottom-right"
      @update:show="(val: boolean) => (popoverShow = val)"
    >
      <div class="tabs-trigger">
        <NBadge :value="String(totalBadge)" :overflow-count="99" :show="totalBadge > 0" type="warning">
          <NButton quaternary circle size="large" :aria-label="$t('common.ariaLabel.notification')">
            <template #icon>
              <NIcon :size="18" aria-hidden="true">
                <SvgIcon :local-icon="messageIcon || 'bell'" />
              </NIcon>
            </template>
          </NButton>
          <span v-if="messageTitle && !show" :style="{ fontSize: messageFontSize }">
            {{ messageTitle }}
          </span>
        </NBadge>
      </div>

      <template #dropdown>
        <div class="message-popup-container">
          <NTabs v-model:value="currentTabIndex" type="line" @update:value="handleTabChange">
            <NTab v-for="(tab, index) in tabs" :key="index" :name="index">
              <div class="tab-label">
                <span>{{ tab.name }}</span>
                <NBadge v-if="tab.count > 0" :value="String(tab.count)" :max="99" type="warning" class="tab-badge" />
              </div>
            </NTab>
          </NTabs>

          <!-- 列表区（弹窗版，使用 MessageListPanel 但去掉分页、操作栏简化） -->
          <div class="popup-list">
            <NSpin v-if="popupLoading" class="loading-spin" />
            <template v-else-if="popupList.length > 0">
              <div
                v-for="item in popupList"
                :key="item.id"
                class="message-item"
                role="button"
                tabindex="0"
                @click="handleViewDetails(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="message-avatar">
                  <NAvatar v-if="item.userPhoto" :src="item.userPhoto" :size="32" round />
                  <div v-else class="avatar-placeholder">
                    <SvgIcon local-icon="robot" class="robot-icon" />
                  </div>
                </div>
                <div class="message-info">
                  <div class="message-header">
                    <span class="username">{{ item.userName }}</span>
                    <NTag v-if="item.functionName" size="tiny" :type="getEventTagType(item.functionName)">
                      {{ item.functionName }}
                    </NTag>
                    <span class="message-date">{{ formatDate(item.createDate) }}</span>
                  </div>
                  <div class="message-content">
                    <NEllipsis :line-clamp="1">{{ item.content }}</NEllipsis>
                  </div>
                </div>
                <NButton
                  v-if="item.readFlag === '0'"
                  quaternary
                  circle
                  size="tiny"
                  class="mark-read-btn"
                  :aria-label="$t('common.ariaLabel.confirm')"
                  @click.stop="handleMarkOne(item)"
                >
                  <template #icon>
                    <SvgIcon icon="mdi:email-check-outline" />
                  </template>
                </NButton>
              </div>
            </template>
            <NEmpty v-else :description="$t('page.notification.noData')" class="empty-container" />
          </div>

          <div class="popup-footer">
            <NButton text size="small" @click="handleMarkAllReadInPopup">
              {{ $t('page.notification.markAllReadInPopup') }}
            </NButton>
            <span
              class="view-all"
              role="button"
              tabindex="0"
              @click="handleViewAll"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ $t('page.notification.viewAll') }} →
            </span>
          </div>
        </div>
      </template>
    </NDropdown>
  </div>
</template>

<style scoped lang="scss">
.message-tabs-wrapper {
  display: inline-block;

  .tabs-trigger {
    display: flex;
    align-items: center;
    cursor: pointer;
  }
}

.message-popup-container {
  width: 380px;
  background-color: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);

  .tab-label {
    display: flex;
    align-items: center;
    gap: 6px;

    .tab-badge {
      margin-left: 4px;
      unicode-bidi: plaintext;
    }
  }

  .popup-list {
    max-height: 380px;
    overflow-y: auto;
    padding: 4px 0;

    .loading-spin {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 180px;
    }

    .empty-container {
      min-height: 180px;
      display: flex;
      justify-content: center;
      align-items: center;
    }

    .message-item {
      display: flex;
      align-items: flex-start;
      padding: 10px 14px;
      cursor: pointer;
      transition: background-color 0.2s;
      gap: 10px;

      &:hover {
        background-color: var(--hover-color);
      }

      .message-avatar {
        flex-shrink: 0;
        margin-top: 2px;

        .avatar-placeholder {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background-color: var(--hover-color);
          display: flex;
          justify-content: center;
          align-items: center;

          .robot-icon {
            font-size: 18px;
            color: var(--primary-color);
          }
        }
      }

      .message-info {
        flex: 1;
        min-width: 0;

        .message-header {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 2px;

          .username {
            font-size: 13px;
            font-weight: 500;
            color: var(--text-color-1);
          }

          .message-date {
            margin-left: auto;
            font-size: 11px;
            color: var(--text-color-3);
          }
        }

        .message-content {
          font-size: 12px;
          color: var(--text-color-2);
        }
      }

      .mark-read-btn {
        flex-shrink: 0;
        opacity: 0;
        transition: opacity 0.2s;
      }

      &:hover .mark-read-btn {
        opacity: 1;
      }
    }
  }

  .popup-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 14px;
    border-top: 1px solid var(--border-color);

    .view-all {
      font-size: 13px;
      color: var(--primary-color);
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }
    }
  }
}
</style>
