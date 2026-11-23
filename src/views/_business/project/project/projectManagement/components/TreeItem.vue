<script setup lang="ts">
/**
 * 树形节点组件
 * 用于甘特图树形表格的节点展示
 *
 * 功能说明：
 * 1. 树形节点展示
 * 2. 展开/收起
 * 3. 子节点递归渲染
 */
import { computed } from 'vue';
import { NIcon } from 'naive-ui';
import { ChevronDownOutline, ChevronForwardOutline } from '@vicons/ionicons5';
import type { ProjectTreeNode } from '../types';
const props = withDefaults(defineProps<Props>(), {
  num: 0,
  root: 0,
  nodes: 1
});

const emit = defineEmits<{
  (e: 'handlerExpand', model: ProjectTreeNode): void;
}>();

defineOptions({
  name: 'TreeItem'
});

interface Props {
  /** 树形节点数据 */
  model: ProjectTreeNode;
  /** 当前节点索引 */
  num?: number;
  /** 根节点层级 */
  root?: number;
  /** 兄弟节点数量 */
  nodes?: number;
  /** 完整树数据 */
  trees?: ProjectTreeNode[];
}

/** 节点样式类 */
const tdClass = computed(() => {
  return props.root === 0 ? 'td-border' : 'not-border';
});

/** 层级样式类 */
const levelClass = computed(() => {
  return props.model?.level !== undefined ? `leve-${props.model.level}` : '';
});

/** 其他节点样式类 */
const otherNodeClass = computed(() => {
  return props.model?.level !== undefined ? `other-node-${props.model.level}` : '';
});

/** 获取状态文本 */
function getStatusText(status?: string): string {
  const map: Record<string, string> = {
    '0': '未开始',
    '1': '进行中',
    '2': '已超时',
    '3': '已完成'
  };
  return map[status || '0'] || '未知';
}

/** 获取状态样式 */
function getStatusClass(status?: string): string {
  const map: Record<string, string> = {
    '0': 'status-default',
    '1': 'status-primary',
    '2': 'status-danger',
    '3': 'status-success'
  };
  return map[status || '0'] || 'status-default';
}

/** 格式化日期 */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** 处理展开/收起 */
function handlerExpand() {
  emit('handlerExpand', props.model);
}

/** 获取左侧偏移 */
const leftOffset = computed(() => {
  if (props.root === 0 || props.nodes === 1) return 0;
  return props.model.bLeft || 0;
});
</script>

<template>
  <div :class="tdClass" class="tree-item">
    <!-- 连接线 -->
    <span v-if="root !== 0 && nodes !== 1" class="before-line" :style="{ left: leftOffset + 'px' }"></span>
    <span class="heng-line"></span>

    <!-- 表格内容 -->
    <table class="tree-table" border="1" cellspacing="0" bordercolor="#e8e8e8">
      <!-- 表头 -->
      <tr v-if="root === 0">
        <th rowspan="2" class="td1">节点名称</th>
        <th rowspan="2" class="name">负责人</th>
        <th rowspan="2" class="time">开始时间</th>
        <th rowspan="2" class="time">结束时间</th>
        <th colspan="4" class="th-header">业务内容</th>
      </tr>
      <tr v-if="root === 0">
        <th class="th2">项目/任务</th>
        <th class="name">新建人</th>
        <th class="time">开始时间</th>
        <th class="time">结束时间</th>
      </tr>

      <!-- 数据行 -->
      <tr
        v-for="(item, index) in model.oaTasks?.length === 0 && !model.oaProject?.length ? [1] : model.oaTasks"
        :key="'task-' + index"
        :class="levelClass"
      >
        <!-- 节点名称 -->
        <td
          v-if="(model.oaTasks?.length && index === 0) || item === 1"
          class="td1"
          :rowspan="(model.oaTasks?.length || 0) + (model.oaProject?.length || 0) || 1"
        >
          <div class="td-title" @dblclick="handlerExpand">
            <span
              v-if="model.children?.length"
              class="tree-icon"
              :class="{ 'tree-open': model.isExpand }"
              role="button"
              tabindex="0"
              @click.stop="handlerExpand"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon :component="model.isExpand ? ChevronDownOutline : ChevronForwardOutline" aria-hidden="true" />
            </span>
            <span class="node-name" :title="model.name">{{ model.name }}</span>
          </div>
        </td>

        <!-- 负责人 -->
        <td
          v-if="(model.oaTasks?.length && index === 0) || item === 1"
          class="name"
          :rowspan="(model.oaTasks?.length || 0) + (model.oaProject?.length || 0) || 1"
        >
          {{ model.managerName || '-' }}
        </td>

        <!-- 开始时间 -->
        <td
          v-if="(model.oaTasks?.length && index === 0) || item === 1"
          class="time"
          :rowspan="(model.oaTasks?.length || 0) + (model.oaProject?.length || 0) || 1"
        >
          {{ formatDate(model.startDate) }}
        </td>

        <!-- 结束时间 -->
        <td
          v-if="(model.oaTasks?.length && index === 0) || item === 1"
          class="time"
          :rowspan="(model.oaTasks?.length || 0) + (model.oaProject?.length || 0) || 1"
        >
          {{ formatDate(model.endDate) }}
        </td>

        <!-- 任务信息 -->
        <td class="td2">
          <span v-if="model.oaTasks?.length" class="task-tag">【任务】</span>
          {{ model.oaTasks?.length ? item.title : '' }}
        </td>
        <td>{{ model.oaTasks?.length && item.executor?.name ? item.executor.name : '-' }}</td>
        <td class="time">{{ model.oaTasks?.length && item.startDate ? formatDate(item.startDate) : '-' }}</td>
        <td class="time">{{ model.oaTasks?.length && item.deadline ? formatDate(item.deadline) : '-' }}</td>
      </tr>

      <!-- 项目行 -->
      <tr v-for="(item, index) in model.oaProject || []" :key="'project-' + index" :class="levelClass">
        <td v-if="index === 0" class="td1" :rowspan="model.oaProject?.length || 1">
          <div class="td-title" @dblclick="handlerExpand">
            <span
              v-if="model.children?.length"
              class="tree-icon"
              :class="{ 'tree-open': model.isExpand }"
              role="button"
              tabindex="0"
              @click.stop="handlerExpand"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon :component="model.isExpand ? ChevronDownOutline : ChevronForwardOutline" aria-hidden="true" />
            </span>
            <span class="node-name" :title="model.name">{{ model.name }}</span>
          </div>
        </td>
        <td v-if="index === 0" class="name" :rowspan="model.oaProject?.length || 1">
          {{ model.managerName || '-' }}
        </td>
        <td v-if="index === 0" class="time" :rowspan="model.oaProject?.length || 1">
          {{ formatDate(model.startDate) }}
        </td>
        <td v-if="index === 0" class="time" :rowspan="model.oaProject?.length || 1">
          {{ formatDate(model.endDate) }}
        </td>
        <td class="td2">
          <span class="project-tag">【项目】</span>
          {{ item.title || item.name }}
        </td>
        <td>{{ item.client || '-' }}</td>
        <td class="time">{{ item.createDate ? formatDate(item.createDate) : '-' }}</td>
        <td class="time">{{ item.endDate ? formatDate(item.endDate) : '-' }}</td>
      </tr>
    </table>

    <!-- 子节点 -->
    <div v-show="model.isExpand" class="other-node" :class="otherNodeClass">
      <TreeItem
        v-for="(child, i) in model.children"
        :key="'child-' + i"
        :num="i"
        :root="1"
        :nodes="model.children?.length || 0"
        :trees="trees"
        :model="child"
        @handler-expand="m => emit('handlerExpand', m)"
      />
    </div>
  </div>
