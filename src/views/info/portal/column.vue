<script setup lang="ts">
/**
 * 信息中心 - 栏目文章页
 * 设计：左侧栏目卡片 + 右侧文章列表（标题行右侧带「标题 / 正文」搜索，命中处高亮）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NEmpty, NInput, NPagination, NSpin } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import { fetchInfoSystemConfig } from '@/service/api/info/system';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_portal_column），不能用 PascalCase
defineOptions({ name: 'info_portal_column' });

const router = useRouter();

/** 栏目列表（来自后台配置） */
const homeColumns = ref<any[]>([]);
/** 选中的栏目 ID（null 表示全部） */
const selectedColumnId = ref<string | null>(null);
/** 选中的栏目名（配置里的栏目存的是 app_classify 的 id，与文章表 column_id 不同源，只能按名字匹配） */
const selectedColumnName = ref<string>('');
/** 门户口径取回的全部文章（未按栏目过滤），所有计数都以它为唯一数据源 */
const allArticles = ref<any[]>([]);
/** 当前栏目过滤后的文章列表 */
const columnArticles = ref<any[]>([]);
/** 搜索关键字（标题 / 正文，大小写不敏感的包含匹配） */
const keyword = ref('');
/**
 * 「全部文章」一行的未读/总数。
 * 这两个数描述的是全量口径，所以只由未过滤的 allArticles 计算，点左侧栏目切过滤条件时不跟着变。
 * 分母取本页实际拿到的条数（接口固定取前 100 条，右侧列表、正文检索用的都是同一份数据），
 * 这样和分子「未读」同口径；未读按后端返回的 readFlag（当前用户是否读过）统计，不写死 0。
 */
const allTotalCount = computed(() => allArticles.value.length);
const allUnreadCount = computed(() => allArticles.value.filter((item: any) => !item.readFlag).length);

/** 每页条数 */
const PAGE_SIZE = 10;
/** 当前页码（1 起） */
const pageNo = ref(1);
/**
 * 右侧列表实际渲染的数据：当前栏目过滤 + 关键字过滤后的结果。
 * 计数、分页、列表都从这一份数据出，搜索不另开口径。
 * 20261106：正文检索在前端做——门户口径的列表接口本身带 article_content（见
 * InfoArticleMapper.xml 的 selectArticlePage），一次取回的 100 条已含正文，
 * 再走后端 keyword 只能命中标题，且会把「栏目计数 / 分页 / 搜索」拆成三套口径。
 */
const articleList = computed(() => {
  const kw = keyword.value.trim();
  if (!kw) return columnArticles.value;
  return columnArticles.value.filter((item: any) => matchKeyword(item, kw));
});
/** 页码总数 */
const pageCount = computed(() => Math.max(1, Math.ceil(articleList.value.length / PAGE_SIZE)));
/**
 * 当前页的文章。
 * 分页在前端切：接口一次取回 100 条门户口径文章，栏目过滤、关键字过滤也在这份数据上做，
 * 翻页不再发请求，保证「同一份数据、同一个口径」贯穿计数与列表。
 */
const pagedArticles = computed(() => {
  const start = (pageNo.value - 1) * PAGE_SIZE;
  return articleList.value.slice(start, start + PAGE_SIZE);
});

/** 关键字变化即回到第一页，否则可能停在已被过滤掉的页码上 */
watch(keyword, () => {
  pageNo.value = 1;
});

/** 文章是否属于名为 name 的栏目（文章同时带栏目名与分类名，任一命中即算） */
function matchColumnName(item: any, name: string) {
  return item.className?.trim() === name || item.columnName?.trim() === name;
}

/**
 * 高亮关键字：先在原文上按位置切分，再逐段转义，最后才拼 <mark>。
 * 不能「先转义再按关键字切」—— 关键字里的 < > & 已经被转义成实体，命中不了；
 * 也不能把关键字直接塞进正则—— 用户输入 $( ) * 等会抛异常或误匹配。
 * 大小写不敏感，其余按字面匹配。
 * 返回值只由「逐段转义后的文本」和写死的 <mark class="kw-mark"> 组成，
 * 渲染前在模板里再过一次统一消毒器（本仓对 v-html 的门禁）。
 */
