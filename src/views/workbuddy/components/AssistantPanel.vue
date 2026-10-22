<script setup lang="ts">
/**
 * WorkAi 侧边栏"助理"导航页
 * 以卡片网格展示可选助理（源于 EXPERT_LIST），点击任一助理后：
 * 预填「@助理名 」到聊天输入框并切回会话视图（模仿 WorkBuddy 的"召唤"体验）。
 */
import { ref } from 'vue';
import { Icon } from '@iconify/vue';
import { EXPERT_LIST } from '../mock-data';
import type { ExpertItem } from '../types';
import { useSessionStore } from '../use-session-store';

/** 助理列表共享 store（用于 fillInput 预填输入框并切回会话） */
const store = useSessionStore();

/** 当前选中的助理 key（用于卡片高亮） */
const selectedKey = ref<string | null>(null);

/** 点击助理：预填「@助理名 」到输入框并切回会话视图 */
function pickExpert(expert: ExpertItem) {
  selectedKey.value = expert.key;
  store.fillInput(`@${expert.name} `);
}
</script>

<template>
  <div class="workbuddy-assistant">
    <div class="workbuddy-panel-head">
      <h2 class="workbuddy-panel-title">选择你的助理</h2>
      <p class="workbuddy-panel-sub">点击某位助理，将其"召唤"到对话中开始协作</p>
    </div>

    <div class="workbuddy-assistant__grid">
      <div
        v-for="expert in EXPERT_LIST"
        :key="expert.key"
        class="assistant-card"
        :class="{ 'is-selected': selectedKey === expert.key }"
        role="button"
        tabindex="0"
        @click="pickExpert(expert)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <div class="assistant-card__avatar" :style="{ backgroundColor: expert.color || '#3B82F6' }">
          {{ expert.name.charAt(0) }}
        </div>
        <div class="assistant-card__info">
          <div class="assistant-card__name">{{ expert.name }}</div>
          <div class="assistant-card__action">
            <Icon icon="ion:sparkles-outline" aria-hidden="true" />
            <span>开始对话</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.workbuddy-assistant {
  max-width: 720px;
  margin: 0 auto;
  padding: 28px 20px 40px;
}
.workbuddy-panel-head {
  margin-bottom: 20px;
}
.workbuddy-panel-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
  color: var(--wb-text-1);
}
.workbuddy-panel-sub {
  margin: 0;
  font-size: 12px;
  color: var(--wb-text-muted);
}
.workbuddy-assistant__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.assistant-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--wb-line-4);
  border-radius: 10px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
.assistant-card:hover {
  border-color: var(--n-primary-color, #0e42d2);
  box-shadow: 0 4px 14px rgba(14, 66, 210, 0.12);
  transform: translateY(-2px);
}
.assistant-card.is-selected {
  border-color: var(--n-primary-color, #0e42d2);
  box-shadow: 0 0 0 2px rgba(14, 66, 210, 0.12);
}
.assistant-card__avatar {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--wb-on-primary);
  font-size: 18px;
  font-weight: 600;
  flex-shrink: 0;
}
.assistant-card__info {
  min-width: 0;
}
.assistant-card__name {
  font-size: 13px;
  font-weight: 500;
  color: var(--wb-text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.assistant-card__action {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--n-primary-color, #0e42d2);
}
</style>
