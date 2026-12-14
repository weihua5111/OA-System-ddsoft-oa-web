<!--
  20261214-chenweihua
  NoticePanel2ConfigBlock — 设计器素材「通知公告」（noticePanel2）专属设置块
  对齐 /svc/basic?menu=workbench 的 div.wb-notice-extend：
    1) 顶部轮播图 —— 单选后台轮播，生效后渲染在卡片顶部的 div.nop2__slide（图片帧 + 可配跳转链接）；
    2) 信息栏目 —— 树形多选，生效后渲染在卡片下方的 div.nop2__list（该栏目的文章）。
  栏目选项来源与 /info/system/config 完全一致：GET /sys/appClassify/list 全量应用分类，
  本地按业务类型「信息」组树（见 app-classify.buildClassifyTree）。
  未选择任何栏目时按「不传 columnId」查全部文章（后端 InfoArticleMapper 的 columnId 是可选条件），
  与 /wecom/workbench 通知卡片的行为对齐。

  取数范式沿用本目录既有约定（NoticeColumnConfigBlock / CarouselBannerConfigBlock 同理）：
  面板负责调接口把结果写回节点 config，viewer 只读 config、不 import 业务接口，
  这样设计器离线导出、快照回放都还能正常渲染。
-->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { type CarouselDetail, fetchCarouselById } from '@/service/api/carousel';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';
import type { BusinessComponentConfig } from '../../../types/business';
import { useCarouselOptions, useInfoColumnTree } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

/** 单个栏目拉取的条数 / 合并后写进文档的总条数上限 */
const PAGE_SIZE = 10;
const MAX_NOTICES = 10;
/** 正文摘要截断长度：config 会整体序列化进文档 JSON，不能把富文本原文整段塞进去 */
const EXCERPT_LEN = 120;

const { options: carouselOptions, loading: carouselLoading, load: loadCarousels } = useCarouselOptions();
const { tree: columnTree, loading: columnLoading, load: loadColumns } = useInfoColumnTree();
const syncing = ref(false);

onMounted(() => {
  loadCarousels();
  loadColumns();
});

const cfg = () => props.config as Record<string, unknown>;

/** 已绑定的轮播图（无绑定返回 null，NSelect 显示 placeholder） */
const carouselId = computed(() => {
  const id = cfg().noticeCarouselId;
  return id === null || id === undefined || id === '' ? null : (id as string | number);
});

/** 已选栏目：雪花 ID 一律按字符串存，Number() 会丢精度导致取不到文章 */
const columns = computed<string[]>(() => {
  const raw = cfg().noticeColumns;
  return Array.isArray(raw) ? raw.map(String) : [];
});

/** 轮播明细 → 顶部轮播帧：只保留有图片地址的帧，渐变字段填默认色（无图帧兜底用） */
function toSlides(detail?: CarouselDetail) {
  return (detail?.images ?? [])
    .filter(img => Boolean(img?.imageUrl))
    .map((img, i) => ({
      // id 仅作 v-for / 指示点 key，用序号即可（图片 id 同样是雪花串，没必要带进文档）
      id: i + 1,
      // 图片帧默认不叠文字；勾选了「显示图片描述」才把描述当标题渲染
      title: img.showDescription ? img.description || '' : '',
      time: '',
      type: '',
      color1: '#667eea',
      color2: '#764ba2',
      image: img.imageUrl || '',
      url: img.linkUrl || '',
      openMode: img.openMode || 'new'
    }));
}

/** 富文本 → 纯文本摘要（去标签、压空白、截断），避免整段 HTML 进文档 */
function toExcerpt(article: InfoArticle): string {
  const raw = article.description || article.articleContent || '';
  const text = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > EXCERPT_LEN ? `${text.slice(0, EXCERPT_LEN)}…` : text;
}

/** 文章 → 折叠列表项（字段与 NoticePanel2Viewer 的 Notice 契约一一对应） */
function toNotice(a: InfoArticle) {
  return {
    id: String(a.id),
    title: a.articleTitle || '未命名文章',
    content: toExcerpt(a),
    dept: a.deptName || a.createByName || a.userName || '',
    time: (a.createTime || '').slice(0, 10),
    // InfoArticle 契约里没有独立的发布时间字段，列表 / 详情都以 createTime 为准
    publishTime: a.createTime || '',
    type: a.columnName || '',
    /**
     * 20261214-chenweihua：点击列表项在新窗口打开文章详情。
     * 后台填了外链的文章（link）直接开外链，其余走站内详情页；
     * ?_full=1 让详情页脱离门户框架单独渲染（口径同 agendaCategories.ts）。
     */
    url: a.link || `/info/news/detail/${a.id}?_full=1`,
    // 置顶 / 精选等同「重要」，与折叠列表里的红色「重要」徽标语义一致
    isImportant: a.topFlag === '1' || a.eliteFlag === '1'
    // 附件不写入：viewer 的附件按钮目前只往卡片底部追加一条本地「已下载」日志、并不会真下载，
    // 配上真实文件名反而像是能下的假按钮，等附件下载能力落地再补。
  };
}

