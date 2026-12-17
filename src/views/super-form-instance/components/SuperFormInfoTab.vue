<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例详情页的「信息」tab
 * <p>
 * 不自建表格与表单，全部复用信息域的既有件：
 * <ul>
 *   <li>列：{@code info/news/articleColumns.ts} 的列工厂（与信息列表页同一套列）；</li>
 *   <li>新建 / 编辑：{@code info/news/publish.vue}（信息列表页用的同一个发布表单）；</li>
 *   <li>数据：超级表单域的实例过滤接口，只显示在本实例内新建的信息文章。</li>
 * </ul>
 * 发布表单保存成功后才知道新文章 ID，再拿它去补挂实例关联（见 {@code fetchLinkSuperFormRecord}）。
 */
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NInput, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDeleteSuperFormRecords,
  fetchLinkSuperFormRecord,
  fetchSuperFormRecordPage
} from '@/service/api/superForm';
import { fetchInfoArticleDetail } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';
import { requestErrorText, settleRequest } from '@/utils/info';
import { createInfoArticleColumns } from '@/views/info/news/articleColumns';
import type { SuperFormPendingRecord } from './superFormPendingRecords';

const props = defineProps<{
  /** 实例 ID */
  instanceId: string;
  /**
   * 20261109-chenweihua：草稿模式（新建实例时）。
   * <p>
   * 实例还不存在，文章发布后没法立刻挂到实例上（关联表要 instance_id），
   * 于是先把文章记在本地，等实例创建成功后再补挂关联。
   */
  draft?: boolean;
}>();

const emit = defineEmits<{
  /** 草稿模式下待关联的记录发生变化 */
  (e: 'pending-change', records: SuperFormPendingRecord[]): void;
}>();

// 发布表单是本页最重的一块（富文本编辑器 + 人员/附件选择器），按需加载：
// 直接静态 import 会让「打开实例详情」连带把编辑器整个依赖图拉下来
const InfoNewsPublish = defineAsyncComponent(() => import('@/views/info/news/publish.vue'));

defineOptions({ name: 'SuperFormInfoTab' });

const router = useRouter();
const message = useMessage();

/* 数据 */

