<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElPagination, ElSegmented } from 'element-plus';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
// 20261106-chenweihua（T6）：编辑器预览静态目录，见 ../workbenchDemoData
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { materialList } from '../workbenchDemoData';

// 纯展示组件：资料列表按配置的 materials 过滤 + materialView 决定视图（列表/宫格）
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

const viewMode = ref<'list' | 'grid'>(props.config?.materialView === 'grid' ? 'grid' : 'list');
// el-segmented 视图切换选项
const viewSegOptions = [
  { label: '列表', value: 'list' },
  { label: '宫格', value: 'grid' }
];

// 类型标签映射（与工作台一致）
const typeLabels: Record<string, string> = {
  folder: '文件夹',
  html: '网页',
  css: '样式表',
  config: '配置',
  doc: 'Word',
  docx: 'Word'
};

const configuredIds = (props.config?.materials || []).map(Number);
const visibleList = computed(() =>
  configuredIds.length ? materialList.filter(m => configuredIds.includes(m.id)) : materialList
);

// 每页 8 条
const pageSize = 8;
const currentPage = ref(1);
const pagedList = computed(() =>
  visibleList.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize)
);
</script>

<template>
  <!-- 常用资料：复现 /wecom/workbench 常用资料卡片外观（纯展示，列表/宫格双视图） -->
  <div class="common-materials-viewer">
    <div class="main-card material-card">
      <div class="card-header">
        <h3 class="card-title">
          <WecomIcon name="folder" :size="14" color="#F59E0B" />
          常用资料
          <span class="material-total-badge">{{ visibleList.length }}</span>
        </h3>
        <div class="material-header-right">
          <!-- 右上角视图切换（只读，Element Plus el-segmented，按配置默认布局展示） -->
          <ElSegmented v-model="viewMode" :options="viewSegOptions" size="small" />
          <span class="material-more">更多</span>
        </div>
      </div>

      <!-- 列表视图（默认） -->
      <div v-if="viewMode === 'list'" class="material-list">
        <div v-for="item in pagedList" :key="item.id" class="material-list-item">
          <div class="material-list-icon" :style="{ backgroundColor: item.color + '14' }">
            <WecomIcon :name="item.iconName" :size="18" :color="item.color" />
          </div>
          <span class="material-list-name">{{ item.name }}</span>
          <span class="material-list-type">{{ typeLabels[item.type] }}</span>
          <span class="material-list-size">{{ item.size || '—' }}</span>
          <span class="material-list-time">{{ item.modifiedTime || '—' }}</span>
        </div>
      </div>

      <!-- 宫格视图 -->
      <div v-else class="material-grid">
        <div v-for="item in pagedList" :key="item.id" class="material-grid-item">
          <div class="material-grid-icon">
            <WecomIcon :name="item.iconName" :size="28" :color="item.color" />
          </div>
          <span class="material-grid-name">{{ item.name }}</span>
        </div>
      </div>

      <!-- 分页控件（总条数超过每页条数时显示，Element Plus el-pagination） -->
      <ElPagination
        v-if="visibleList.length > pageSize"
        v-model:current-page="currentPage"
        class="material-pagination"
        :page-size="pageSize"
        :total="visibleList.length"
        layout="prev, pager, next"
        size="small"
      />
    </div>
  </div>
</template>

<style scoped>
.common-materials-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
}
.material-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  /* 不设自带圆角：外轮廓由设计编辑器「样式-圆角」设置控制 */
  padding: 16px 18px;
  border: 1px solid #eef0f5;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  height: 100%; /* 高度随容器自适应，不写死 */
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
.material-total-badge {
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
.material-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.material-more {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-left: 12px;
  white-space: nowrap;
}
.material-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.material-list-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
}
.material-list-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.material-list-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.material-list-type {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
  min-width: 48px;
  text-align: center;
}
.material-list-size {
  flex-shrink: 0;
  font-size: 11px;
  color: #bbb;
  min-width: 60px;
  text-align: right;
}
.material-list-time {
  flex-shrink: 0;
  font-size: 11px;
  color: #bbb;
  min-width: 80px;
  text-align: right;
}
.material-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 6px;
  align-content: start;
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.material-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px;
  border-radius: 10px;
}
.material-grid-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.material-grid-name {
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.material-pagination {
  justify-content: center;
  margin-top: 8px;
}
</style>
