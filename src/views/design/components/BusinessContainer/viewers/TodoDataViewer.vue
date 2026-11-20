<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElSegmented } from 'element-plus';
// 20261106-chenweihua（T6）：编辑器预览静态目录，见 ../workbenchDemoData
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';
import { todoList } from '../workbenchDemoData';

// 纯展示组件：tabs 与列表使用静态演示数据，仅渲染外观
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

// 读配置中的数据源，动态生成二级筛选 tab（与工作台一致：恒含「全部」聚合）
const disabledSources = (props.config?.statSources || []).filter(s => s.enabled && s.id !== 'all');

// 一级 tab（待办/待阅/通知），v-model 选中态（纯展示，不随点击切换）
const readSegOptions = [
  { key: 'todo', label: '待办', value: 'todo' },
  { key: 'read', label: '待阅', value: 'read' },
  { key: 'notify', label: '通知', value: 'notify' }
];
const activeRead = ref('todo');

// 二级筛选 tab：恒含「全部」+ 配置启用的数据源
const filterSegOptions = computed(() => [
  { label: '全部', value: 'all' },
  ...disabledSources.map(s => ({ label: s.name, value: s.id }))
]);
const activeFilter = ref('all');

// 一级 tab 计数（与工作台待办统计一致：待办=审批+任务，待阅=抄送，通知=知会）
const counts = computed(() => ({
  todo: todoList.filter(t => ['approval', 'task'].includes(t.type)).length,
  read: todoList.filter(t => ['cc'].includes(t.type)).length,
  notify: todoList.filter(t => ['notice'].includes(t.type)).length
}));

// 展示数据：待办 tab 下的审批/任务事项（最多 7 条，超出自动裁剪）
const displayList = computed(() => todoList.filter(t => ['approval', 'task'].includes(t.type)).slice(0, 7));

// 各类型小圆点颜色（与工作台一致）
const todoTypeColors: Record<string, string> = {
  approval: '#07c160',
  task: '#3B82F6',
  notice: '#F59E0B',
  cc: '#8B5CF6'
};
</script>

<template>
  <!-- 待办数据：复现 /wecom/workbench 待办事项卡片外观（纯展示） -->
  <div class="todo-data-viewer">
    <div class="main-card todo-card">
      <div class="card-header">
        <!-- 一级 tabs：待办 / 待阅 / 通知（Element Plus el-segmented） -->
        <ElSegmented v-model="activeRead" :options="readSegOptions" size="small">
          <template #default="{ item }">
            <span>{{ item.label }}</span>
            <span v-if="counts[item.key] > 0" class="read-badge">{{ counts[item.key] }}</span>
          </template>
        </ElSegmented>
        <!-- 二级 tabs（数据源，靠右） -->
        <ElSegmented v-model="activeFilter" :options="filterSegOptions" size="small" />
      </div>
      <div class="todo-list">
        <div v-for="item in displayList" :key="item.id" class="todo-item" :class="{ urgent: item.urgent }">
          <span class="todo-type-dot" :style="{ backgroundColor: todoTypeColors[item.type] }"></span>
          <span class="todo-title">{{ item.title }}</span>
          <span class="todo-from">{{ item.from }}</span>
          <span class="todo-time">{{ item.time }}</span>
          <span v-if="item.urgent" class="urgent-tag">紧急</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.todo-data-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.main-card {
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
  gap: 10px;
  flex-wrap: wrap;
}
/* el-segmented 选中段内徽标 */
:deep(.el-segmented__item) {
  position: relative;
}
.read-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: #ef4444;
  border-radius: 9px;
  line-height: 18px;
  box-sizing: border-box;
}
.todo-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1; /* 占据卡片剩余高度，适应容器高度 */
  min-height: 0;
  overflow: auto;
}
.todo-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
}
.todo-item.urgent {
  background: #fef2f2;
}
.todo-type-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.todo-title {
  flex: 1;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.todo-from {
  font-size: 11px;
  color: #999;
  flex-shrink: 0;
}
.todo-time {
  font-size: 11px;
  color: #bbb;
  flex-shrink: 0;
}
.urgent-tag {
  font-size: 10px;
  padding: 1px 6px;
  background: #ff4d4f;
  color: #fff;
  border-radius: 4px;
  font-weight: 600;
  flex-shrink: 0;
}
</style>
