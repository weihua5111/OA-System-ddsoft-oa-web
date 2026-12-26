<script setup lang="ts">
/**
 * 范本与条款库（集团主数据）
 *
 * 依赖：仓储 listTemplates/listClauses
 * 被依赖：合同中心路由
 * 约束：范本集团统一维护，展示版本与使用次数；条款按风险等级标注；
 *       风险等级用单色浅底徽章，不用大面积铺色。
 */
import { computed, ref } from 'vue';
import { NButton, NInput, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import type { Clause, Template } from '../model/types';

defineOptions({ name: 'ContractHubTemplates' });

const templates = ref<Template[]>([]);
const clauses = ref<Clause[]>([]);
const keyword = ref('');
contractRepository.listTemplates().then(list => {
  templates.value = list;
});
contractRepository.listClauses().then(list => {
  clauses.value = list;
});

const templateStatus = {
  active: { label: '启用', type: 'success' as const },
  draft: { label: '草稿', type: 'warning' as const },
  archived: { label: '已归档', type: 'default' as const }
};
const clauseRisk = {
  high: { label: '高风险', type: 'error' as const },
  medium: { label: '中风险', type: 'warning' as const },
  low: { label: '低风险', type: 'info' as const }
};
const categoryOptions = computed(() => ['全部', ...new Set(templates.value.map(t => t.category))]);
const category = ref('全部');

const filteredTemplates = computed(() =>
  templates.value.filter(t => {
    const kw = keyword.value.trim().toLowerCase();
    const hitKw = !kw || t.name.toLowerCase().includes(kw);
    const hitCat = category.value === '全部' || t.category === category.value;
    return hitKw && hitCat;
  })
);
</script>

<template>
  <ContractPage title="范本与条款库" desc="集团统一维护范本与条款，子公司选用不私建；条款按风险等级标注">
    <template #actions>
      <NButton size="small" disabled title="后端接口接入后开放">新建范本</NButton>
    </template>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">合同范本</h3>
        <span class="ch-panel-extra">{{ templates.length }} 套 · 使用次数可核对</span>
      </div>
      <div class="filter-line">
        <NInput v-model:value="keyword" size="small" placeholder="搜索范本名称" clearable class="kw" />
        <div class="cat-tabs">
          <button
            v-for="c in categoryOptions"
            :key="c"
            type="button"
            :class="{ active: category === c }"
            @click="category = c"
          >
            {{ c }}
          </button>
        </div>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>范本名称</th>
            <th>分类</th>
            <th>版本</th>
            <th>使用次数</th>
            <th>维护部门</th>
            <th>更新日期</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in filteredTemplates" :key="t.id">
            <td>{{ t.name }}</td>
            <td>{{ t.category }}</td>
            <td class="ch-num">{{ t.version }}</td>
            <td class="ch-num">{{ t.usageCount }}</td>
            <td>{{ t.owner }}</td>
            <td class="ch-num">{{ t.updatedAt }}</td>
            <td>
              <NTag :type="templateStatus[t.status].type" size="small" :bordered="false">
                {{ templateStatus[t.status].label }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">条款库</h3>
        <span class="ch-panel-extra">{{ clauses.length }} 条 · 风险等级由法务标注</span>
      </div>
      <div class="clause-list">
        <div v-for="c in clauses" :key="c.id" class="clause-item">
          <div class="clause-head">
            <strong>{{ c.title }}</strong>
            <span class="clause-cat">{{ c.category }}</span>
            <NTag :type="clauseRisk[c.riskLevel].type" size="small" :bordered="false">
              {{ clauseRisk[c.riskLevel].label }}
            </NTag>
          </div>
          <p>{{ c.text }}</p>
        </div>
      </div>
    </div>
  </ContractPage>
</template>

<style scoped>
.filter-line {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.kw {
  width: 220px;
}
.cat-tabs {
  display: flex;
  gap: 4px;
}
.cat-tabs button {
  padding: 4px 10px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  background: transparent;
  color: var(--ch-muted);
  font-size: 12px;
  cursor: pointer;
}
.cat-tabs button.active {
  border-color: var(--ch-primary);
  background: var(--ch-primary-soft);
  color: var(--ch-primary);
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.clause-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.clause-item {
  padding: 12px 14px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.clause-head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ch-text);
}
.clause-cat {
  color: var(--ch-muted);
  font-size: 11px;
}
.clause-item p {
  margin: 8px 0 0;
  color: var(--ch-text-2);
  font-size: 12px;
  line-height: 1.6;
}
@media (max-width: 1100px) {
  .clause-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
