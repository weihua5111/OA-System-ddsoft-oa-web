<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElPagination } from 'element-plus';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
// 20261106-chenweihua（T6）：编辑器预览静态目录，见 ../workbenchDemoData
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { quickAppList } from '../workbenchDemoData';

// 纯展示组件：应用列表按配置的 quickApps 过滤，静态渲染外观
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

// 配置选中的应用项（缺省全选）
const configuredIds = (props.config?.quickApps || []).map(Number);
const visibleApps = computed(() =>
  configuredIds.length ? quickAppList.filter(a => configuredIds.includes(a.id)) : quickAppList
);

// 每页 6 个（3 列 × 2 行）
const pageSize = 6;
const currentPage = ref(1);
const pagedApps = computed(() =>
  visibleApps.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize)
);
</script>

<template>
  <!-- 常用入口：复现 /wecom/workbench 常用入口卡片外观（纯展示） -->
  <div class="quick-entry-viewer">
    <div class="right-card quick-card">
      <div class="card-header">
        <h3 class="card-title">
          <WecomIcon name="zap" :size="14" color="#F59E0B" />
          常用入口
          <span class="quick-total-badge">{{ visibleApps.length }}</span>
        </h3>
      </div>
      <div class="quick-grid">
        <div v-for="q in pagedApps" :key="q.id" class="quick-item">
          <div class="quick-icon-wrap" :style="{ backgroundColor: q.color }">
            <WecomIcon :name="q.iconName" :size="18" color="#fff" />
            <span v-if="q.badge" class="quick-icon-badge">{{ q.badge }}</span>
          </div>
          <span>{{ q.name }}</span>
        </div>
      </div>
      <!-- 分页控件（应用较多时显示，Element Plus el-pagination） -->
      <ElPagination
        v-if="visibleApps.length > pageSize"
        v-model:current-page="currentPage"
        class="quick-pagination"
        :page-size="pageSize"
        :total="visibleApps.length"
        layout="prev, pager, next"
        size="small"
      />
    </div>
  </div>
</template>

<style scoped>
.quick-entry-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.right-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  /* 不设自带圆角：外轮廓由设计编辑器「样式-圆角」设置控制 */
  padding: 16px 18px;
  border: 1px solid #eef0f5;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%; /* 高度随容器自适应，不写死 */
  box-sizing: border-box;
}
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
.quick-total-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  border-radius: 9px;
  background: #ef4444;
  color: #fff;
}
.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 6px;
  border-radius: 10px;
  font-size: 12px;
  color: #555;
  font-weight: 500;
}
.quick-icon-wrap {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.quick-icon-badge {
  position: absolute;
  top: -4px;
  right: -8px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  border-radius: 9px;
  background: #ef4444;
  color: #fff;
}
.quick-pagination {
  justify-content: center;
  margin-top: 12px;
}
</style>
