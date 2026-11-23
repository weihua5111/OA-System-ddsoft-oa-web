<script setup lang="ts">
/**
 * 工作台指标卡
 *
 * 20261123-chenweihua：外观改成 /oa/contract/list 统计卡（stat-card）同款 ——
 * 白底圆角卡 + 左侧 48px 浅色图标块 + 右侧「彩色数值 + 灰色标签」，
 * hover 上浮 2px 并加深阴影。原先的左侧色带 + 灰底样式废弃。
 * 图标由调用方按指标含义传入，配色仍按 tone 映射（与合同列表同一套色板）。
 */
import type { Component } from 'vue';
import { NIcon } from 'naive-ui';

interface Props {
  /** 指标名 */
  label: string;
  /** 指标值（已格式化好的文本） */
  value: string;
  /** 指标图标（ionicons5 组件）。必传：函数式组件作 withDefaults 默认值会被 Vue 当工厂函数调用 */
  icon: Component;
  /** 配色口径 */
  tone?: 'primary' | 'success' | 'warning' | 'info';
}

withDefaults(defineProps<Props>(), { tone: 'primary' });

/** tone → 主色 / 图标底色：与 /oa/contract/list 的 statusIconMap 同一套色板 */
const TONE_COLORS: Record<string, { color: string; bgColor: string }> = {
  primary: { color: '#0088fe', bgColor: '#e6f7ff' },
  success: { color: '#00a744', bgColor: '#f6ffed' },
  warning: { color: '#fa8c16', bgColor: '#fff7e6' },
  info: { color: '#13c2c2', bgColor: '#e6fffb' }
};
</script>

<template>
  <div class="dashboard-metric">
    <div class="stat-content">
      <div class="stat-icon" :style="{ background: TONE_COLORS[tone].bgColor }">
        <NIcon :component="icon" :size="24" :color="TONE_COLORS[tone].color" aria-hidden="true" />
      </div>
      <div class="stat-info">
        <div class="stat-value" :style="{ color: TONE_COLORS[tone].color }">{{ value }}</div>
        <div class="stat-label">{{ label }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 卡片外观对齐 NCard stat-card：白底、8px 圆角、16px 内边距、发丝阴影 */
.dashboard-metric {
  padding: 16px;
  border-radius: 8px;
  background: #fff;
  box-shadow:
    0 0 0 0.5px rgba(0, 0, 0, 0.05),
    0 1px 2px rgba(0, 0, 0, 0.06);
  transition:
    transform 0.3s,
    box-shadow 0.3s;
}

.dashboard-metric:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}
</style>