</template>

<style scoped>
.tree-item {
  position: relative;
}

.td-border {
  /* 根节点样式 */
}

.not-border {
  /* 子节点样式 */
}

.before-line {
  position: absolute;
  top: 0;
  height: 100%;
  border-left: 1px solid var(--line-color);
  z-index: 1;
}

.heng-line {
  width: 100%;
  height: 2px;
  background-color: var(--hover-bg-color);
  display: block;
}

.tree-table {
  width: 100%;
  border-collapse: collapse;
}

th {
  background: rgb(var(--container-bg-color));
  height: 40px;
  line-height: 40px;
  text-align: center;
  font-weight: 600;
  color: var(--text-1);
}

td {
  background: rgb(var(--container-bg-color));
  padding: 8px;
  text-align: center;
}

.th-header {
  text-align: center;
}

.td1 {
  width: 200px;
  text-align: left;
  padding-left: 16px;
}

.td2 {
  min-width: 200px;
  text-align: left;
}

.time {
  width: 120px;
  font-size: 13px;
}

.name {
  width: 100px;
  font-size: 13px;
}

.td-title {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.tree-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  color: var(--text-2);
}

.tree-icon:hover {
  background: var(--fill-3);
  color: rgb(var(--primary-color));
}

.tree-icon.tree-open {
  transform: rotate(90deg);
}

.node-name {
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 160px;
}

.task-tag {
  color: #67c23a;
  font-weight: 500;
}

.project-tag {
  color: rgb(var(--primary-color));
  font-weight: 500;
}

.status-default {
  color: var(--text-3);
}
.status-primary {
  color: rgb(var(--primary-color));
}
.status-danger {
  color: #f56c6c;
}
.status-success {
  color: #67c23a;
}

.leve-0 {
  background: var(--hover-bg-color);
  font-weight: 600;
}
.leve-1 {
  background: var(--hover-bg-color);
}
.leve-2 {
  background: rgb(var(--container-bg-color));
}

.other-node {
  margin-left: 24px;
}

.other-node-other-node-0 {
  margin-left: 24px;
}
.other-node-other-node-1 {
  margin-left: 48px;
}
.other-node-other-node-2 {
  margin-left: 72px;
}

.not-border .td-title::before {
  content: '';
  position: absolute;
  width: 1px;
  height: 40px;
  background-color: var(--hover-bg-color);
  border: none;
  left: -12px;
  top: -20px;
  z-index: 1;
}

.not-border .td-title::after {
  content: '';
  position: absolute;
  left: -11px;
  right: auto;
  background-color: var(--hover-bg-color);
  height: 1px;
  top: 19px;
  width: 16px;
  z-index: 1;
}
</style>
