<script setup lang="ts">
/**
 * 提示条宿主：页面挂一次即可，渲染 core/toast.ts 的队列。
 *
 * 依赖：../core/toast、../stores（主题）
 * 被依赖：index.vue
 *
 * 约束：必须 Teleport 到 body。首页列表区有 overflow，留在里面会被裁掉；
 *      Teleport 出去又读不到 .studio-home 上的 --st-* 令牌，
 *      因此这里所有颜色都写成「令牌 + 兜底值」，两种位置都能看。
 */
import { storeToRefs } from 'pinia';
import { dismissToast, toasts } from '../core/toast';
import { usePrefsStore } from '../stores';

defineOptions({ name: 'StudioToastHost' });

const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
</script>

<template>
  <Teleport to="body">
    <ul v-if="toasts.length" class="studio-toast" :data-theme="resolvedTheme" role="status" aria-live="polite">
      <li
        v-for="item in toasts"
        :key="item.id"
        class="studio-toast__item"
        :class="{ 'is-error': item.kind === 'error' }"
        @click="dismissToast(item.id)"
      >
        <span :class="item.kind === 'error' ? 'i-lucide-circle-alert' : 'i-lucide-circle-check'" />
        <span class="studio-toast__text">{{ item.text }}</span>
      </li>
    </ul>
  </Teleport>
</template>

<style scoped>
.studio-toast {
  position: fixed;
  top: 16px;
  left: 50%;
  /* 必须高过模块内所有浮层：遮罩 .studio-cheat-sheet 是 12000，
     提示条若被压在下面，失败提示在确认框还开着时就等于没提示。 */
  z-index: 15000;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  padding: 0;
  margin: 0;
  list-style: none;
  pointer-events: none;
  transform: translateX(-50%);
}

.studio-toast__item {
  display: flex;
  gap: 8px;
  align-items: center;
  max-width: min(420px, 90vw);
  padding: 8px 14px;
  font-size: var(--st-font-size-sm, 12px);
  color: var(--st-text, #0f172a);
  background: var(--st-bg, #ffffff);
  border: 1px solid var(--st-border, #e5e5e5);
  border-radius: var(--studio-radius-md, 6px);
  box-shadow: 0 6px 20px rgb(15 23 42 / 12%);
  pointer-events: auto;
  cursor: pointer;
}

/* 成功用克制的绿、失败用红，只落在图标上，底色保持白 —— 一排提示也不刺眼 */
.studio-toast__item .i-lucide-circle-check {
  color: #12a150;
}

.studio-toast__item.is-error {
  color: #d92d20;
  border-color: rgb(217 45 32 / 35%);
}

.studio-toast__text {
  overflow: hidden;
  color: var(--st-text, #0f172a);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.studio-toast[data-theme='dark'] .studio-toast__item {
  color: #e5e7eb;
  background: #1f2937;
  border-color: #374151;
}

.studio-toast[data-theme='dark'] .studio-toast__text {
  color: #e5e7eb;
}
</style>
