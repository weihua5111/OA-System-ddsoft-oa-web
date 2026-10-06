<!--
  20261006-chenweihua
  DataSelectorPanelViewer — 树形数据选择器（搜索过滤 + 多选）
-->
<script setup lang="ts">
import { ref, watch } from 'vue';

const { config, width, height } = defineProps<{
  config?: Record<string, unknown>;
  width?: number;
  height?: number;
}>();

interface Node {
  id: string;
  label: string;
  count?: number;
  children?: Node[];
}

const q = ref('');
const expanded = ref<string[]>(['1', '2', '3', '4']);
const selected = ref<{ id: string; label: string }[]>([]);

const tree = ref<Node[]>([
  {
    id: '1',
    label: '部门数据',
    children: [
      { id: '1-1', label: '技术研发部', count: 156 },
      { id: '1-2', label: '市场营销部', count: 89 },
      { id: '1-3', label: '人力资源部', count: 45 },
      { id: '1-4', label: '财务部', count: 67 }
    ]
  },
  {
    id: '2',
    label: '项目数据',
    children: [
      { id: '2-1', label: '项目A', count: 234 },
      { id: '2-2', label: '项目B', count: 178 },
      { id: '2-3', label: '项目C', count: 123 }
    ]
  },
  {
    id: '3',
    label: '员工数据',
    children: [
      { id: '3-1', label: '在职员工', count: 458 },
      { id: '3-2', label: '离职员工', count: 67 },
      { id: '3-3', label: '实习生', count: 32 }
    ]
  },
  {
    id: '4',
    label: '财务数据',
    children: [
      { id: '4-1', label: '收入报表' },
      { id: '4-2', label: '支出报表' },
      { id: '4-3', label: '利润分析' }
    ]
  }
]);

const match = (n: Node, v: string): boolean => {
  if (n.label.includes(v)) return true;
  if (n.children) return n.children.some(c => match(c, v));
  return false;
};

const filtered = computed(() => {
  const v = q.value.trim();
  if (!v) return tree.value;
  return tree.value.filter(n => match(n, v)).map(n => ({ ...n }));
});

const toggle = (n: Node) => {
  const idx = selected.value.findIndex(s => s.id === n.id);
  if (idx >= 0) selected.value.splice(idx, 1);
  else selected.value.push({ id: n.id, label: n.label });
};
const isSel = (id: string) => selected.value.some(s => s.id === id);
const clearSel = () => {
  selected.value = [];
};
</script>

<template>
  <div class="c" :style="{ width: width ? `${width}px` : '100%', height: height ? `${height}px` : '100%' }">
    <div class="h">
      <span class="t">{{ (config?.title as string) || '数据选择器' }}</span>
    </div>
    <div class="b">
      <input v-model="q" class="in" placeholder="搜索节点..." />
      <div class="tree">
        <div v-for="n in filtered" :key="n.id" class="node">
          <div class="folder">📁 {{ n.label }}</div>
          <div v-for="c in n.children" :key="c.id" class="leaf" :class="{ sel: isSel(c.id) }" @click="toggle(c)">
            <span class="ck">{{ isSel(c.id) ? '☑' : '☐' }}</span>
            <span>{{ c.label }}</span>
            <span v-if="c.count" class="ct">{{ c.count }}</span>
          </div>
        </div>
      </div>
      <div v-if="selected.length" class="selbar">
        <span class="sl">已选 {{ selected.length }} 项</span>
        <button class="cl" @click="clearSel">清空</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.t {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.b {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
}
.in {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  margin-bottom: 10px;
  outline: none;
  box-sizing: border-box;
}
.in:focus {
  border-color: #409eff;
}
.tree {
  font-size: 13px;
  color: #374151;
}
.folder {
  font-weight: 600;
  padding: 6px 0;
  color: #111827;
}
.leaf {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px 5px 16px;
  cursor: pointer;
  border-radius: 6px;
}
.leaf:hover {
  background: #f3f4f6;
}
.leaf.sel {
  background: #eff6ff;
  color: #2563eb;
}
.ck {
  font-size: 14px;
}
.ct {
  margin-left: auto;
  font-size: 11px;
  color: #9ca3af;
  background: #f3f4f6;
  padding: 1px 6px;
  border-radius: 8px;
}
.selbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #e5e7eb;
}
.sl {
  font-size: 12px;
  color: #6b7280;
}
.cl {
  font-size: 12px;
  color: #dc2626;
  background: none;
  border: none;
  cursor: pointer;
}
</style>
