<!--
  2026-10-08 chenweihua
  ArticleListConfigBlock — 文章列表组件设置块
  对齐 design/editor ArticleListConfig.vue 布局（config-row 行式 + label 70px 右对齐），
  控件全部替换为 naive-ui（NSelect/NInputNumber/NColorPicker/NSwitch/NButton）。
  保留 script 逻辑、emit commit 契约与 filters 空态自动补行行为。

  20261214-chenweihua 栏目改为真源并接通取数：
  「选择栏目」不再用写死的 COLUMN_LIST（那份假 ID 与 info_article 对不上，选了也查不出文章），
  改成与 /svc/basic?menu=workbench 的信息栏目多选同源的应用分类树；选完即按栏目拉文章
  写回 config.articles，ArticleListViewer 只读 config、不 import 业务接口（同 NoticePanel2 范式，
  设计器离线导出与快照回放仍可渲染）。「选择类型」仍是 mock，后端没有对应查询入参。
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NColorPicker, NInputNumber, NSelect, NSwitch, NTreeSelect, type SelectOption } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw, toRawRows } from '../../../utils/biz/safeClone';
import { useInfoColumnTree } from './workbenchOptions';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 类型选项（design mock 遗留，后端无对应入参，只随 filters 存进文档、不参与取数） */
const TYPE_LIST = [
  { id: '1', name: '图文' },
  { id: '2', name: '视频' },
  { id: '3', name: '公告' },
  { id: '4', name: '通知' },
  { id: '5', name: '活动' }
] as const;

const DIVIDER_STYLES: SelectOption[] = [
  { value: 'solid', label: '实线' },
  { value: 'dashed', label: '虚线' },
  { value: 'dotted', label: '点线' }
];

type FilterRow = { id: string; columnId?: string; typeId?: string };

type ArticleListLike = {
  filters?: FilterRow[];
  showDivider?: boolean;
  dividerStyle?: string;
  dividerColor?: string;
  dividerWidth?: number;
  pageSize?: number;
  /** 面板按栏目取回后写回的文章快照，viewer 直接渲染 */
  articles?: { id: string }[];
};

const cfg = () => props.config as unknown as ArticleListLike;

/**
 * 2026-10-10 chenweihua
 * 统一读入：config 可能为 undefined（业务容器切类型时子桶为空），
 * 必须做防御，否则渲染期 `filters.length` 会抛 undefined。
 */
function readFilters(raw: unknown): FilterRow[] {
  return Array.isArray(raw) ? (deepToRaw(raw) as FilterRow[]) : [];
}

const filters = ref<FilterRow[]>(readFilters(cfg()?.filters));
const showDivider = ref(cfg()?.showDivider ?? true);
const dividerStyle = ref(cfg()?.dividerStyle ?? 'dashed');
const dividerColor = ref(cfg()?.dividerColor ?? '#f0f0f0');
const dividerWidth = ref(cfg()?.dividerWidth ?? 1);
const pageSize = ref(cfg()?.pageSize ?? 10);

/**
 * 2026-10-10 chenweihua：写回 store 前的安全克隆。
 *
 *  绝不可直接 `structuredClone(filters.value)`：
 *   `ref([]).value` 是 reactive 代理（Proxy），而 structuredClone 只认
 *   「结构化克隆算法」支持的原生对象，遇到 Proxy 一律抛
 *   `DataCloneError: [object Object] could not be cloned`
 *   （已用最小脚本复现：clone 纯字面量数组 OK、clone 同一数组的 .value 必失败）。
 *   报错阶段是 mounted hook —— 罪魁就是下面 onMounted 里的空态自动补行。
 *
 * 实现走共享工具 `utils/biz/safeClone`（同一个坑在 6 个兄弟块里也存在，见该文件头注释）。
 * FilterRow 是一维扁平行，故用轻量的 toRawRows。
 * 注意：本函数必须定义在 `filters` 之后（引用它需要已完成初始化）。
 */
function toRawRefs(): FilterRow[] {
  return toRawRows(filters.value);
}

/* ── 栏目真源（与 /svc/basic?menu=workbench 的信息栏目多选同一接口、同一组树函数） ── */

/** 资讯栏目树：GET /sys/appClassify/list 全量分类里「业务类型=信息」的节点及其子孙 */
const { tree: columnTree, loading: columnLoading, load: loadColumns } = useInfoColumnTree();
// NTreeSelect 默认 keyField='key'，与 ClassifyTreeOption.key 对齐，无需再声明 value-field。

/**
 * 树中非根节点的 key 集合，用来决定按哪个字段过滤文章。
 * 后端发布文章时把一级栏目写进 info_article.column_id、子栏目写进 class_id，
 * 两个字段存的都只是 sys_app_classify 的节点 id（遗留 info_column 表早已不是栏目数据源，
 * 见 InfoArticleMapper.xml 中「不再 JOIN info_column」的说明），故树的层级直接对应查询字段。
 */
