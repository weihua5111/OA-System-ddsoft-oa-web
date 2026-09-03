<script setup lang="ts">
/**
 * 全局头部消息铃铛按钮
 *
 * 功能：
 * 1. 显示未读消息计数（从后端同步 + WebSocket 实时递增）
 * 2. 下拉显示最近消息列表（内存中的实时推送消息）
 * 3. 全部已读 / 查看全部跳转
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useNoticeStore } from '@/store/modules/notice';

defineOptions({
  name: 'MessageButton'
});

const show = ref(false);
const router = useRouter();
const noticeStore = useNoticeStore();
const { state, unreadCount } = storeToRefs(noticeStore);

/** 未读消息数（max 99） */
const noticeNum = computed(() => unreadCount.value || 0);

/** 弹窗内显示的消息列表（最多 10 条） */
const displayNotices = computed(() => state.value.notices.slice(0, 10));

/** 全部已读 */
async function handleReadAll() {
  await noticeStore.readAll();
}

/** 跳转通知中心 */
function toAllNotifications() {
  show.value = false;
  router.push('/notification/notification');
}

/** 点击单条消息 */
function handleClickNotice(notice: any) {
  noticeStore.readNotice(notice);
  // 如果有跳转链接则打开
  if (notice.message?.contentUrl) {
    window.open(notice.message.contentUrl, '_blank');
  }
}

onMounted(() => {
  // 初始化时从后端同步未读数
  if (!noticeStore.initialized) {
    noticeStore.syncUnreadCount();
  }
});
</script>

<template>
  <NPopover v-model:show="show" trigger="click" arrow-point-to-center raw class="border-rounded-6px">
    <template #trigger>
      <NButton
        quaternary
        class="bell-button h-36px text-icon"
        :focusable="false"
        :title="$t('page.home.message')"
       :aria-label="$t('common.ariaLabel.notification')">
        <NBadge :value="noticeNum" :max="99" :offset="[2, -2]">
          <div class="bell-icon flex-center gap-8px">
            <SvgIcon local-icon="bell" />
          </div>
        </NBadge>
      </NButton>
    </template>
    <NCard
      size="small"
      :bordered="false"
      class="w-345px"
      header-class="p-0"
      :segmented="{ content: true, footer: 'soft' }"
    >
      <template #header>
        <span>通知公告</span>
      </template>
      <template #header-extra>
        <NPopconfirm @positive-click="handleReadAll">
          <template #trigger>
            <NButton quaternary :aria-label="$t('common.ariaLabel.confirm')">
              <div class="flex-center gap-8px">
                <SvgIcon icon="lucide:mail-check" class="text-16px" />
              </div>
            </NButton>
          </template>
          <template #default>
            <span>{{ $t('page.home.messageReadAllConfirm') }}</span>
          </template>
        </NPopconfirm>
      </template>
      <NScrollbar class="h-260px">
        <template v-if="displayNotices.length">
          <template v-for="(message, index) in displayNotices" :key="index">
            <NDivider v-show="index !== 0" />
            <div class="flex cursor-pointer" @click="handleClickNotice(message)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <div class="flex-col justify-between gap-3px">
                <NEllipsis class="w-260px">{{ message.message }}</NEllipsis>
                <span class="text-#898989">
                  {{ message.time }}
                </span>
              </div>
              <div>
                <NTag :type="message.read ? 'success' : 'error'">{{ message.read ? '已读' : '未读' }}</NTag>
              </div>
            </div>
          </template>
        </template>
        <NEmpty v-else class="h-180px flex-center" />
      </NScrollbar>
      <template #footer>
        <div class="flex items-center justify-end">
          <NButton type="primary" size="small" @click="toAllNotifications">查看全部</NButton>
        </div>
      </template>
    </NCard>
  </NPopover>
</template>

<style scoped lang="scss">
:deep(.n-divider) {
  margin: 12px 0;
}

:deep(.n-thing-header) {
  margin-bottom: 1px !important;
}

:deep(.n-thing-main__content) {
  margin-top: 0 !important;
}

:deep(.messgae-popover) {
  padding: 0 !important;
}

:deep(.n-badge-sup) {
  padding: 0 5px !important;
  font-size: 10px !important;
  height: 15px !important;
  line-height: 15px !important;
}

.bell-button {
  &:hover {
    .bell-icon {
      animation: bell-ring 1s both;
    }
  }
}

@keyframes bell-ring {
  0%,
  100% {
    transform-origin: top;
  }

  15% {
    transform: rotateZ(10deg);
  }

  30% {
    transform: rotateZ(-10deg);
  }

  45% {
    transform: rotateZ(5deg);
  }

  60% {
    transform: rotateZ(-5deg);
  }

  75% {
    transform: rotateZ(2deg);
  }
}
</style>
