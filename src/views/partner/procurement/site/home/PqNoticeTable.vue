<script setup lang="ts">
// 20261115-mavis：首页公告表格区（招标/比价/出售/招标中标/询比价/出售中标六个 tab，列＝公告标题/发布时间/报名截至时间）。
// 依赖：demo/procurement-portal（publicNotices 多类型筛选）、demo/procurement（NoticeType）。
// 被依赖：site/home.vue。
// 约束：只暴露公开字段；报名截止取投影层 registerDeadline（标段或公告自带口径）；配色走 --pv-*。
import { computed, ref } from 'vue';
import { publicNotices } from '../../../demo/procurement-portal';
import type { NoticeType } from '../../../demo/procurement';

defineOptions({ name: 'PqNoticeTable' });

// 20261115-chenweihua：标题行删除后 more 入口失去唯一消费方，一并移除避免死数据
interface NoticeTab {
  key: string;
  label: string;
  types: NoticeType[];
}

const TABS: NoticeTab[] = [
  { key: 'tender', label: '招标公告', types: ['tender'] },
  { key: 'comparison', label: '比价公告', types: ['comparison'] },
  { key: 'sale', label: '出售公告', types: ['sale'] },
  { key: 'award', label: '招标中标公告', types: ['candidate', 'result'] },
  { key: 'inquiry', label: '询比价公告', types: ['inquiry'] },
  { key: 'saleResult', label: '出售中标公告', types: ['sale_result'] }
];

const tab = ref('tender');

const activeTab = computed(() => TABS.find(t => t.key === tab.value) ?? TABS[0]);
const rows = computed(() => publicNotices({ types: activeTab.value.types, limit: 10 }));

function onTabUpdate(value: string): void {
  tab.value = value;
}
</script>

<template>
  <section class="table-panel">
    <!-- 20261115-chenweihua：按需求删除「采购公告明细」标题行（含查看全部入口），分类 tab 即首行 -->
    <NTabs :value="tab" type="line" size="small" animated @update:value="onTabUpdate">
      <NTabPane v-for="t in TABS" :key="t.key" :name="t.key">
        <template #tab>{{ t.label }}</template>
      </NTabPane>
    </NTabs>

    <table v-if="rows.length" class="ntable">
      <thead>
        <tr>
          <th class="col-title">公告标题</th>
          <th class="col-date">发布时间</th>
          <th class="col-date">报名截至时间</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="n in rows" :key="n.id">
          <td class="col-title">
            <span class="type-tag">{{ n.typeName }}</span>
            <RouterLink :to="`/procurement/notices/${n.id}`" class="title-link">{{ n.title }}</RouterLink>
          </td>
          <td class="col-date">{{ n.publishAt.slice(0, 10) }}</td>
          <td class="col-date">{{ n.registerDeadline ? n.registerDeadline.slice(0, 10) : '—' }}</td>
        </tr>
      </tbody>
    </table>
    <NEmpty v-else description="该分类暂无已发布公告" class="empty" />
  </section>
</template>

<style scoped>
.table-panel {
  padding: 14px 16px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.ntable {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.ntable th {
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  text-align: left;
  background: var(--pv-fill);
  border-bottom: 1px solid var(--pv-border);
}
.ntable td {
  padding: 9px 10px;
  font-size: 13px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ntable tbody tr {
  transition: background-color 0.15s;
}
.ntable tbody tr:hover {
  background: var(--pv-fill);
}
.ntable tbody tr:last-child td {
  border-bottom: 0;
}
.col-title {
  width: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.col-date {
  width: 130px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.type-tag {
  display: inline-block;
  margin-right: 8px;
  padding: 1px 7px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 11px;
  font-weight: 600;
  vertical-align: 1px;
}
.title-link {
  color: var(--pv-text);
  text-decoration: none;
}
.title-link:hover {
  color: var(--pv-primary);
}
.empty {
  padding: 32px 0;
}
@media (max-width: 767px) {
  .col-date {
    width: 92px;
    font-size: 12px;
  }
  .type-tag {
    display: none;
  }
}
</style>
