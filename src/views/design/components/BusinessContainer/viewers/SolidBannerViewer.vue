<script setup lang="ts">
import { computed } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';

// 纯展示组件：读取配色配置（theme 主题色或自定义颜色），其余为静态预览数据
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

const authStore = useAuthStore();
const userName = computed(() => authStore.userInfo?.user?.nickName || authStore.userInfo?.user?.userName || '同事');
const greetWord = computed(() => {
  const h = new Date().getHours();
  if (h < 6) return '凌晨好';
  if (h < 9) return '早上好';
  if (h < 12) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
});

// 今日日期
const todayText = `${new Date().getMonth() + 1}月${new Date().getDate()}日`;

// 横幅背景色：custom 用自定义颜色，否则用默认主题蓝
const bannerBg = computed(() => {
  if (props.config?.bannerColorMode === 'custom' && props.config.bannerColor) {
    return `linear-gradient(120deg, ${props.config.bannerColor} 0%, ${props.config.bannerColor} 100%)`;
  }
  return 'linear-gradient(120deg, #4a6cf7 0%, #0e42d2 55%, #0a36b5 100%)';
});
</script>

<template>
  <!-- 纯色横幅：复现 /wecom/workbench 顶部纯色问候横幅外观（纯展示） -->
  <div class="solid-banner-viewer">
    <div class="sb-banner" :style="{ background: bannerBg }">
      <div class="sb-left">
        <h2 class="sb-title">
          <span class="sb-main">{{ greetWord }}</span>
          <span class="sb-name">{{ userName }}</span>
          <span class="sb-end">，欢迎回来</span>
          <span class="sb-inline">
            今日待办
            <em>12</em>
            项
          </span>
        </h2>
        <div class="sb-meta">
          <span class="sb-badge">
            <WecomIcon name="calendar" :size="11" color="rgba(255,255,255,0.9)" />
            <span>{{ todayText }}</span>
          </span>
        </div>
      </div>
      <div class="sb-stats">
        <div class="sb-stat">
          <span class="sb-num">12</span>
          <span class="sb-label">待办</span>
        </div>
        <div class="sb-divider"></div>
        <div class="sb-stat">
          <span class="sb-num">3</span>
          <span class="sb-label">会议</span>
        </div>
        <div class="sb-divider"></div>
        <div class="sb-stat">
          <span class="sb-num">5</span>
          <span class="sb-label">消息</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.solid-banner-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.sb-banner {
  width: 100%;
  height: 100%;
  /* 不设自带圆角：外轮廓由设计编辑器「样式-圆角」设置控制 */
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  box-sizing: border-box;
  color: #fff;
  overflow: hidden;
}
.sb-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sb-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.sb-name {
  font-weight: 700;
}
.sb-inline {
  font-size: 14px;
  padding: 3px 9px;
  background: rgba(255, 255, 255, 0.22);
  border-radius: 20px;
  white-space: nowrap;
}
.sb-inline em {
  font-style: normal;
  font-weight: 700;
  color: #ffd700;
}
.sb-meta {
  display: flex;
  gap: 6px;
}
.sb-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  font-size: 11px;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 20px;
  white-space: nowrap;
}
.sb-stats {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-shrink: 0;
}
.sb-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 44px;
}
.sb-num {
  font-size: 26px;
  font-weight: 700;
}
.sb-label {
  font-size: 12px;
  opacity: 0.85;
}
.sb-divider {
  width: 1px;
  height: 36px;
  background: rgba(255, 255, 255, 0.35);
}
</style>