/**
 * 按已选栏目拉文章写回 config.notices。
 * 多选时逐个栏目取一页再按 id 去重、按创建时间倒序合并（后端 columnId 是单值条件，
 * 没有「多栏目 IN」入口），条数封顶 MAX_NOTICES，防止文档体积失控。
 * 未选栏目 → 不带 columnId，即「显示所有文章」。
 */
async function syncNotices(cols: string[]) {
  syncing.value = true;
  try {
    const results = cols.length
      ? await Promise.all(
          cols.map(c => fetchInfoArticlePage({ queryType: 'portal', columnId: c, pageNo: 1, pageSize: PAGE_SIZE }))
        )
      : [await fetchInfoArticlePage({ queryType: 'portal', pageNo: 1, pageSize: PAGE_SIZE })];
    const seen = new Set<string>();
    const list = results
      .filter(r => !r.error)
      .flatMap(r => (r.data?.list || []) as InfoArticle[])
      .filter(a => {
        if (!a?.id) return false;
        const key = String(a.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''))
      .slice(0, MAX_NOTICES)
      .map(toNotice);
    emit('commit', { notices: list });
  } catch (e) {
    // eslint-disable-next-line no-console -- 取数失败要保留现场，但不清空已有列表，避免一次网络抖动把配置抹掉
    console.error('[NoticePanel2Config] 同步信息栏目文章失败', e);
  } finally {
    syncing.value = false;
  }
}

/** 拉轮播明细并写回 config.topNotices（carousel.ts 的 unwrap 在接口失败时会抛错） */
async function syncSlides(id: string | number) {
  syncing.value = true;
  try {
    emit('commit', { topNotices: toSlides(await fetchCarouselById(id)) });
  } catch (e) {
    // eslint-disable-next-line no-console -- 同上，失败保留原帧
    console.error('[NoticePanel2Config] 同步轮播图失败', e);
  } finally {
    syncing.value = false;
  }
}

function onCarousel(val: string | number | null) {
  if (val === null || val === undefined || val === '') {
    // 清空绑定：轮播帧一并清空，viewer 会整块隐藏轮播（不能留旧图继续转）
    emit('commit', { noticeCarouselId: null, topNotices: [] });
    return;
  }
  emit('commit', { noticeCarouselId: val });
  syncSlides(val);
}

function onColumns(values: Array<string | number> | null) {
  const next = (values ?? []).map(String);
  emit('commit', { noticeColumns: next });
  syncNotices(next);
}

/** 刷新：重载下拉数据，并按当前绑定重新同步一次（未绑定任何数据时不动文档） */
async function refresh() {
  await Promise.all([loadCarousels(), loadColumns()]);
  const id = carouselId.value;
  if (id !== null) syncSlides(id);
  if (columns.value.length) syncNotices(columns.value);
}

/** 是否已绑定后台数据（刷新按钮旁的状态提示） */
const hasBinding = computed(() => carouselId.value !== null || columns.value.length > 0);
</script>

<template>
  <div class="config-panel">
    <div class="config-row wide">
      <span class="config-label">顶部轮播图：</span>
      <NSelect
        class="np2-ctl flex-1"
        :value="carouselId"
        :options="carouselOptions"
        :loading="carouselLoading"
        clearable
        filterable
        placeholder="选择后台轮播图（不选则用内置渐变文案）"
        @update:value="onCarousel"
      />
    </div>
    <div class="config-row wide">
      <span class="config-label">信息栏目：</span>
      <!-- 信息栏目可多选，已选标签超过 3 个折叠成 +N，避免把这一行撑高（同工作台设置页口径） -->
      <!-- 20261214-chenweihua：NTreeSelect 的选项入参是 options，data 是 NTree 的入参 -->
      <!-- 原先写成 :data 会被当成透传属性，选项始终为空、下拉只剩「无数据」 -->
      <NTreeSelect
        class="np2-ctl flex-1"
        :value="columns"
        :options="columnTree"
        :loading="columnLoading"
        multiple
        checkable
        :cascade="false"
        filterable
        clearable
        :max-tag-count="3"
        placeholder="选择展示的信息栏目（可多选，不选则显示全部文章）"
        @update:value="onColumns"
      />
    </div>
    <div class="config-row wide">
      <span class="config-label"></span>
      <NButton size="small" :loading="syncing" @click="refresh">刷新数据</NButton>
      <span class="config-hint">{{ hasBinding ? '重新拉取已绑定的轮播图 / 栏目文章' : '当前未绑定任何后台数据' }}</span>
    </div>
    <p class="config-tip">
      轮播图生效在卡片顶部的轮播帧，信息栏目生效在下方公告列表。栏目选项取自【应用分类】中业务类型=信息的分类，
      与工作台设置、信息中心配置同一来源；不选栏目即展示全部已发布文章。
    </p>
  </div>
</template>

<style scoped>
/* 布局统一走全局 config-block.css（两列网格 / .config-tip 整行），本处不覆盖。
 * 独立前缀类（铁律：不得在 scoped 里重定义 .config-* 全局类）只补一件事 —— 给两个下拉封顶宽度。
 * 不设上限时控件会撑满弹窗剩余宽（约 800px），而 naive-ui 的下拉面板宽度跟随触发器，
 * 于是展开时整块顶到甚至越过弹窗右边界；420px 与其余设置块的控件比例一致。 */
.np2-ctl {
  max-width: 420px;
}
</style>
