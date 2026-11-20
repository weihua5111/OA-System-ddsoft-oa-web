<!--
  20261006-chenweihua
  TablePanelViewer — 数据表格（搜索 + 分页 + 状态标签）
-->
<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 接入 PanelHeader 标题契约（title/showBuiltinTitle/builtinMore + more 事件分发）
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';

interface TableConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: TableConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 480 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

interface Row {
  id: number;
  name: string;
  dept: string;
  pos: string;
  status: string;
  type: 'ok' | 'wa' | 'in' | 'dg';
  score: number;
}

const rows = ref<Row[]>([
  { id: 1001, name: '张明', dept: '技术研发部', pos: '高级工程师', status: '在职', type: 'ok', score: 95 },
  { id: 1002, name: '李华', dept: '市场营销部', pos: '市场经理', status: '在职', type: 'ok', score: 88 },
  { id: 1003, name: '王芳', dept: '人力资源部', pos: '招聘专员', status: '在职', type: 'ok', score: 82 },
  { id: 1004, name: '刘强', dept: '财务部', pos: '财务主管', status: '在职', type: 'ok', score: 91 },
  { id: 1005, name: '陈静', dept: '技术研发部', pos: '产品经理', status: '出差', type: 'wa', score: 86 },
  { id: 1006, name: '赵伟', dept: '技术研发部', pos: '测试工程师', status: '在职', type: 'ok', score: 78 },
  { id: 1007, name: '周敏', dept: '市场营销部', pos: '文案策划', status: '休假', type: 'in', score: 84 },
  { id: 1008, name: '吴涛', dept: '技术研发部', pos: '架构师', status: '在职', type: 'ok', score: 96 },
  { id: 1009, name: '孙丽', dept: '人力资源部', pos: '培训专员', status: '在职', type: 'ok', score: 79 },
  { id: 1010, name: '郑刚', dept: '产品部', pos: 'UI设计师', status: '在职', type: 'ok', score: 85 },
  { id: 1011, name: '钱伟', dept: '财务部', pos: '会计', status: '离职', type: 'dg', score: 0 }
]);

const title = computed(() => props.config?.title || '数据表格');

const q = ref('');
const page = ref(1);
const size = ref(5);

const filtered = computed(() => {
  const v = q.value.trim();
  return v ? rows.value.filter(r => r.name.includes(v) || r.dept.includes(v) || r.pos.includes(v)) : rows.value;
});
const total = computed(() => filtered.value.length);
const list = computed(() => filtered.value.slice((page.value - 1) * size.value, page.value * size.value));

const sc = (t: string) =>
  (
    ({
      ok: { bg: '#ecfdf5', c: '#059669' },
      wa: { bg: '#fff7ed', c: '#c2410c' },
      in: { bg: '#eff6ff', c: '#2563eb' },
      dg: { bg: '#fef2f2', c: '#dc2626' }
    }) as Record<string, { bg: string; c: string }>
  )[t];

function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader
        :title="title"
        :show-title="props.config?.showBuiltinTitle"
        :more="props.config?.builtinMore"
        @more="handleMore"
      />
      <input v-model="q" class="in" placeholder="搜索姓名/部门/职位" />
    </div>
    <div class="b">
      <div class="tbl">
        <div class="thd">
          <span>姓名</span>
          <span>部门</span>
          <span>职位</span>
          <span>状态</span>
          <span>评分</span>
        </div>
        <div v-for="r in list" :key="r.id" class="tr">
          <span>{{ r.name }}</span>
          <span>{{ r.dept }}</span>
          <span>{{ r.pos }}</span>
          <span class="tag" :style="{ background: sc(r.type).bg, color: sc(r.type).c }">{{ r.status }}</span>
          <span class="sc">{{ r.score }}</span>
        </div>
      </div>
      <div class="pg">
        <button class="nav" :disabled="page === 1" @click="page--">‹</button>
        <span class="pi">{{ page }} / {{ Math.ceil(total / size) || 1 }}</span>
        <button class="nav" :disabled="page * size >= total" @click="page++">›</button>
        <span class="tt">共 {{ total }} 条</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
  gap: 12px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.in {
  padding: 6px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
  width: 180px;
}
.in:focus {
  border-color: #409eff;
}
.b {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
}
.tbl {
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}
.thd {
  display: grid;
  grid-template-columns: 1fr 1.2fr 1fr 80px 60px;
  padding: 10px 12px;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
}
.tr {
  display: grid;
  grid-template-columns: 1fr 1.2fr 1fr 80px 60px;
  padding: 10px 12px;
  font-size: 13px;
  color: #374151;
  border-top: 1px solid #f3f4f6;
  align-items: center;
}
.tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}
.sc {
  font-weight: 700;
  color: #111827;
}
.pg {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
  font-size: 12px;
  color: #6b7280;
}
.nav {
  width: 26px;
  height: 26px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  cursor: pointer;
}
.nav:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
