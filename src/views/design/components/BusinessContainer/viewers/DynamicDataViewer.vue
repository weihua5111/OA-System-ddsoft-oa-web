<script setup lang="ts">
// 纯展示组件：4 张统计卡强制单行等宽排列，数值为静态演示数据
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
</script>

<template>
  <!-- 动态数据：复现 /wecom/workbench 顶部 4 张统计卡片外观（纯展示） -->
  <div class="dynamic-data-viewer">
    <div class="stat-cards-row">
      <div class="stat-card-item">
        <div class="stat-card-icon" style="background: #e3f2fd">
          <WecomIcon name="list-checks" :size="18" color="#2196F3" />
        </div>
        <div class="stat-card-info">
          <span class="stat-card-num">12</span>
          <span class="stat-card-label">待办事项</span>
        </div>
      </div>
      <div class="stat-card-item">
        <div class="stat-card-icon" style="background: #e0f2e9">
          <WecomIcon name="clipboard-check" :size="18" color="#10b981" />
        </div>
        <div class="stat-card-info">
          <span class="stat-card-num">86</span>
          <span class="stat-card-label">已办事项</span>
        </div>
      </div>
      <div class="stat-card-item">
        <div class="stat-card-icon" style="background: #ede7f6">
          <WecomIcon name="send" :size="18" color="#8B5CF6" />
        </div>
        <div class="stat-card-info">
          <span class="stat-card-num">24</span>
          <span class="stat-card-label">抄送消息</span>
        </div>
      </div>
      <div class="stat-card-item">
        <div class="stat-card-icon" style="background: #fce4ec">
          <WecomIcon name="bell" :size="18" color="#E91E63" />
        </div>
        <div class="stat-card-info">
          <span class="stat-card-num">5</span>
          <span class="stat-card-label">消息</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dynamic-data-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: stretch; /* 高度随容器拉伸，自适应容器整体高度 */
}
.stat-cards-row {
  display: flex;
  flex-wrap: nowrap; /* 4 张统计卡始终占满一行，不换行 */
  align-items: stretch;
  gap: 12px;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.stat-card-item {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 14px 16px;
  border: 1px solid #eef0f5;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  box-sizing: border-box;
}
.stat-card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.stat-card-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.stat-card-num {
  font-size: 18px;
  font-weight: 700;
  color: #1a1a1a;
  line-height: 1.2;
}
.stat-card-label {
  font-size: 12px;
  color: #999;
  font-weight: 500;
}
</style>
