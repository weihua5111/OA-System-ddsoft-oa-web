<script setup lang="ts">
/**
 * InfoColumnTree - 信息平台栏目导航（左侧）
 * 两级结构：栏目（column） -> 分类（class）
 * 选中后向上 emit，父页面根据 columnId/classId 过滤文章列表
 */
import { computed } from 'vue';
import type { InfoColumn } from '@/service/api/info/types';

defineOptions({ name: 'InfoColumnTree' });

/** 组件入参 */
interface Props {
  /** 栏目树数据 */
  columns: InfoColumn[];
  /** 当前选中栏目ID（受控） */
  columnId?: string;
  /** 当前选中分类ID（受控） */
  classId?: string;
}

const props = defineProps<Props>();

/** 事件：栏目/分类选择变化 */
const emit = defineEmits<{
  (e: 'update:columnId', value: string): void;
  (e: 'update:classId', value: string): void;
}>();

/** 展开的栏目 key（展示用，把含分类的栏目默认展开） */
const expandedKeys = computed(() =>
  props.columns.map(c => (c.classList && c.classList.length ? String(c.id) : '')).filter(Boolean)
);

/** 选中栏目（点击「全部」清空栏目与分类） */
function selectColumn(id?: string) {
  emit('update:columnId', id || '');
  emit('update:classId', '');
}

/** 选中分类（切换栏目筛选） */
function selectClass(columnId: string, classId: string) {
  emit('update:classId', classId);
  emit('update:columnId', columnId);
}
</script>

<template>
  <div class="info-column-tree">
    <div class="tree-header">信息栏目</div>
    <div
      class="tree-item"
      :class="{ active: !columnId && !classId }"
      @click="selectColumn()"
    >
      <span class="tree-item-label">全部文章</span>
    </div>
    <div
      v-for="col in columns"
      :key="col.id"
      class="tree-group"
    >
      <div
        class="tree-item tree-column"
        :class="{ active: columnId === String(col.id) && !classId }"
        @click="selectColumn(String(col.id))"
      >
        <span class="tree-item-label">{{ col.name || '未命名栏目' }}</span>
      </div>
      <div
        v-for="cls in col.classList || []"
        :key="cls.id"
        class="tree-item tree-class"
        :class="{ active: classId === String(cls.id) }"
        @click="selectClass(String(col.id), String(cls.id))"
      >
        <span class="tree-class-dot" />
        <span class="tree-item-label">{{ cls.name || '未命名分类' }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.info-column-tree {
  padding: 8px;
}

.tree-header {
  font-size: 15px;
  font-weight: 600;
  padding: 8px 12px 14px;
  border-bottom: 1px solid var(--n-border-color, #eee);
  margin-bottom: 8px;
}

.tree-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
  color: #333;
}

.tree-item:hover {
  background: rgba(43, 93, 233, 0.06);
}

.tree-item.active {
  background: rgba(43, 93, 233, 0.12);
  color: #2b5de9;
  font-weight: 600;
}

.tree-class {
  padding-left: 28px;
  font-size: 13px;
}

.tree-class-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #c0c4cc;
  margin-right: 8px;
}

.tree-class.active .tree-class-dot {
  background: #2b5de9;
}
</style>