function highlight(text: string, kw: string) {
  const raw = text || '';
  if (!kw) return escapeHtml(raw);
  const lower = raw.toLowerCase();
  const needle = kw.toLowerCase();
  let out = '';
  let cursor = 0;
  let idx = lower.indexOf(needle, cursor);
  while (idx !== -1) {
    out += escapeHtml(raw.slice(cursor, idx));
    out += `<mark class="kw-mark">${escapeHtml(raw.slice(idx, idx + needle.length))}</mark>`;
    cursor = idx + needle.length;
    idx = lower.indexOf(needle, cursor);
  }
  return out + escapeHtml(raw.slice(cursor));
}

/** 正文是富文本，检索与摘要都要先剥标签、再还原常见实体拿到纯文本（&amp; 必须最后还原） */
function plainText(html: string) {
  return (html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 标题或正文命中关键字即算命中（正文按剥标签后的纯文本比，避免命中标签名、属性值） */
function matchKeyword(item: any, kw: string) {
  const needle = kw.toLowerCase();
  const title = String(item.articleTitle || '').toLowerCase();
  if (title.includes(needle)) return true;
  return plainText(item.articleContent).toLowerCase().includes(needle);
}

const SNIPPET_LEN = 90;
const SNIPPET_PREFIX = 20;

/**
 * 正文命中片段（含高亮）。
 * 命中正文时截取关键字前后一段，让用户看到「为什么这条被搜出来」；
 * 只命中标题时取正文开头。关键字为空时不显示。
 */
function contentSnippet(item: any) {
  const kw = keyword.value.trim();
  if (!kw) return '';
  const text = plainText(item.articleContent);
  if (!text) return '';
  const pos = text.toLowerCase().indexOf(kw.toLowerCase());
  if (pos === -1) {
    const head = text.slice(0, SNIPPET_LEN);
    return highlight(head, '') + (head.length < text.length ? '…' : '');
  }
  const start = Math.max(0, pos - SNIPPET_PREFIX);
  const end = Math.min(text.length, start + SNIPPET_LEN);
  const seg = text.slice(start, end);
  return `${start > 0 ? '…' : ''}${highlight(seg, kw)}${end < text.length ? '…' : ''}`;
}

/** 标题高亮后的 HTML */
function titleHtml(item: any) {
  return highlight(String(item.articleTitle || ''), keyword.value.trim());
}

/** 左侧栏目行的「未读/总数」，与右侧列表同源，不再写死 0 */
function columnStat(name: string) {
  const list = allArticles.value.filter((item: any) => matchColumnName(item, name));
  return { unread: list.filter((item: any) => !item.readFlag).length, total: list.length };
}

/** 当前栏目名称 */
const currentColumnName = computed(() => {
  if (!selectedColumnId.value) return '全部文章';
  const col = homeColumns.value.find(c => String(c.columnId) === String(selectedColumnId.value));
  return col?.columnName || '全部文章';
});

/** 加载栏目配置 */
async function loadColumns() {
  try {
    const res: any = await fetchInfoSystemConfig();
    const data = res?.data || res;
    const config = data?.home_config;
    if (config) {
      const parsed = JSON.parse(config);
      homeColumns.value = parsed;
    }
  } catch (e) {
    console.error('加载栏目配置失败', e);
  }
}

/** 加载中 */
const loading = ref(false);

/** 加载文章列表 */
async function loadArticles() {
  loading.value = true;
  try {
    // 不把配置里的栏目 id 当作 columnId 传给后端：那是 app_classify 的 id，
    // 与文章表 info_article.column_id 不是同一套值，传过去 SQL 恒不匹配、列表必空。
    // 改为一次取回门户口径文章，再按栏目名在前端过滤（与首页卡片区口径一致）。
    const res: any = await fetchInfoArticlePage({ pageNo: 1, pageSize: 100 });
    const data = res?.data || res;
    const all: any[] = data?.list || [];
    allArticles.value = all;
    columnArticles.value = selectedColumnName.value
      ? all.filter((item: any) => matchColumnName(item, selectedColumnName.value))
      : all;
    pageNo.value = 1;
  } catch (e) {
    console.error('加载文章列表失败', e);
    allArticles.value = [];
    columnArticles.value = [];
  } finally {
    loading.value = false;
  }
}

/** 点击栏目 */
function handleColumnClick(columnId: string, columnName?: string) {
  selectedColumnId.value = selectedColumnId.value === columnId ? null : columnId;
  selectedColumnName.value = selectedColumnId.value ? columnName || '' : '';
  loadArticles();
}

/** 跳转详情 */
function goDetail(id: string | number) {
  router.push(`/info/news/detail/${id}`);
}

onMounted(() => {
  loadColumns();
  loadArticles();
});
</script>

<template>
  <div class="info-portal-column">
    <!-- 左侧栏目卡片 -->
    <div class="column-sidebar">
      <div class="card-title">信息中心</div>
      <div class="column-list">
        <div class="column-item" :class="{ active: !selectedColumnId }" @click="handleColumnClick('')">
          全部文章({{ allUnreadCount }}/{{ allTotalCount }})
        </div>
        <div
          v-for="col in homeColumns"
          :key="col.columnId"
          class="column-item"
          :class="{ active: selectedColumnId === String(col.columnId) }"
          @click="handleColumnClick(String(col.columnId), col.columnName)"
        >
          {{ col.columnName }}({{ columnStat(col.columnName).unread }}/{{ columnStat(col.columnName).total }})
        </div>
      </div>
    </div>

    <!-- 右侧文章列表 -->
    <div class="article-main">
      <div class="main-content">
        <div class="main-header">
          <h2 class="main-title">{{ currentColumnName }}</h2>
          <!-- 20261106：标题行右侧搜索，命中「标题 或 正文」，结果在标题与正文片段里高亮 -->
          <div class="header-search">
            <span v-if="keyword.trim()" class="search-count">匹配 {{ articleList.length }} 篇</span>
            <NInput
              :value="keyword"
              class="search-input"
              placeholder="搜索标题或内容"
              clearable
              size="small"
              round
              @update:value="keyword = $event"
            >
              <template #prefix>
                <i class="i-ant-search-outlined search-input__icon" />
              </template>
            </NInput>
          </div>
        </div>
        <NSpin :show="loading" class="list-spin">
          <NEmpty
            v-if="!loading && articleList.length === 0"
            :description="keyword.trim() ? '没有匹配的文章' : '暂无文章'"
          />
          <!--
            20261106：原先列表直接把 .main-content 撑高，超出卡片底边继续往外画（卡片是白底、
            溢出部分落在页面灰底上，看着像「下拉出边」）。改成卡片内部 flex 列：
            标题行固定 + 列表区 flex:1 内部滚动 + 分页固定钉在卡片底部。
          -->
          <div v-else class="article-list">
            <div v-for="article in pagedArticles" :key="article.id" class="article-item" @click="goDetail(article.id)">
              <!--
                20261106：搜索命中时要多显示一行正文片段，条目从「单行 flex」改成纵向两块：
                第一块仍是标题行（new 标 + 标题 + 右侧发布人|时间），第二块是搜索态才出现的片段。
              -->
              <div class="article-row">
                <span v-if="!article.readFlag" class="unread-new-tag">new</span>
                <div class="article-title" v-html="sanitizeRichTextHtml(titleHtml(article))" />
                <div class="article-meta">
                  <template v-if="article.userName || article.createByName">
                    <span>{{ article.userName || article.createByName }}</span>
                    <span class="meta-sep">|</span>
                  </template>
                  <span>{{ article.createTime }}</span>
                </div>
              </div>
              <div
                v-if="keyword.trim()"
                class="article-snippet"
                v-html="sanitizeRichTextHtml(contentSnippet(article))"
              />
            </div>
          </div>
        </NSpin>
        <div v-if="articleList.length" class="list-pagination">
          <!-- 用 :page + @update:page 而不是 v-model:page：本仓 ESLint 开了 vue/no-v-model-argument，v-model 带参数会报 error -->
          <NPagination :page="pageNo" :page-count="pageCount" :page-size="PAGE_SIZE" @update:page="pageNo = $event" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.info-portal-column {
  display: flex !important;
  flex-direction: row;
  gap: 20px;
  /* 20261105-去掉自身 padding：外层 page-host 已统一注入 p-16px，
     页面再叠一层会出现双倍边距。
     20261106-min-height:100% 换成 min-height:0：前者只是「至少一屏」，右侧列表一长就把整页
     撑高、内容画到卡片白底外面（看起来像「下拉出边」）。这里由 page-host 的 flex 拉伸给出
     确定高度，页面自己不再往下顶，超出部分交给右侧列表区内部滚动。 */
  min-height: 0;
  height: 100%;
  width: 100%;
}

.column-sidebar {
  width: 240px;
  flex-shrink: 0;
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 16px 0;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  padding: 0 16px 12px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 8px;
}

.column-list {
  padding: 0 8px;
}

.column-item {
  padding: 8px 12px;
  font-size: 14px;
  color: var(--text-2);
  cursor: pointer;
  border-radius: 4px;
  margin-bottom: 2px;
  transition: all 0.2s;
}

.column-item:hover {
  background: #f5f7fa;
  color: var(--text-1);
}

.column-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.article-main {
  flex: 1 1 auto;
  width: auto;
  min-width: 0;
  /* 20261115：列表卡片最大宽度收口。原先 flex:1 会撑满剩余屏幕，
     宽屏下「标题 + 发布人|时间」单行内容被拉得很宽、版面松散；
      capped 到 640px 让卡片窄一点，多出的宽度留给页面背景。
     max-width 只限伸不限缩：窄屏时 flex 仍会正常压缩，不会溢出。 */
  max-width: 640px;
  /* 卡片高度由外层 flex 拉伸给出，min-height:0 才能把「不超界」传导到内部滚动区 */
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.main-header {
  margin-bottom: 16px;
  flex-shrink: 0;
  /* 20261106：标题贴左、搜索贴右 */
  display: flex;
  align-items: center;
  gap: 12px;
}

.main-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
}

.header-search {
  margin-left: auto;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-input {
  width: 220px;
}

.search-input__icon {
  font-size: 14px;
  color: var(--text-4);
}

.search-count {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}

/* 命中片段：正文里命中的关键字，浅黄底 + 主色字。
   v-html 注入的节点拿不到 scoped 的 data-v 属性，必须走 :deep() 才命中。 */
:deep(.kw-mark) {
  padding: 0 1px;
  background: #fff3ba;
  color: #d46b08;
  font-weight: 500;
}

.main-content {
  flex: 1;
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 24px;
  /* 20261106：去掉原来的 min-height:500px —— 它和「卡片不许被内容撑破」是冲突的，
     高度统一由外层拉伸给；内部改成 flex 列：标题固定 + 列表滚动 + 分页钉底。 */
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* NSpin 只是加载态的包装层，本身要参与 flex 传导，否则内部滚动区拿不到确定高度 */
.list-spin {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  display: block;
}
.list-spin :deep(.n-spin-container),
.list-spin :deep(.n-spin-content) {
  height: 100%;
  min-height: 0;
}

.article-list {
  height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-right: 4px;
}

.article-item {
  /* 20261118-chenweihua：条目上下内边距收窄为 8px（左右保持 16px），列表更紧凑。 */
  padding: 8px 16px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid var(--line-color);
  /* 20261106：搜索态下条目多一行正文片段，改成纵向两块；单行排布交给 .article-row。 */
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.article-row {
  /* 需求「发布人 | 时间 移到标题同一行居右」—— 标题行是单行 flex，
     标题吃掉剩余宽度并省略号，元信息贴右不压缩。 */
  display: flex;
  align-items: center;
  gap: 12px;
}

.article-snippet {
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-3);
  /* 20261106：与标题行再拉开一点，两行贴在一起显挤。 */
  margin-top: 4px;
  /*
   * 片段最多两行、超出裁掉。
   * 20261106：写法从 -webkit-box + line-clamp 换成「block + 固定两行高 + overflow:hidden」，
   * 因为批注反馈片段的第二行显示不出来；换掉这套私有布局后条目高度可预期（13px × 1.6 × 2 ≈ 42px），
   * 不再依赖 line-clamp 的渲染分支。
   */
  display: block;
  overflow: hidden;
  max-height: 42px;
}

.article-item:hover {
  background: #f5f7fa;
  border-color: var(--line-color);
}

.article-title {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-meta {
  font-size: 13px;
  color: var(--text-3);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.meta-sep {
  color: #d9d9d9;
}

.list-pagination {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 16px;
}
</style>

<!-- 20261106：未读文章标题前的「new」标记，与工作台、信息首页共用同一份规则 -->
<style scoped src="../../../styles/css/info-unread-new.css"></style>
