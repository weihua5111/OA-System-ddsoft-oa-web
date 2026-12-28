<script setup lang="ts">
/**
 * 工作台顶栏：传统视图 / 全部流程页面菜单 / 命令面板 / AI 开关 / 移动端抽屉开关。
 */
import { ref } from 'vue';
import { WORKFLOW_CLASSIC_LINKS } from '../semantic/objects';

defineProps<{ aiEnabled: boolean }>();

const emit = defineEmits<{
  (e: 'classic', route?: string): void;
  (e: 'openPalette'): void;
  (e: 'toggleAi'): void;
  (e: 'toggleSidebar'): void;
  (e: 'toggleContext'): void;
}>();

defineOptions({ name: 'WorkspaceTopbar' });

const allPagesOpen = ref(false);

function onClassic(route?: string): void {
  allPagesOpen.value = false;
  emit('classic', route);
}

function onOpenPalette(): void {
  emit('openPalette');
}

function onToggleAi(): void {
  emit('toggleAi');
}

function onToggleSidebar(): void {
  emit('toggleSidebar');
}

function onToggleContext(): void {
  emit('toggleContext');
}
</script>

<template>
  <header class="wfaw-topbar">
    <div class="wfaw-brand">
      <button type="button" class="wfaw-icon-btn only-narrow" aria-label="打开任务侧栏" @click="onToggleSidebar">
        ☰
      </button>
      <div class="wfaw-brand-text">
        <strong>流程智能工作台</strong>
        <span>确定性 Planner · 真实 Action Gateway</span>
      </div>
    </div>
    <div class="wfaw-top-actions">
      <button type="button" class="wfaw-top-btn" aria-label="切换到传统视图" @click="onClassic()">传统视图</button>
      <div class="wfaw-menu-wrap">
        <button
          type="button"
          class="wfaw-top-btn"
          aria-haspopup="menu"
          :aria-expanded="allPagesOpen"
          @click="allPagesOpen = !allPagesOpen"
        >
          全部流程页面
        </button>
        <div v-if="allPagesOpen" class="wfaw-pages-menu" role="menu" aria-label="全部流程页面">
          <button
            v-for="link in WORKFLOW_CLASSIC_LINKS"
            :key="link.key"
            type="button"
            role="menuitem"
            class="wfaw-pages-item"
            @click="onClassic(link.route)"
          >
            <strong>{{ link.label }}</strong>
            <span>{{ link.hint }}</span>
          </button>
        </div>
      </div>
      <button type="button" class="wfaw-top-btn" aria-label="打开命令面板" @click="onOpenPalette">命令 Ctrl+K</button>
      <button
        type="button"
        class="wfaw-top-btn"
        :class="{ 'is-off': !aiEnabled }"
        :aria-pressed="aiEnabled"
        aria-label="切换 AI 入口开关"
        @click="onToggleAi"
      >
        AI 入口：{{ aiEnabled ? '已开启' : '已关闭' }}
      </button>
      <button type="button" class="wfaw-top-btn only-narrow" aria-label="打开上下文检查器" @click="onToggleContext">
        上下文
      </button>
    </div>
  </header>
</template>
