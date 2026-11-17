<script setup lang="ts">
// 20261115-mavis：首页公告表格区（原招标/比价/出售/招标中标/询比价/出售中标六个 tab，列＝公告标题/发布时间/报名截至时间）。
// 20261117-chenweihua：改由「招采首页栏目配置」的「招标询比价公告」驱动，展示所选信息栏目最新文章；
// 信息文章无「公告类型/报名截止」字段，原六 tab + 三列表格改为「标题 + 发布日期」列表。
// 依赖：procurementHomeStore（配置 + 文章）。
// 被依赖：site/home.vue。
// 约束：只暴露公开字段；配色走 --pv-*。
import { computed, onMounted } from 'vue';
import { articlesFor, loadProcurementHomeData, procurementConfig } from './procurementHomeStore';

defineOptions({ name: 'PqNoticeTable' });

interface RowItem {
  id: string;
  title: string;
  date: string;
}

const rows = computed<RowItem[]>(() =>
  articlesFor(procurementConfig.value.tenderColumns)
    .slice(0, 10)
    .map(a => ({
      id: a.id,
      title: a.articleTitle || '',
      date: (a.createTime || '').slice(0, 10)
    }))
);

onMounted(loadProcurementHomeData);
</script>

<template>
  <section class="table-panel">
    <div class="panel-head">
      <h2>招标询比价公告</h2>
    </div>
    <div v-if="rows.length" class="panel-list">
      <RouterLink v-for="n in rows" :key="n.id" :to="`/info/news/detail/${n.id}`" class="panel-row">
        <span class="panel-title">{{ n.title }}</span>
        <span class="panel-date">{{ n.date }}</span>
      </RouterLink>
    </div>
    <NEmpty v-else description="该区块暂无已发布内容" class="empty" />
  </section>
</template>

<style scoped>
.table-panel {
  padding: 14px 16px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-list {
  display: flex;
  flex-direction: column;
}
.panel-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-decoration: none;
  transition: background-color 0.15s;
}
.panel-row:last-child {
  border-bottom: 0;
}
.panel-row:hover {
  background: var(--pv-fill);
}
.panel-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.panel-row:hover .panel-title {
  color: var(--pv-primary);
}
.panel-date {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 32px 0;
}
</style>