const childKeys = computed(() => {
  const set = new Set<string>();
  const walk = (list: typeof columnTree.value) => {
    list.forEach(node => {
      const kids = node.children ?? [];
      kids.forEach(ch => set.add(ch.key));
      walk(kids);
    });
  };
  walk(columnTree.value);
  return set;
});

/** 单栏目取回条数：viewer 用 pageSize 在前端切片翻页，一次要多带几条才翻得动 */
const FETCH_SIZE = 30;
/** 写进文档的总量上限：config 会整份序列化进设计文档 JSON，不能无节制增长 */
const MAX_ARTICLES = 60;

const syncing = ref(false);

/** 文章 → 列表项，字段与 ArticleListViewer 的 ArticleItem 契约一一对应（正文等大字段不带进文档） */
function toArticle(a: InfoArticle) {
  return {
    id: String(a.id),
    title: a.articleTitle || '未命名文章',
    // 列表「来源」没有独立字段，按 部门 → 创建人 → 栏目名 依次兜底
    source: a.deptName || a.createByName || a.userName || a.columnName || '',
    date: (a.createTime || '').slice(0, 10),
    views: a.readCount ?? a.hits ?? 0,
    // 外链文章直接跳 link，其余进资讯详情；_full=1 让详情页脱离门户框架单独渲染
    url: a.link || `/info/news/detail/${a.id}?_full=1`,
    cover: a.image || ''
  };
}

/** 取一页门户口径文章（接口报错按空列表处理，不把异常抛到面板上） */
async function fetchPage(asClass: boolean, id?: string) {
  const res = asClass
    ? await fetchInfoArticlePage({ queryType: 'portal', classId: id, pageNo: 1, pageSize: FETCH_SIZE })
    : await fetchInfoArticlePage({ queryType: 'portal', columnId: id, pageNo: 1, pageSize: FETCH_SIZE });
  return res.error ? [] : ((res.data?.list || []) as InfoArticle[]);
}

/**
 * 按单个栏目节点取文章：层级决定主字段，查空再换另一个字段试一次。
 * 兜底是因为 buildClassifyTree 会把「父级没标业务类型」的子栏目顶成一级节点，
 * 这类节点在文章上仍记在 class_id；反过来把子栏目直接勾成发布栏目的存量数据只在 column_id 有值。
 */
async function fetchByColumn(id: string, asClass: boolean) {
  const first = await fetchPage(asClass, id);
  return first.length ? first : fetchPage(!asClass, id);
}

/**
 * 按当前筛选条件取文章并写回 config.articles。
 * 后端 columnId / classId 都是单值等值条件、没有多栏目 IN 入口，只能逐条并发再合并去重，
 * 与「通知公告」素材的 syncNotices 同一范式。一行栏目都没选时不带过滤条件，取门户口径最新文章。
 */
