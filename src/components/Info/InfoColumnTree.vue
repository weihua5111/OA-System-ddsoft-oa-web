<script setup lang="ts">
/**
 * InfoColumnTree - 信息平台栏目导航（左侧）
 * 两级结构：栏目（column） -> 分类（class）
 * 选中后向上 emit，父页面根据 columnId/classId 过滤文章列表
 * 对齐旧系统 DiszLeftMenu.vue：每个栏目/分类带未读/总数角标
 */
import { onMounted, ref, watch } from 'vue';
import type { InfoClassCount, InfoColumn, InfoColumnCount } from '@/service/api/info/types';
import { fetchInfoClassCounts, fetchInfoColumnCounts } from '@/service/api/info/interaction';

const props = defineProps<Props>();

/** 事件：栏目/分类选择变化 */
const emit = defineEmits<{
  (e: 'update:columnId', value: string): void;
  (e: 'update:classId', value: string): void;
}>();

defineOptions({ name: 'InfoColumnTree' });

/** 组件入参 */
interface Props {
  /** 栏目树数据 */
  columns: InfoColumn[];
  /** 当前选中栏目ID（受控） */
  columnId?: string;
  /** 当前选中分类ID（受控） */
  classId?: string;
  /** 是否视频模式（视频 tab 下角标按视频文章过滤） */
  videoFlag?: boolean;
}

/** 栏目角标数据 Map<columnId, {total, unRead}> */
const columnCountsMap = ref<Map<string, InfoColumnCount>>(new Map());
/** 分类角标数据 Map<classId, {total, unRead}> */
const classCountsMap = ref<Map<string, InfoClassCount>>(new Map());

/** 拉取栏目角标（延迟加载，对齐旧系统 500ms 延迟避免阻塞首屏） */
async function loadColumnCounts() {
  if (!props.columns.length) return;
  const ids = props.columns.map(c => String(c.id));
  try {
    const { data } = await fetchInfoColumnCounts(ids.join(','), props.videoFlag);
    columnCountsMap.value = new Map((data || []).map(item => [String(item.columnId), item]));
  } catch {
    // 角标加载失败不影响正常导航
  }
}

/** 拉取分类角标 */
async function loadClassCounts() {
  const classIds: string[] = [];
  props.columns.forEach(col => {
    (col.classList || []).forEach(cls => classIds.push(String(cls.id)));
  });
  if (!classIds.length) return;
  try {
    const { data } = await fetchInfoClassCounts(classIds.join(','), props.videoFlag);
    classCountsMap.value = new Map((data || []).map(item => [String(item.classId), item]));
  } catch {
    // 角标加载失败不影响正常导航
  }
}

/** 加载所有角标 */
function loadCounts() {
  loadColumnCounts();
  loadClassCounts();
}

/** 获取栏目角标文字 */
function getColumnBadge(colId: string): string {
  const c = columnCountsMap.value.get(colId);
  if (!c || !c.total) return '';
  return c.unRead ? `${c.unRead}/${c.total}` : `${c.total}`;
}

/** 获取分类角标文字 */
function getClassBadge(classId: string): string {
  const c = classCountsMap.value.get(classId);
  if (!c || !c.total) return '';
  return c.unRead ? `${c.unRead}/${c.total}` : `${c.total}`;
}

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

/** 首屏延迟加载角标（避免抢夺文章列表请求） */
onMounted(() => {
  setTimeout(loadCounts, 500);
});

/** 栏目数据变化时重新加载角标 */
watch(
  () => props.columns,
  () => {
    loadCounts();
  }
);
</script>

<template>
  <div class="info-column-tree">
    <div class="tree-header">信息栏目</div>
    <div
      class="tree-item"
      :class="{ active: !columnId && !classId }"
      role="button"
      tabindex="0"
      @click="selectColumn()"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <span class="tree-item-label">全部文章</span>
    </div>
    <div v-for="col in columns" :key="col.id" class="tree-group">
      <div
        class="tree-item tree-column"
        :class="{ active: columnId === String(col.id) && !classId }"
        role="button"
        tabindex="0"
        @click="selectColumn(String(col.id))"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <span class="tree-item-label">{{ col.name || '未命名栏目' }}</span>
        <span v-if="getColumnBadge(String(col.id))" class="tree-badge">{{ getColumnBadge(String(col.id)) }}</span>
      </div>
      <div
        v-for="cls in col.classList || []"
        :key="cls.id"
        class="tree-item tree-class"
        :class="{ active: classId === String(cls.id) }"
        role="button"
        tabindex="0"
        @click="selectClass(String(col.id), String(cls.id))"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <span class="tree-class-dot" />
        <span class="tree-item-label">{{ cls.name || '未命名分类' }}</span>
        <span v-if="getClassBadge(String(cls.id))" class="tree-badge">{{ getClassBadge(String(cls.id)) }}</span>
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

.tree-item-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 角标 */
.tree-badge {
  flex-shrink: 0;
  font-size: 11px;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 10px;
  background: #f0f0f0;
  color: #999;
  margin-left: 4px;
}

.tree-item.active .tree-badge {
  background: rgba(43, 93, 233, 0.15);
  color: #2b5de9;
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
  flex-shrink: 0;
}

.tree-class.active .tree-class-dot {
  background: #2b5de9;
}
</style>
