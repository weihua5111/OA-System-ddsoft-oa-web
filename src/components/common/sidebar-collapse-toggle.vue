<script setup lang="ts">
/**
 * 20261228-chenweihua：独立子系统左侧栏统一收起/展开按钮。
 * 挂载约定：推荐以 inline 模式放在 <header> 内、面包屑/标题 div 的紧邻左侧（参考 /audit/workspace）；
 * 侧栏收起后整体隐藏不占列，按钮始终留在顶栏；兼容旧 aside 绝对定位模式（需父级 position: relative）。
 * 视觉上用「面板」图标而非箭头，避免看起来像返回按钮。
 */
withDefaults(
  defineProps<{
    /** 当前侧栏是否已收起 */
    collapsed?: boolean;
    /** 侧栏名称，仅用于拼装无障碍提示，如「内控审计导航」 */
    label?: string;
    /** 行内模式：用于放在顶栏面包屑左侧，不绝对定位、不单独占列 */
    inline?: boolean;
  }>(),
  { collapsed: false, label: '', inline: false }
);

const emit = defineEmits<{
  (e: 'toggle'): void;
}>();
</script>

<template>
  <button
    type="button"
    class="side-collapse-toggle"
    :class="{ 'is-collapsed': collapsed, 'is-inline': inline }"
    :aria-expanded="!collapsed"
    :aria-label="`${collapsed ? '展开' : '收起'}${label || '侧栏'}`"
    :title="collapsed ? '展开侧栏' : '收起侧栏'"
    data-testid="sidebar-collapse-toggle"
    @click.stop="emit('toggle')"
  >
    <!-- 侧栏面板图标：外框 + 左侧分栏线，收起态高亮分栏提示可展开 -->
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9 4v16" />
    </svg>
  </button>
</template>

<style scoped>
.side-collapse-toggle {
  position: absolute;
  top: 15px;
  right: -12px;
  z-index: 30;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid rgb(var(--base-text-color, 71 85 105) / 0.14);
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: rgb(var(--base-text-color, 71 85 105) / 0.52);
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}
.side-collapse-toggle:hover {
  color: rgb(var(--primary-color, 37 99 235));
  border-color: rgb(var(--primary-color, 37 99 235));
  background: rgb(var(--base-text-color, 71 85 105) / 0.06);
}
/* 收起后侧栏为 36px 窄轨，按钮固定在窄轨内，不覆盖右侧面包屑等文字 */
.side-collapse-toggle.is-collapsed {
  right: auto;
  left: 6px;
  border-color: transparent;
  background: transparent;
  color: rgb(var(--base-text-color, 71 85 105) / 0.62);
}
.side-collapse-toggle.is-collapsed:hover {
  border-color: rgb(var(--primary-color, 37 99 235) / 0.4);
  background: rgb(var(--base-text-color, 71 85 105) / 0.06);
  color: rgb(var(--primary-color, 37 99 235));
}
/* 行内模式：嵌入顶栏，位于面包屑左侧，与顶栏按钮同高，收起/展开均不额外占列；默认显示边框 */
.side-collapse-toggle.is-inline {
  position: static;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border: 1px solid rgb(var(--base-text-color, 71 85 105) / 0.2);
  border-radius: 7px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: rgb(var(--base-text-color, 71 85 105) / 0.58);
}
.side-collapse-toggle.is-inline:hover {
  border-color: rgb(var(--primary-color, 37 99 235) / 0.5);
  background: rgb(var(--primary-color, 37 99 235) / 0.06);
  color: rgb(var(--primary-color, 37 99 235));
}
</style>