const rawRows = ref<Record<string, unknown>[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const loading = ref(false);

/**
 * 20261109-chenweihua：草稿模式的本地缓存。
 * <p>
 * 发布表单成功后只回调文章 ID（{@code publish.vue} 的 success 事件），没有整行数据，
 * 20261217-chenweihua：新建完先按这个 ID 回查一次文章详情再入表，
 * 否则这一行除了 id 什么都没有，表格里的标题 / 栏目 / 发布人等列全是空的。
 */
const draftArticles = ref<InfoArticle[]>([]);
const pendingRecords = ref<SuperFormPendingRecord[]>([]);

/**
 * 20261108-chenweihua：信息 tab 的搜索关键词（浏览器批注 6：增加一个搜索）。
 * <p>
 * 走后端的 keyword —— 超级表单域的信息检索就是按文章标题列匹配的，
 * 翻页与总数都是准确的（不像目标 tab 的负责人只能在前端过滤）。
 */
const keyword = ref('');

function handleSearch() {
  pageNum.value = 1;
  loadRows();
}

async function loadRows() {
  if (props.draft) {
    rawRows.value = [];
    total.value = draftArticles.value.length;
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await fetchSuperFormRecordPage(props.instanceId, {
      bizType: 'info',
      page: pageNum.value,
      limit: pageSize.value,
      keyword: keyword.value.trim() || undefined
    });
    if (error) {
      message.error(error.message || '数据加载失败');
      return;
    }
    rawRows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch {
    // 业务失败会被请求封装 re-throw，落到这里；不接住的话界面停在上一批数据且没有任何提示
    message.error('数据加载失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 后端行 → InfoArticle 契约。
 * <p>
 * 实例过滤接口返回的就是文章的 VO（栏目名/类型名/已读标记由后端查好回填），
 * 这里只把主键统一成字符串：后端 id 是数字型字符串化下发的，
 * 而列工厂与链接/移出接口都按字符串 ID 处理。
 */
const articles = computed<InfoArticle[]>(() => {
  // 20261109-chenweihua：草稿模式直接用本地缓存的文章
  if (props.draft) return draftArticles.value;
  return rawRows.value.map(row => ({
    ...(row as unknown as InfoArticle),
    id: String(row.id ?? '')
  }));
});

/* 新建 / 编辑 */

/** 发布表单是否可见（受控：publish.vue 是全屏模态组件，由本组件持有显隐） */
const publishVisible = ref(false);
/** 正在编辑的文章 ID（null 表示新建） */
const editingArticleId = ref<string | null>(null);
/**
 * 本次打开是「新建」还是「编辑」。
 * <p>
 * 只有新建才需要补挂实例关联：编辑的是本来就挂在实例上的文章，再挂一次会重复。
 */
const isCreating = ref(false);

/** 打开发布表单（新建或编辑） */
function openPublish(articleId: string | null) {
  editingArticleId.value = articleId;
  isCreating.value = articleId === null;
  publishVisible.value = true;
}

function openCreate() {
  openPublish(null);
}

function openEdit(row: InfoArticle) {
  openPublish(row.id);
}

/** 关闭发布表单：受控模式下必须把 visible 置回 false，否则模态框关不掉 */
function closePublish() {
  publishVisible.value = false;
}

/**
 * 20261217-chenweihua：草稿页签新建完信息后按 ID 取回整行。
 * <p>
 * 发布表单只回一个 ID，直接拼占位行入表的话这一行连标题都是空的（列工厂取的是 articleTitle，
 * 信息域自己的接口也是这个字段），栏目 / 发布人 / 阅读数等列同样没值 —— 文章其实已经发布出来了。
 * 这里补一次详情查询把真实数据填进表格；查不到就退回占位行，
 * 待关联记录必须留在表里，否则点「确定」建实例时会把它漏掉。
 */
async function resolveDraftArticle(articleId: string): Promise<InfoArticle> {
  const fallback = { id: String(articleId), articleTitle: '新建信息（保存后关联到实例）' } as InfoArticle;
  const result = await settleRequest(() => fetchInfoArticleDetail(articleId));
  return result.ok && result.data ? ({ ...result.data, id: String(articleId) } as InfoArticle) : fallback;
}

/**
 * 发布表单保存成功：新建时把新文章补挂到本实例上。
 * <p>
 * 20261108-chenweihua：实例 tab 的「新建」走的是信息域自己的发布接口，
 * 文章保存成功之后才知道业务 ID，只能事后补挂一条实例关联。
 */
async function onPublishSuccess(articleId: string) {
  closePublish();
  // 20261109-chenweihua：草稿模式只记本地缓存 + 待关联，等实例建好后再补挂
  if (props.draft) {
    if (articleId) {
      draftArticles.value = [...draftArticles.value, await resolveDraftArticle(articleId)];
      pendingRecords.value = [...pendingRecords.value, { bizType: 'info', bizId: String(articleId) }];
      emit('pending-change', pendingRecords.value);
    }
    isCreating.value = false;
    await loadRows();
    return;
  }
  if (isCreating.value && articleId) {
    // settleRequest：业务失败会被请求封装 re-throw，只判 error 是死分支
    const result = await settleRequest(() => fetchLinkSuperFormRecord(props.instanceId, 'info', String(articleId)));
    if (!result.ok) {
      message.error(requestErrorText(result.error, '关联到实例失败'));
    }
  }
  isCreating.value = false;
  await loadRows();
}

/* 列表 */

/**
 * 移出实例：只解除关联，文章本身保留。
 * <p>
 * 20261108-chenweihua：实例里移除一篇文章不等于这篇文章该从系统里消失，
 * 文章可能还被别处引用，所以走「解除关联」而不是「删除文章」。
 */
async function unlink(row: InfoArticle) {
  // 20261109-chenweihua：草稿模式下「移出」= 从本地缓存里删掉（实例都还没有，谈不上关联）
  if (props.draft) {
    draftArticles.value = draftArticles.value.filter(item => String(item.id) !== String(row.id));
    pendingRecords.value = pendingRecords.value.filter(item => item.bizId !== String(row.id));
    emit('pending-change', pendingRecords.value);
    message.success('已移除');
    return;
  }
  const result = await settleRequest(() => fetchDeleteSuperFormRecords(props.instanceId, 'info', [row.id]));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '移出失败'));
    return;
  }
  message.success('已移出实例');
  await loadRows();
}

const columns = computed<DataTableColumns<InfoArticle>>(() =>
  createInfoArticleColumns({
    // 实例 tab 不提供管理员专属的审核与「更多」操作
    isAdmin: () => false,
    // 实例里的文章都是本实例发布的，给出编辑入口
    isMyArticle: () => true,
    // 20261108-chenweihua：文章详情在新窗口打开，不覆盖当前窗口
    onView: row => {
      const { href } = router.resolve(`/info/news/detail/${row.id}`);
      window.open(href, '_blank', 'noopener');
    },
    onEdit: openEdit,
    // 阅读明细接口受后端权限保护，实例 tab 不给入口：显式传一个不生效的实现，
    // 并关掉可点链接，数字退回纯文本，避免出现「点了没反应」
    onReaders: () => {},
    readersLink: false,
    // 「删除」替换成「移出实例」：只解除关联，不删文章本身
    onUnlink: unlink,
    // 实例 tab 没有批量审核/批量删除，勾选列没有作用
    selection: false
  })
);

function handlePageChange(page: number) {
  pageNum.value = page;
  loadRows();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  loadRows();
}

watch(
  () => props.instanceId,
  () => {
    pageNum.value = 1;
    loadRows();
  }
);

onMounted(loadRows);

/**
 * 20261108-chenweihua：把「新建」暴露出去（按钮本体在 tab 头部行的右上角）。
 */
defineExpose({ openCreate });
</script>

<template>
  <div class="super-form-info-tab">
    <!--
20261108-chenweihua：浏览器批注 6 ——「新建信息」放在这个表的右上角（与搜索同一行、靠右），
         并补一个按标题的搜索；两者放在表格上方的独立 flex 行里，
         表格横向滚动（scroll-x 1600）时按钮仍落在右侧可见区内
-->
    <div class="tab-header">
      <NSpace :size="12" align="center" class="tab-header__search">
        <NInput
          :value="keyword"
          placeholder="搜索标题"
          clearable
          style="width: 220px"
          @update:value="keyword = $event"
          @keyup.enter="handleSearch"
        />
        <NButton size="small" type="info" @click="handleSearch">搜索</NButton>
      </NSpace>
      <NButton size="small" type="primary" class="tab-header__action" @click="openCreate">新建信息</NButton>
    </div>

    <div class="tab-content">
      <NDataTable
        flex-height
        :columns="columns"
        :data="articles"
        :row-key="row => row.id"
        :loading="loading"
        :pagination="{
          page: pageNum,
          pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
        :scroll-x="1600"
        remote
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>

    <!-- 新建 / 编辑：信息域原发布表单（受控显隐，关闭时置回 false） -->
    <InfoNewsPublish
      :visible="publishVisible"
      :article-id="editingArticleId"
      @update:visible="publishVisible = $event"
      @success="onPublishSuccess"
    />
  </div>
</template>

<style scoped>
.super-form-info-tab {
  width: 100%;
  /* 20261108-chenweihua：撑满固定高度的内容区，头部行固定、表格在内容区里滚动 */
  height: 100%;
  display: flex;
  flex-direction: column;
}
/*
 20261108-chenweihua：tab 头部行 —— 左边搜索条件，右边「新建信息」固定不缩（靠右）。
   放在表格上方的独立 flex 行里，窄屏时按钮仍落在表格右侧可见区内。
*/
.tab-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  width: 100%;
  min-width: 0;
  flex: 0 0 auto;
}
.tab-header__search {
  flex: 1 1 auto;
  min-width: 0;
}
.tab-header__action {
  flex: 0 0 auto;
}
/*
20261108-chenweihua：表格区 —— 表格撑满内容区，底部只留 8px（浏览器批注：底部不要那么大的间距）。
   flex-height 让 naive 表格自己把表体撑满并内部滚动。
*/
.tab-content {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding-bottom: 8px;
  overflow: hidden;
}
.tab-content :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
