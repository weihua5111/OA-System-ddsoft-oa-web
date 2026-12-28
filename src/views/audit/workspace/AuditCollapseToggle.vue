<script setup lang="ts">
/**
 * 20261228-R4 E-I18N-001：审计子系统专用侧栏折叠按钮。
 * 与全局 components/common/sidebar-collapse-toggle.vue 视觉/行为一致，
 * 但 aria-label/title 走审计双语，避免 EN 模式残留中文前缀。
 * 20261228-chenweihua：外观改为圆角方形 + 侧栏面板图标（避免像返回箭头）；
 * inline 模式用于嵌入顶栏面包屑左侧（不绝对定位、不单独占列）。
 */
import { computed } from 'vue';
import { useAuditI18n } from '../locales';

const props = withDefaults(
  defineProps<{
    collapsed?: boolean;
    /** 侧栏名称，仅用于拼装无障碍提示，如「内控审计导航」 */
    label?: string;
    /** 行内模式：放在顶栏面包屑左侧，不绝对定位 */
    inline?: boolean;
  }>(),
  { collapsed: false, label: '', inline: false }
);

const emit = defineEmits<{
  (e: 'toggle'): void;
}>();

const { locale } = useAuditI18n();

const ariaLabel = computed(() => {
  const en = locale.value === 'en-US';
  let action: string;
  if (props.collapsed) action = en ? 'Expand' : '展开';
  else action = en ? 'Collapse' : '收起';
  const fallback = en ? 'sidebar' : '侧栏';
  return `${action} ${props.label || fallback}`;
});

const title = computed(() => {
  const en = locale.value === 'en-US';
  if (props.collapsed) return en ? 'Expand sidebar' : '展开侧栏';
  return en ? 'Collapse sidebar' : '收起侧栏';
});
</script>

<template>
  <button
    type="button"
    class="side-collapse-toggle"
    :class="{ 'is-collapsed': collapsed, 'is-inline': inline }"
    :aria-expanded="!collapsed"
    :aria-label="ariaLabel"
    :title="title"
    data-testid="sidebar-collapse-toggle"
    @click.stop="emit('toggle')"
  >
    <!-- 侧栏面板图标：外框 + 左侧分栏线，直观表达「收起/展开侧栏」 -->
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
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
  transition:
    color 0.15s ease,
    border-color 0.15s ease,
    background-color 0.15s ease;
}
.side-collapse-toggle:hover {
  border-color: rgb(var(--primary-color, 37 99 235) / 0.4);
  background: rgb(var(--primary-color, 37 99 235) / 0.06);
  color: rgb(var(--primary-color, 37 99 235));
}
/* 收起态：贴侧栏窄轨左侧（侧栏宽度由宿主 CSS 保持 36px） */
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
/* 行内模式：嵌入顶栏，位于面包屑左侧，与顶栏按钮同高，不额外占列；默认显示边框 */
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
