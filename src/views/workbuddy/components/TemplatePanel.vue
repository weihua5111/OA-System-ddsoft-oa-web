<script setup lang="ts">
/**
 * WorkAi 侧边栏"常用模板"导航页
 * 以分组网格展示常用模板（源于 TEMPLATE_LIST），点击任一模板后：
 * 将其提示词预填到聊天输入框并切回会话视图（模仿 TraeWork 的模板一键带入体验）。
 */
import { computed } from 'vue';
import { Icon } from '@iconify/vue';
import { TEMPLATE_LIST } from '../mock-data';
import type { TemplateItem } from '../types';
import { useSessionStore } from '../use-session-store';

/** 共享 store（fillInput 预填输入框并切回会话） */
const store = useSessionStore();

/** 按分类分组模板（保持首次出现顺序） */
const groupedTemplates = computed(() => {
  const groups: { category: string; items: TemplateItem[] }[] = [];
  for (const tpl of TEMPLATE_LIST) {
    const group = groups.find(g => g.category === tpl.category);
    if (group) group.items.push(tpl);
    else groups.push({ category: tpl.category, items: [tpl] });
  }
  return groups;
});

/** 点击模板：将其提示词预填到输入框并切回会话视图 */
function pickTemplate(tpl: TemplateItem) {
  store.fillInput(tpl.prompt);
}
</script>

<template>
  <div class="workbuddy-template">
    <div class="workbuddy-panel-head">
      <h2 class="workbuddy-panel-title">常用模板</h2>
      <p class="workbuddy-panel-sub">选择一个模板快速开始，内容会自动带入对话输入框</p>
    </div>

    <div v-for="group in groupedTemplates" :key="group.category" class="workbuddy-template__group">
      <div class="workbuddy-template__category">{{ group.category }}</div>
      <div class="workbuddy-template__grid">
        <div
          v-for="tpl in group.items"
          :key="tpl.key"
          class="template-card"
          role="button"
          tabindex="0"
          @click="pickTemplate(tpl)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
        >
          <span class="template-card__icon">
            <Icon :icon="tpl.icon" aria-hidden="true" />
          </span>
          <div class="template-card__body">
            <div class="template-card__name">{{ tpl.name }}</div>
            <div class="template-card__desc">{{ tpl.desc }}</div>
          </div>
          <span class="template-card__use">
            <Icon icon="ion:arrow-forward-circle-outline" aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.workbuddy-template {
  max-width: 880px;
  margin: 0 auto;
  padding: 24px 20px 40px;
}
.workbuddy-template__group {
  margin-bottom: 22px;
}
.workbuddy-template__category {
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--wb-text-2);
}
.workbuddy-template__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.template-card {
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
.template-card:hover {
  border-color: var(--n-primary-color, #0e42d2);
  box-shadow: 0 4px 14px rgba(14, 66, 210, 0.12);
  transform: translateY(-2px);
}
.template-card__icon {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: var(--wb-on-primary);
  background: linear-gradient(135deg, #0e42d2, #5c86ff);
  flex-shrink: 0;
}
.template-card__body {
  flex: 1;
  min-width: 0;
}
.template-card__name {
  font-size: 13px;
  font-weight: 500;
  color: var(--wb-text-1);
}
.template-card__desc {
  margin-top: 3px;
  font-size: 11px;
  color: var(--wb-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.template-card__use {
  color: var(--wb-text-faint);
  font-size: 16px;
  flex-shrink: 0;
}
.template-card:hover .template-card__use {
  color: var(--n-primary-color, #0e42d2);
}
</style>
