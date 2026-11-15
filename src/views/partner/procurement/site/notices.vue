<script setup lang="ts">
// 20261115-mavis：对外采购公告列表（多维筛选 + 分页）。
// 依赖：demo/procurement-portal.ts（publicNotices）、demo/procurement.ts（PROJECT_CATEGORIES 与品类字典）、
//      components/PqSiteShell.vue。
// 被依赖：路由 /procurement/notices。
// 约束：只展示公开字段；筛选状态写进 URL query，便于分享与回退；顶部搜索由外壳顶栏跳转带 keyword。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { publicNotices } from '../../demo/procurement-portal';
import type { NoticeType, ProjectCategory } from '../../demo/procurement';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteNotices' });

const route = useRoute();
const router = useRouter();

const CATEGORY_OPTIONS: { label: string; value: ProjectCategory }[] = [
  { label: '经营货物', value: 'goods_operating' },
  { label: '经营服务', value: 'service_operating' },
  { label: '工程货物', value: 'goods_engineering' },
  { label: '工程服务', value: 'service_engineering' },
  { label: '工程施工', value: 'construction_engineering' }
];

const TYPE_OPTIONS: { label: string; value: NoticeType }[] = [
  { label: '招标公告', value: 'tender' },
  { label: '比价公告', value: 'comparison' },
  { label: '竞价出售公告', value: 'sale' },
  { label: '询比价公告', value: 'inquiry' },
  { label: '资格预审公告', value: 'prequalification' },
  { label: '变更公告', value: 'change' },
  { label: '澄清公告', value: 'clarification' },
  { label: '中标候选人公示', value: 'candidate' },
  { label: '中标结果公告', value: 'result' },
  { label: '出售中标公告', value: 'sale_result' },
  { label: '废标公告', value: 'discard' }
];

/** 导航分类入口带 ?type= 直达：只认字典内的合法值，非法值按「全部」处理 */
function parseTypeQuery(val: unknown): NoticeType | '' {
  const found = TYPE_OPTIONS.find(o => o.value === val);
  return found ? found.value : '';
}

const keyword = ref(String(route.query.keyword ?? ''));
const category = ref<ProjectCategory | ''>('');
const type = ref<NoticeType | ''>(parseTypeQuery(route.query.type));
const page = ref(1);
const pageSize = 10;

watch(
  () => route.query.keyword,
  val => {
    keyword.value = String(val ?? '');
  }
);

watch(
  () => route.query.type,
  val => {
    type.value = parseTypeQuery(val);
    page.value = 1;
  }
);

const filtered = computed(() => publicNotices({ keyword: keyword.value, category: category.value, type: type.value }));

const paged = computed(() => {
  const start = (page.value - 1) * pageSize;
  return filtered.value.slice(start, start + pageSize);
});

/** 筛选状态写进 URL：便于分享回退，也让顶栏分类导航的高亮与当前筛选保持一致 */
function syncQuery(): void {
  const query: Record<string, string> = {};
  const q = keyword.value.trim();
  if (q) query.keyword = q;
  if (category.value) query.category = category.value;
  if (type.value) query.type = type.value;
  router.replace({ path: '/procurement/notices', query });
}

function onKeywordUpdate(v: unknown): void {
  keyword.value = v as string;
}

function onCategoryUpdate(v: unknown): void {
  category.value = (v ?? '') as ProjectCategory | '';
  page.value = 1;
  syncQuery();
}

function onTypeUpdate(v: unknown): void {
  type.value = (v ?? '') as NoticeType | '';
  page.value = 1;
  syncQuery();
}

function onSearch(): void {
  page.value = 1;
  syncQuery();
}

function onReset(): void {
  keyword.value = '';
  category.value = '';
  type.value = '';
  page.value = 1;
  syncQuery();
}

function onPageChange(v: number): void {
  page.value = v;
}
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>采购公告</h1>
        <p>招标、比价、竞价出售、询比价与变更澄清、结果公示公告</p>
      </header>

      <section class="filters">
        <NInput
          :value="keyword"
          placeholder="搜索公告标题、项目名称"
          clearable
          @update:value="onKeywordUpdate"
          @keyup.enter="onSearch"
        />
        <NSelect
          :value="category"
          :options="CATEGORY_OPTIONS"
          placeholder="采购品类"
          clearable
          @update:value="onCategoryUpdate"
        />
        <NSelect :value="type" :options="TYPE_OPTIONS" placeholder="公告类型" clearable @update:value="onTypeUpdate" />
        <div class="filter-actions">
          <NButton type="primary" @click="onSearch">查询</NButton>
          <NButton @click="onReset">重置</NButton>
        </div>
      </section>

      <section class="list-wrap">
        <div v-if="paged.length" class="list">
          <RouterLink v-for="n in paged" :key="n.id" :to="`/procurement/notices/${n.id}`" class="item">
            <div class="item-head">
              <span class="item-type">{{ n.typeName }}</span>
              <span class="item-title">{{ n.title }}</span>
            </div>
            <div class="item-sub">{{ n.projectName }} · {{ n.lotTitle }}</div>
            <div class="item-foot">
              <span>{{ n.projectCode }}</span>
              <span>{{ n.categoryName }}</span>
              <span>发布于 {{ n.publishAt.slice(0, 10) }}</span>
              <span v-if="n.registerDeadline">报名截至 {{ n.registerDeadline.slice(0, 10) }}</span>
              <span v-if="n.publicityUntil">公示至 {{ n.publicityUntil.slice(0, 10) }}</span>
            </div>
          </RouterLink>
        </div>
        <NEmpty v-else description="没有符合条件的公告，换个筛选条件试试" class="empty" />

        <div v-if="filtered.length > pageSize" class="pager">
          <NPagination
            :page="page"
            :page-count="Math.ceil(filtered.length / pageSize)"
            :page-slot="5"
            @update:page="onPageChange"
          />
        </div>
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.filters .n-input {
  flex: 1 1 240px;
  max-width: 320px;
}
.filters .n-select {
  flex: 0 1 200px;
}
.filter-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.list-wrap {
  padding: 4px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.list {
  display: flex;
  flex-direction: column;
}
.item {
  display: block;
  padding: 14px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-decoration: none;
  transition: background-color 0.15s;
}
.item:hover {
  background: var(--pv-fill);
}
.item:last-child {
  border-bottom: 0;
}
.item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.item-type {
  flex: 0 0 auto;
  padding: 1px 7px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 11px;
  font-weight: 600;
}
.item-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-faint);
}
.empty {
  padding: 32px 0;
}
.pager {
  display: flex;
  justify-content: flex-end;
  padding: 12px 4px;
}
@media (max-width: 767px) {
  .filters .n-input,
  .filters .n-select {
    flex: 1 1 100%;
    max-width: none;
  }
  .filter-actions {
    margin-left: 0;
  }
}
</style>
