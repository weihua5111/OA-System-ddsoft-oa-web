<script setup lang="ts">
/**
 * IM即时通讯组件
 * FlowEngine - 个人档案模块
 * 功能：打开聊天窗口与用户对话
 */
import { ref } from 'vue';
import { NButton, NIcon, useMessage } from 'naive-ui';
import { ChatbubblesOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';

const props = defineProps<{
  userId: string;
  userName?: string;
  userAvatar?: string;
}>();

const emit = defineEmits<{
  (e: 'click'): void;
}>();

defineOptions({ name: 'IMChatButton' });

const message = useMessage();
const authStore = useAuthStore();

// 是否正在打开聊天
const opening = ref(false);

// 打开IM聊天
async function handleOpenChat() {
  opening.value = true;

  try {
    // 获取当前用户信息
    const currentUser = authStore.userInfo;
    const chatUserId = props.userId;

    // 检查是否是自己（用户信息位于 userInfo.user 下）
    if (currentUser?.user?.userId?.toString() === chatUserId) {
      message.warning('不能和自己聊天');
      return;
    }

    // 触发父组件打开IM聊天窗口
    emit('click');

    // 提示功能开发中，实际项目中应该调用IM SDK
    // message.info('正在打开聊天窗口...');

    // 模拟打开IM聊天
    // 在实际项目中，这里应该调用IM服务的API
    // 例如：
    // 1. WebSocket连接IM服务
    // 2. 打开IM聊天窗口组件
    // 3. 或者跳转到IM页面

    // 暂时使用提示
    message.success('IM功能开发中，请稍后...');
  } catch (e) {
    console.error('打开聊天失败', e);
    message.error('打开聊天失败');
  } finally {
    opening.value = false;
  }
}
</script>

<template>
  <NButton :loading="opening" type="info" size="small" @click="handleOpenChat">
    <template #icon>
      <NIcon aria-hidden="true"><ChatbubblesOutline /></NIcon>
    </template>
    聊天
  </NButton>
</template>

<style scoped>
/* 组件样式由Naive UI自动处理 */
</style>
