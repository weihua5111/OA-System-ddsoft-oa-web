<script setup lang="ts">
/**
 * 全局头部消息铃铛按钮
 *
 * 功能：
 * 1. 显示未读消息计数（OA 站内信 + IM 会话未读）
 * 2. 下拉显示最近消息列表（内存中的实时推送 + IM 预览）
 * 3. 全部已读 / 查看全部跳转；点击 IM 项进入 /wecom 对应会话
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { type NoticeItem, useNoticeStore } from '@/store/modules/notice';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import { openImChatPage } from '@/views/_business/im/im/composables/useImWebSocket';

defineOptions({
  name: 'MessageButton'
});

const show = ref(false);
const router = useRouter();
const noticeStore = useNoticeStore();
const systemDesignStore = useSystemDesignStore();
const { state, unreadCount } = storeToRefs(noticeStore);

/**
 * 20261121-chenweihua：助手流程通知的未读镜像扣减。
 * 同一条待办/抄送在 fe_oa_notice 与助手好友会话各记一次未读，铃铛=OA+IM 汇总会 +2；
 * 逻辑未读应为两侧较大值，故扣减 min(OA 流程未读, 助手会话未读)。
 * 由两个 store 的响应式数据实时推导：任一侧已读（含联动已读）后自动收敛，无陈旧缓存。
 */
const assistantMirroredUnread = computed(() => {
  const wf = state.value.notices.filter(n => n.kind === 'oa' && (n.functionCode === '201' || n.functionCode === '204'));
  const wfUnread = wf.filter(n => !n.read).length;
  if (!wfUnread) return 0;
  const peerIds = new Set(wf.map(n => String(n.userId || '')).filter(Boolean));
  if (!peerIds.size) return 0;
  const imUnread = (systemDesignStore.messageList || []).reduce((sum: number, s: any) => {
    if (s?.type !== 'friend' || !peerIds.has(String(s?.toUserId || ''))) return sum;
    return sum + (Number(s?.badge) || Number(s?.unRead) || 0);
  }, 0);
  return Math.min(wfUnread, imUnread);
});

/** 角标 = OA 未读 + IM 会话未读 - 助手镜像重复 */
const noticeNum = computed(
  () => (unreadCount.value || 0) + (systemDesignStore.totalUnread || 0) - assistantMirroredUnread.value
);

/** 20261202-chenweihua：IM 聊天未读数，用于按钮文案 "打开聊天(N)" */
const imUnreadNum = computed(() => systemDesignStore.totalUnread || 0);

/** 弹窗内显示的消息列表（最多 10 条） */
const displayNotices = computed(() => state.value.notices.slice(0, 10));

function noticeText(notice: NoticeItem): string {
  const m = notice.message;
  if (typeof m === 'string') return m;
  if (m && typeof m === 'object') {
    return String(m.title || m.content || m.message || notice.title || '新通知');
  }
  return String(notice.title || '新通知');
}

/** 全部已读 */
async function handleReadAll() {
  await noticeStore.readAll();
}

/** 跳转通知中心 */
function toAllNotifications() {
  show.value = false;
  // 20261119-chenweihua：「查看全部」改新浏览器标签页打开消息中心（用户要求，同搜索入口）；
  // 不带 width/height 窗口特征参数时浏览器默认按新标签页打开，noopener 切断 opener
  const { href } = router.resolve('/notification/notification');
  window.open(href, '_blank', 'noopener');
}

/** 点击单条消息 */
function handleClickNotice(notice: NoticeItem) {
  show.value = false;

  if (notice.kind === 'im' && notice.sessionId) {
    noticeStore.readNotice(notice);
    openImChatPage(String(notice.sessionId), String(notice.chatType || 'friend'));
    return;
  }

  // 20261109-chenweihua：站内信 / IM 系统消息都用新窗口打开详情页
  // （如超级表单实例详情页），同时把这条消息标为已读、未读角标 -1。
  if (notice.contentUrl) {
    safeOpenUrl(notice.contentUrl, '_blank');
  }
  noticeStore.markItemRead(notice);
}

onMounted(() => {
  // 20261109-chenweihua：拉一次历史消息（站内信 + IM 系统消息）。
  // 之前只同步未读数，弹层里的列表全靠内存实时推送，刷新后就是「无数据」，
  // 但角标仍显示有未读 —— 用户点开看到空列表，对不上。
  noticeStore.loadNotices();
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
        :aria-label="$t('common.ariaLabel.notification')"
      >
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
          <template v-for="(message, index) in displayNotices" :key="String(message.id || message.sessionId || index)">
            <NDivider v-show="index !== 0" />
            <div
              class="flex cursor-pointer items-start justify-between gap-8px"
              role="button"
              tabindex="0"
              @click="handleClickNotice(message)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="min-w-0 flex-col justify-between gap-3px">
                <div class="flex items-center gap-6px">
                  <NTag v-if="message.kind === 'im'" size="small" type="info" :bordered="false">IM</NTag>
                  <NTag v-else-if="message.kind === 'sys'" size="small" type="success" :bordered="false">通知</NTag>
                  <NEllipsis class="w-220px">{{ noticeText(message) }}</NEllipsis>
                </div>
                <span class="text-#898989">{{ message.time }}</span>
              </div>
              <NTag :type="message.read ? 'success' : 'error'" size="small">
                {{ message.read ? '已读' : '未读' }}
              </NTag>
            </div>
          </template>
        </template>
        <NEmpty v-else class="h-180px flex-center" />
      </NScrollbar>
      <template #footer>
        <div class="flex items-center justify-between gap-8px">
          <NButton
            quaternary
            size="small"
            @click="
              router.push('/wecom');
              show = false;
            "
          >
            打开聊天{{ imUnreadNum > 0 ? `(${imUnreadNum})` : '' }}
          </NButton>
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
