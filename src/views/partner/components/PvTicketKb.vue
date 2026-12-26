<script setup lang="ts">
// 20261114-chenweihua：知识库面板（条目清单 + 引用次数；引用关系是维护优先级的依据，不另建口径）。
// 依赖：demo/service（kbUsage / KB_HOT_USAGE）。被依赖：tickets.vue。
import { type ComponentPublicInstance, type Ref, computed, h, inject, ref } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { KB_HOT_USAGE, type KnowledgeArticle, kbUsage, svdb, ticketCategoryLabel } from '../demo/service';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import PvSearchBar from './PvSearchBar.vue';
import { useFitPageSize } from './useFitPageSize';

/*
  20261226-chenweihua：本面板在「知识库」页签内（show:lazy 常驻），检索条通过 Teleport 挂到 PvPage 页头行；
  active=false（切到其他页签）时 disabled 生效，检索条回到隐藏的面板里，不会在页头残留。
*/
withDefaults(defineProps<{ active?: boolean }>(), { active: true });
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const category = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ category: null });
const categoryOptions = Object.entries(ticketCategoryLabel).map(([value, label]) => ({ label, value }));
const filterDefs = [{ key: 'category', label: '分类', options: categoryOptions }];

function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'category') category.value = value;
}
function onReset(): void {
  keyword.value = '';
  category.value = null;
  searchValues.value = { category: null };
}

// 20261114-chenweihua：按引用次数降序——高频问题对应的知识条目排最前，维护优先级一目了然
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return svdb.knowledge
    .filter(a => {
      if (category.value && a.category !== category.value) return false;
      if (!k) return true;
      return (
        a.code.toLowerCase().includes(k) || a.title.toLowerCase().includes(k) || a.summary.toLowerCase().includes(k)
      );
    })
    .sort((a, b) => kbUsage(b.id) - kbUsage(a.id));
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const totalUsage = computed(() => svdb.knowledge.reduce((s, a) => s + kbUsage(a.id), 0));
const hotCount = computed(() => svdb.knowledge.filter(a => kbUsage(a.id) >= KB_HOT_USAGE).length);

const columns: DataTableColumns<KnowledgeArticle> = [
  { title: '编号', key: 'code', width: 90 },
  { title: '标题', key: 'title', minWidth: 200 },
  { title: '分类', key: 'category', width: 90, render: a => ticketCategoryLabel[a.category] },
  { title: '摘要', key: 'summary', minWidth: 280, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updatedAt', width: 110 },
  {
    title: '被引用',
    key: 'usage',
    width: 95,
    render: a =>
      h(
        NTag,
        { size: 'small', type: kbUsage(a.id) >= KB_HOT_USAGE ? 'warning' : 'default', bordered: false },
        () => `${kbUsage(a.id)} 次`
      )
  }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明与汇总数据由整块文字收成标题后的问号悬停提示（与页头 desc 同款），不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">知识库</h3>
      <PvHelpTip>
        高频问题的标准解法沉淀；工单详情里的每次引用自动计入，引用越多越该优先复核更新。共
        {{ svdb.knowledge.length }} 条 · 累计被引用 {{ totalUsage }} 次 · 高频条目（≥{{ KB_HOT_USAGE }} 次）{{
          hotCount
        }}
        条。引用次数来自工单真实引用，不是人工计数。
      </PvHelpTip>
    </div>
    <Teleport :to="navEl || 'body'" :disabled="!active || !navEl">
      <PvSearchBar
        placeholder="搜索编号 / 标题 / 摘要"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </Teleport>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(r: KnowledgeArticle) => r.id"
      :pagination="pagination"
      size="small"
    />
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
</style>
