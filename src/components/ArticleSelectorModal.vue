<script setup lang="ts">
/**
 * 文章选择器组件（高性能版）
 * - 搜索（标题/作者/栏目）
 * - 分页远端拉取
 * - 单选/多选模式
 * - 支持传入初始值
 * @performance shallowRef、防抖、useDebounceFn、分页懒加载
 */
import { computed, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NButton, NEmpty, NInput, NModal, NPagination, NSelect, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import { fetchInfoColumnTree } from '@/service/api/info/column';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: () => [],
  single: false,
  zIndex: 4000
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: ArticleItem[]): void;
  (e: 'confirm', value: ArticleItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'ArticleSelectorModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 绑定值 - 已选中的文章 */
  modelValue?: ArticleItem[];
  /** 是否单选 */
  single?: boolean;
  /** 弹窗层级 */
  zIndex?: number;
}

export interface ArticleItem {
  id: string | number;
  articleTitle: string;
  userName?: string;
  columnId?: string;
  columnName?: string;
  readCount?: number;
  createTime?: string;
}

const message = useMessage();

const searchText = ref('');
const columnFilter = ref<string | null>(null);
const articles = shallowRef<ArticleItem[]>([]);
const selected = ref<ArticleItem[]>([]);
const loading = ref(false);
const pageNo = ref(1);
const pageSize = ref(15);
const total = ref(0);
const columnOptions = ref<Array<{ label: string; value: string }>>([]);

/** 把 props.modelValue 同步到本地 */
watch(
  () => props.modelValue,
  val => {
    selected.value = Array.isArray(val) ? [...val] : [];
  },
  { immediate: true, deep: true }
);

/** 拉栏目下拉 */
async function loadColumns() {
  try {
    const res = await fetchInfoColumnTree();
    const list = (res as any)?.data?.list || (res as any)?.data || [];
    columnOptions.value = flattenColumn(list);
  } catch {
    // 静默失败，不影响选择器使用
  }
}

function flattenColumn(list: any[], depth = 0): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = [];
  for (const c of list) {
    if (c.id === undefined || c.id === null) continue;
    out.push({
      label: '─'.repeat(depth) + (c.name || c.columnName || `栏目${c.id}`),
      value: String(c.id)
    });
    if (Array.isArray(c.children) && c.children.length) {
      out.push(...flattenColumn(c.children, depth + 1));
    }
  }
  return out;
}

/** 拉文章分页 */
async function loadArticles() {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      queryType: 'portal'
    };
    if (searchText.value.trim()) params.keyword = searchText.value.trim();
    if (columnFilter.value) params.columnId = columnFilter.value;
    const res: any = await fetchInfoArticlePage(params);
    const rows = res?.data?.rows || res?.data?.list || res?.data || res?.rows || res?.list || [];
    articles.value = (rows as any[]).map((a: any) => ({
      id: a.id,
      articleTitle: a.articleTitle || a.title || `文章#${a.id}`,
      userName: a.userName || a.createByName,
      columnId: a.columnId,
      columnName: a.columnName,
      readCount: a.readCount,
      createTime: a.createTime
    }));
    total.value = res?.data?.total || res?.total || articles.value.length;
  } catch (err) {
    console.error('加载文章列表失败', err);
    message.error('加载文章列表失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.visible,
  v => {
    if (v) {
      loadColumns();
      pageNo.value = 1;
      loadArticles();
    }
  }
);

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  pageNo.value = 1;
  loadArticles();
}, 300);

function onSearchInput() {
  debouncedSearch();
}

function onColumnChange() {
  pageNo.value = 1;
  loadArticles();
}

function onPageChange(p: number) {
  pageNo.value = p;
  loadArticles();
}

/** 是否已选 */
function isSelected(article: ArticleItem): boolean {
  return selected.value.some(a => String(a.id) === String(article.id));
}