async function syncArticles() {
  syncing.value = true;
  try {
    const cols = filters.value.map(f => f.columnId).filter((v): v is string => Boolean(v));
    const groups = cols.length
      ? await Promise.all(cols.map(c => fetchByColumn(c, childKeys.value.has(c))))
      : [await fetchPage(false)];
    const seen = new Set<string>();
    const list = groups
      .flatMap(g => g)
      .filter(a => {
        if (!a?.id) return false;
        const key = String(a.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''))
      .slice(0, MAX_ARTICLES)
      .map(toArticle);
    commit({ articles: list });
  } catch (e) {
    // eslint-disable-next-line no-console -- 取数失败要留现场，但不清空已有列表，避免一次网络抖动把配置抹掉
    console.error('[ArticleListConfig] 同步栏目文章失败', e);
  } finally {
    syncing.value = false;
  }
}

/**
 * 初始化无筛选时自动补一行（与 design 一致）。
 *
 *  必须在 onMounted 里做，不能在 setup 顶层 emit：
 * 本块被「业务容器」复用时，setup 期间 emit('commit') 会同步写回 store
 * （BizSpecificPanel → setNodeProps）→ 触发父级重渲染 → 子块在自身渲染未完成时
 * 被再次渲染，读到尚未初始化的 filters，报
 * `Cannot read properties of undefined (reading 'length')`（2026-10-10 线上截图）。
 */
onMounted(() => {
  loadColumns();
  if (filters.value.length === 0) {
    filters.value.push({ id: genId() });
    commit({ filters: toRawRefs() });
    return;
  }
  // 存量文档只有 filters 没有 articles（这块以前从没接通取数），进面板时补一次，
  // 否则画布恒显示「暂无文章」，还要手动重选一遍栏目才出数据。
  if (!Array.isArray(cfg()?.articles) && filters.value.some(f => f.columnId)) syncArticles();
});

watch(cfg, val => {
  filters.value = readFilters(val?.filters);
  showDivider.value = val?.showDivider ?? true;
  dividerStyle.value = val?.dividerStyle ?? 'dashed';
  dividerColor.value = val?.dividerColor ?? '#f0f0f0';
  dividerWidth.value = val?.dividerWidth ?? 1;
  pageSize.value = val?.pageSize ?? 10;
  if (filters.value.length === 0) {
    filters.value.push({ id: genId() });
    commit({ filters: toRawRefs() });
  }
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function addFilter() {
  filters.value.push({ id: genId() });
  commit({ filters: toRawRefs() });
}

function removeFilter(index: number) {
  filters.value.splice(index, 1);
  commit({ filters: toRawRefs() });
  syncArticles();
}

function onFilterChange(index: number, key: 'columnId' | 'typeId', val: string | number | null | undefined) {
  const row = filters.value[index];
  if (!row) return;
  // 栏目 id 是雪花 ID，只能按字符串存（Number() 会丢精度）；清空统一收敛成 undefined 不占文档字段
  row[key] = val === null || val === undefined || val === '' ? undefined : String(val);
  commit({ filters: toRawRefs() });
  // 栏目决定取哪批文章，改完立刻重取；类型不参与取数，无需动 articles
  if (key === 'columnId') syncArticles();
}

function onShowDivider(checked: boolean) {
  showDivider.value = checked;
  commit({ showDivider: checked });
}

function onDividerStyle(val: string) {
  dividerStyle.value = val;
  commit({ dividerStyle: val });
}

function onDividerColor(val: string) {
  dividerColor.value = val;
  commit({ dividerColor: val });
}

function onDividerWidth(val: number | null) {
  const v = val ?? 1;
  dividerWidth.value = v;
  commit({ dividerWidth: v });
}

function onPageSize(val: number | null) {
  const v = val ?? 1;
  pageSize.value = v;
  commit({ pageSize: v });
}

const typeOptions = TYPE_LIST.map(t => ({ label: t.name, value: t.id }));
</script>

<template>
  <div class="article-list-config-block config-stack">
    <!-- 筛选条件 -->
    <div class="config-row">
      <span class="config-label">筛选条件：</span>
      <div class="flex-1">
        <!-- 空态兜底 -->
        <div v-if="!filters || filters.length === 0" class="filter-row">
          <NSelect placeholder="选择栏目" disabled class="filter-select" />
          <NSelect placeholder="选择类型" disabled class="filter-select" />
          <NButton type="primary" size="small" circle @click="addFilter">+</NButton>
        </div>
        <!-- 数据行 -->
        <div v-for="(f, i) in filters || []" :key="f.id" class="filter-row">
          <NTreeSelect
            :value="f.columnId ?? null"
            :options="columnTree"
            :loading="columnLoading"
            placeholder="选择栏目"
            size="small"
            clearable
            filterable
            class="filter-select"
            @update:value="val => onFilterChange(i, 'columnId', val)"
          />
          <NSelect
            :value="f.typeId ?? null"
            :options="typeOptions"
            placeholder="选择类型"
            size="small"
            clearable
            class="filter-select"
            @update:value="val => onFilterChange(i, 'typeId', val)"
          />
          <NButton v-if="i === (filters?.length ?? 0) - 1" type="primary" size="small" circle @click="addFilter">
            +
          </NButton>
          <NButton v-else type="error" size="small" circle @click="removeFilter(i)">−</NButton>
        </div>
        <!-- 后台新发文章、或改了栏目归属后，不必重开面板，点一下按当前栏目重新取数写回文档 -->
        <NButton size="tiny" tertiary :loading="syncing" @click="syncArticles">刷新文章</NButton>
      </div>
    </div>

    <!-- 间隔线 -->
    <div class="config-row">
      <span class="config-label">间隔线：</span>
      <NSwitch :value="showDivider" @update:value="onShowDivider" />
    </div>

    <template v-if="showDivider">
      <div class="config-row indent">
        <span class="config-label">样式：</span>
        <NSelect
          :value="dividerStyle"
          :options="DIVIDER_STYLES"
          size="small"
          class="small-select"
          @update:value="onDividerStyle"
        />
        <NColorPicker :value="dividerColor" size="small" @update:value="onDividerColor" />
        <NInputNumber
          :value="dividerWidth"
          :min="1"
          :max="10"
          size="small"
          class="num-input"
          @update:value="onDividerWidth"
        />
        <span class="unit">px</span>
      </div>
    </template>

    <!-- 每页条数 -->
    <div class="config-row">
      <span class="config-label">每页显示：</span>
      <NInputNumber :value="pageSize" :min="1" :max="50" size="small" class="num-input" @update:value="onPageSize" />
      <span class="unit">条</span>
    </div>
  </div>
</template>

<style scoped>
.filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.filter-row:last-child {
  margin-bottom: 0;
}
.filter-select {
  width: 150px;
}
</style>
