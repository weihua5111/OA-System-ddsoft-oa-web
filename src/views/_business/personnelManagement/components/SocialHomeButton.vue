<script setup lang="ts">
/**
 * 社交主页按钮组件
 * FlowEngine - 个人档案模块
 * 功能：跳转到用户的社交主页
 */
import { ref } from 'vue';
import { NButton, NIcon, useMessage } from 'naive-ui';

import {
  GlobeOutline
} from '@vicons/ionicons5';;;

defineOptions({ name: 'SocialHomeButton' });

const props = defineProps<{
  userId?: string;
  userName?: string;
}>();

const emit = defineEmits<{
  (e: 'click'): void;
}>();

const message = useMessage();

// 是否正在跳转
const jumping = ref(false);

// 跳转到社交主页
async function handleSocialHome() {
  jumping.value = true;

  try {
    // 检查是否有userId
    if (!props.userId) {
      message.warning('用户ID不存在');
      return;
    }

    // 触发父组件事件
    emit('click');

    // 打开社交主页
    window.open(`/personalWeibo?id=${props.userId}`, '_blank');
  } catch (e) {
    console.error('打开社交主页失败', e);
    message.error('打开社交主页失败');
  } finally {
    jumping.value = false;
  }
}
</script>

<template>
  <NButton
    :loading="jumping"
    size="small"
    @click="handleSocialHome"
  >
    <template #icon>
      <NIcon aria-hidden="true"><GlobeOutline /></NIcon>
    </template>
    社交主页
  </NButton>
</template>

<style scoped>
/* 组件样式由Naive UI自动处理 */
</style>