/** 选中/取消 */
function toggle(article: ArticleItem) {
  const idx = selected.value.findIndex(a => String(a.id) === String(article.id));
  if (idx >= 0) {
    selected.value.splice(idx, 1);
  } else if (props.single) {
    selected.value = [article];
  } else {
    selected.value.push(article);
  }
  emit('update:modelValue', [...selected.value]);
}

function remove(a: ArticleItem) {
  selected.value = selected.value.filter(x => String(x.id) !== String(a.id));
  emit('update:modelValue', [...selected.value]);
}

function handleConfirm() {
  emit('update:modelValue', [...selected.value]);
  emit('confirm', [...selected.value]);
  emit('update:visible', false);
}

function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
}

/** 时间展示 */
function fmtTime(t?: string): string {
  if (!t) return '';
  const d = new Date(t);
  if (isNaN(d.getTime())) return t;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择文章"
    :style="{ width: '880px', maxWidth: '95vw' }"
    :z-index="zIndex"
    @update:show="v => emit('update:visible', v)"
  >
    <NSpace vertical size="medium">
      <!-- 搜索 + 栏目筛选 -->
      <NSpace :wrap-item="true" align="center">
        <NInput
          v-model:value="searchText"
          placeholder="输入文章标题关键词搜索"
          clearable
          style="width: 320px"
          @input="onSearchInput"
        />
        <NSelect
          v-model:value="columnFilter"
          placeholder="按栏目筛选"
          :options="columnOptions"
          clearable
          style="width: 220px"
          @update:value="onColumnChange"
        />
      </NSpace>

      <!-- 已选 -->
      <div v-if="selected.length > 0">
        <span class="label">已选（{{ selected.length }}）：</span>
        <NTag
          v-for="a in selected"
          :key="String(a.id)"
          closable
          type="success"
          style="margin: 4px 6px 4px 0"
          @close="remove(a)"
        >
          {{ a.articleTitle }}
        </NTag>
      </div>

      <!-- 列表 -->
      <NSpin :show="loading">
        <div class="list">
          <div
            v-for="article in articles"
            :key="String(article.id)"
            class="row"
            :class="{ active: isSelected(article) }"
            role="button"
            tabindex="0"
            @click="toggle(article)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="row-main">
              <div class="title">{{ article.articleTitle }}</div>
              <div class="meta">
                <span v-if="article.columnName" class="meta-tag">{{ article.columnName }}</span>
                <span v-if="article.userName">作者：{{ article.userName }}</span>
                <span v-if="article.createTime">{{ fmtTime(article.createTime) }}</span>
                <span v-if="article.readCount != null">阅读 {{ article.readCount }}</span>
              </div>
            </div>
            <div v-if="isSelected(article)" class="check">✓</div>
          </div>
        </div>

        <NEmpty v-if="!loading && articles.length === 0" description="暂无匹配文章" />
      </NSpin>

      <NPagination
        v-if="total > pageSize"
        :page="pageNo"
        :page-size="pageSize"
        :item-count="total"
        show-size-picker
        :page-sizes="[10, 15, 30, 50]"
        @update:page="onPageChange"
        @update:page-size="
          s => {
            pageSize = s;
            pageNo = 1;
            loadArticles();
          }
        "
      />
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :disabled="selected.length === 0" @click="handleConfirm">
          确定{{ selected.length > 0 ? `（已选 ${selected.length}）` : '' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.label {
  font-size: 13px;
  color: #606266;
  margin-right: 6px;
}

.list {
  max-height: 480px;
  overflow-y: auto;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}

.row {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f5f7fa;
  cursor: pointer;
  transition: background 0.15s;
}
.row:last-child {
  border-bottom: none;
}
.row:hover {
  background: var(--surface-bg-color);
}
.row.active {
  background: #e6f0ff;
}

.row-main {
  flex: 1;
  min-width: 0;
}

.title {
  font-size: 14px;
  color: #303133;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: #909399;
}

.meta-tag {
  background: #f0f7ff;
  color: #2080f0;
  padding: 1px 8px;
  border-radius: 3px;
}

.check {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #2080f0;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}
</style>
