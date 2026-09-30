<!--
 * 主题与编辑器偏好的同步冲突横幅（文档 35 §8.1）。
 *
 * 本机存在未同步偏好、后台又是不同值时，prefs store 置起 preferenceConflict；
 * 首页与编辑器两处各挂一份，提示用户保留哪一份：
 * 「保留本机并上传」把本机近期改动推成后台权威，「采用后台」以后台值为准。
 * 20260930-chenweihua
 -->
<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { usePrefsStore } from '../stores';

const prefsStore = usePrefsStore();
const { preferenceConflict: conflict } = storeToRefs(prefsStore);

function resolve(choice: 'local' | 'remote'): void {
  prefsStore.resolvePreferenceConflict(choice);
}
</script>

<template>
  <div v-if="conflict" class="studio-prefs-conflict" role="alert">
    <span class="studio-prefs-conflict__icon i-lucide-refresh-cw" />
    <span class="studio-prefs-conflict__text">偏好同步冲突：本机有未同步的偏好设置，后台存有不同值</span>
    <button class="studio-text-btn" type="button" @click="resolve('local')">保留本机并上传</button>
    <button class="studio-text-btn is-primary" type="button" @click="resolve('remote')">采用后台</button>
  </div>
</template>

<style scoped>
.studio-prefs-conflict {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 8px 16px;
  font-size: var(--st-font-size-sm);
  color: var(--st-text);
  background: color-mix(in srgb, var(--st-accent) 10%, var(--st-bg));
  border-bottom: 1px solid color-mix(in srgb, var(--st-accent) 30%, var(--st-border));
}

.studio-prefs-conflict__icon {
  flex: none;
  color: var(--st-accent);
}

.studio-prefs-conflict__text {
  flex: 1 1 auto;
}
</style>
