<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { fetchGetUnreadTotal } from '@/service/api/notification';
import { $t } from '@/locales';
import NotificationPopup from './components/NotificationPopup.vue';
import CalendarIntegration from './components/CalendarIntegration.vue';
import TaskIntegration from './components/TaskIntegration.vue';

defineOptions({
  name: 'MessageBottom'
});

/** 是否显示消息弹窗 */
const showMessagePopup = ref(false);

/** 总未读数 */
const totalUnreadCount = ref(0);

/** 用户头像 */
const userPhoto = ref('');

/** 头像候选列表 */
const avatarCandidates = ['/image/touxiang.svg', '/image/default-avatar.png'];

/** 当前头像索引 */
const currentAvatarIndex = ref(0);

/** 详情弹窗引用 */
const calendarRef = ref<InstanceType<typeof CalendarIntegration> | null>(null);

/** 任务编辑引用 */
const taskRef = ref<InstanceType<typeof TaskIntegration> | null>(null);

/** 计算显示的未读数 */
const unreadCountDisplay = computed(() => {
  if (totalUnreadCount.value > 99) {
    return '99+';
  }
  return totalUnreadCount.value;
});

/** 当前头像 */
const avatarSrc = computed(() => {
  return avatarCandidates[currentAvatarIndex.value] || '';
});

/** 是否显示组件 */
const isVisible = computed(() => {
  return totalUnreadCount.value > 0 && !showMessagePopup.value;
});

/** 头像加载失败 */
function handleAvatarError() {
  if (currentAvatarIndex.value < avatarCandidates.length - 1) {
    currentAvatarIndex.value++;
  }
}

/** 关闭消息弹窗 */
function handleClosePopup() {
  showMessagePopup.value = false;
}

/** 整个组件点击 */
function handleClick() {
  showMessagePopup.value = true;
}

/** 获取未读数 */
async function getUnreadCount() {
  const { data, error } = await fetchGetUnreadTotal();
  if (!error && data) {
    totalUnreadCount.value = data.count || 0;
  }
}

/** 编辑任务回调 */
function handleEditTask(data: any) {
  taskRef.value?.showModal(data);
}

/** 更新回调 */
function handleUpdate() {
  getUnreadCount();
}

/** 初始化 */
onMounted(() => {
  // 获取用户头像
  try {
    const userInfoStr = localStorage.getItem('pro__USER_INFO');
    if (userInfoStr) {
      const userInfo = JSON.parse(userInfoStr);
      if (userInfo?.value?.photo) {
        userPhoto.value = userInfo.value.photo;
        avatarCandidates.unshift(userPhoto.value);
      }
    }
  } catch (e) {
    // 忽略错误
  }

  // 获取未读数
  getUnreadCount();
});
</script>

<template>
  <Transition name="slide-up">
    <div
      v-if="isVisible"
      class="message-bottom-wrapper"
      role="button"
      tabindex="0"
      @click="handleClick"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <NAvatar v-if="avatarSrc" :src="avatarSrc" :size="40" round class="user-avatar" @error="handleAvatarError" />

      <span class="message-title">{{ $t('page.notification.youHaveNewMessages') }}</span>

      <NTag v-if="totalUnreadCount > 0" type="error" round class="unread-badge">
        {{ unreadCountDisplay }}
      </NTag>
    </div>
  </Transition>

  <!-- 消息弹窗 -->
  <NotificationPopup
    :visible="showMessagePopup"
    @update:visible="showMessagePopup = $event"
    @close="handleClosePopup"
  />

  <!-- 日程详情集成 -->
  <CalendarIntegration ref="calendarRef" @edit="handleEditTask" />

  <!-- 任务编辑集成 -->
  <TaskIntegration ref="taskRef" @update="handleUpdate" />
</template>

<style scoped lang="scss">
.message-bottom-wrapper {
  position: fixed;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1999;
  display: flex;
  align-items: center;
  min-width: 200px;
  height: 50px;
  padding: 0 16px;
  background-color: rgb(var(--container-bg-color));
  border: 1px solid var(--border-color);
  border-radius: 25px;
  box-shadow: 1px 1px 50px rgba(0, 0, 0, 0.3);
  cursor: pointer;
  user-select: none;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;

  &:hover {
    transform: translateX(-50%) scale(1.02);
    box-shadow: 2px 2px 60px rgba(0, 0, 0, 0.4);
  }

  .user-avatar {
    flex-shrink: 0;
    margin-right: 12px;
    border: 2px solid var(--primary-color);
  }

  .message-title {
    flex-shrink: 0;
    font-size: 16px;
    color: var(--text-color-1);
    margin-right: 12px;
  }

  .unread-badge {
    flex-shrink: 0;
    margin-right: 8px;
  }
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(100%);
}
</style>
