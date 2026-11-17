<script setup lang="ts">
// 20261115-mavis：首页公告表格区（原招标/比价/出售/招标中标/询比价/出售中标六个 tab，列＝公告标题/发布时间/报名截至时间）。
// 20261117-chenweihua：改由「招采首页栏目配置」的「招标询比价公告」驱动：不设固定标题，
// 所选的每个栏目各成一个 tab，tab 下方展示该栏目的最新文章（标题 + 发布日期；信息文章无公告类型/报名截止字段）。
// 依赖：procurementHomeStore（配置 + 文章）。
// 被依赖：site/home.vue。
// 约束：只暴露公开字段；配色走 --pv-*。
import { computed, onMounted, ref } from 'vue';
import { articlesFor, loadProcurementHomeData, procurementConfig } from './procurementHomeStore';

defineOptions({ name: 'PqNoticeTable' });

interface RowItem {
  id: string;
  title: string;
  date: string;
}

// 20261117-chenweihua：tab 列表 = 配置的招标询比价栏目。
// 按栏目名去重：NTabs 以 name 为唯一标识，配置里若选了两个同名栏目不能生成重复 tab。
const tabs = computed(() => {
  const seen = new Set<string>();
  return procurementConfig.value.tenderColumns.filter(col => {
    if (seen.has(col.columnName)) return false;
    seen.add(col.columnName);
    return true;
  });
});

// 当前激活 tab（受控 :value，仓库禁 v-model:xxx）。
// 配置是异步加载的：当前值不在栏目列表里时兜底取第一个 tab，避免加载完成后无激活项。
const activeTab = ref('');
const currentTab = computed(() => {
  const names = tabs.value.map(col => col.columnName);
  return names.includes(activeTab.value) ? activeTab.value : (names[0] ?? '');
});

function onTabUpdate(value: string): void {
  activeTab.value = value;
}

// 列表数据按栏目预分组（每栏目取最新 10 篇）：切 tab 直接查表，不重复检索排序
const rowsByColumn = computed<Record<string, RowItem[]>>(() => {
  const map: Record<string, RowItem[]> = {};
  tabs.value.forEach(col => {
    map[col.columnName] = articlesFor([col])
      .slice(0, 10)
      .map(a => ({
        id: a.id,
        title: a.articleTitle || '',
        date: (a.createTime || '').slice(0, 10)
      }));
  });
  return map;
});

onMounted(loadProcurementHomeData);
</script>

<template>
  <section class="table-panel">
    <!-- 20261117-chenweihua：标题即 tab —— 所选栏目各一个 tab，下方是该 tab 栏目的文章；未配置任何栏目时整块空态 -->
    <NTabs v-if="tabs.length" :value="currentTab" type="line" size="small" animated @update:value="onTabUpdate">
      <NTabPane v-for="col in tabs" :key="col.columnId" :name="col.columnName" :tab="col.columnName">
        <div v-if="rowsByColumn[col.columnName]?.length" class="panel-list">
          <RouterLink
            v-for="n in rowsByColumn[col.columnName] ?? []"
            :key="n.id"
            :to="`/info/news/detail/${n.id}`"
            class="panel-row"
          >
            <span class="panel-title">{{ n.title }}</span>
            <span class="panel-date">{{ n.date }}</span>
          </RouterLink>
        </div>
        <NEmpty v-else description="该栏目暂无已发布内容" class="empty" />
      </NTabPane>
    </NTabs>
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
