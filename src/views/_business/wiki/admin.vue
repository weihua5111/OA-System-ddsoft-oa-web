<script setup lang="ts">
/**
 * 百科管理页：空间维护 / 目录维护 / 内容治理。
 *
 * 20261127-chenweihua：
 * 1. 三个分区权限不同：空间与目录要 wiki:category:edit，治理（置顶/精华/归档）要 wiki:admin:edit，
 *    标签页按权限显隐，后端逐接口仍会校验；
 * 2. 空间删除、目录删除都被后端「非空拒绝」保护，前端只把错误文案透出，不假设可以强删；
 * 3. 目录维护用「扁平行 + 缩进」而不是递归组件：每行需要操作按钮，
 *    扁平渲染比递归插槽更直白，也不会因层级深而嵌套过深。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  fetchArchiveWikiArticle,
  fetchCreateWikiCategory,
  fetchCreateWikiSpace,
  fetchDeleteWikiCategory,
  fetchDeleteWikiSpace,
  fetchEssenceWikiArticle,
  fetchPublishWikiArticle,
  fetchTopWikiArticle,
  fetchUpdateWikiCategory,
  fetchUpdateWikiSpace,
  fetchWikiAdminSpaceList,
  fetchWikiArticlePage,
  fetchWikiCategoryTree
} from '@/service/api/wiki';
import { useAuth } from '@/hooks/business/auth';
import type { WikiArticleVO, WikiCategoryNode, WikiSpaceVO } from '@/types/api/wiki';
import WikiArticleItem from './components/WikiArticleItem.vue';
import { WIKI_ADMIN_EDIT, WIKI_CATEGORY_EDIT } from './shared';

defineOptions({ name: 'WikiAdmin' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const canManageCategory = computed(() => hasAuth(WIKI_CATEGORY_EDIT));
const canGovern = computed(() => hasAuth(WIKI_ADMIN_EDIT));
const defaultTab = computed(() => (canManageCategory.value ? 'space' : 'govern'));

/* ==================== 空间 ==================== */

const spaces = ref<WikiSpaceVO[]>([]);
/** 目录分区的当前空间：与空间列表共用，声明提前到使用点之前（loadSpaces 内会回填） */
const categorySpaceId = ref('');
const spacesLoading = ref(false);
const spaceModalShow = ref(false);
const spaceSaving = ref(false);
const editingSpaceId = ref('');
/** sort 允许 null：NInputNumber 清空时会回传 null，提交时再兜底为 0 */
const spaceForm = ref({ name: '', description: '', sort: null as number | null, status: '0' });

const spaceStatusOptions = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

const spaceTitle = computed(() => (editingSpaceId.value ? '编辑空间' : '新建空间'));

async function loadSpaces() {
  if (!canManageCategory.value) return;
  spacesLoading.value = true;
  const { data, error } = await fetchWikiAdminSpaceList();
  spacesLoading.value = false;
  if (error) {
    message.error('空间列表加载失败');
    return;
  }
  spaces.value = data;
  // 目录分区复用同一份空间列表：选中项失效（被删）时回落到第一个空间
  if (!data.some(item => item.id === categorySpaceId.value)) {
    categorySpaceId.value = data[0]?.id || '';
  }
  if (categorySpaceId.value) loadTree();
}

function openSpaceModal(space?: WikiSpaceVO) {
  editingSpaceId.value = space?.id || '';
  spaceForm.value = {
    name: space?.name || '',
    description: space?.description || '',
    sort: space?.sort ?? 0,
    status: space?.status || '0'
  };
  spaceModalShow.value = true;
}

async function saveSpace() {
  if (!spaceForm.value.name.trim()) {
    message.warning('请输入空间名称');
    return;
  }
  spaceSaving.value = true;
  const payload = {
    name: spaceForm.value.name.trim(),
    description: spaceForm.value.description.trim(),
    icon: '',
    sort: spaceForm.value.sort ?? 0,
    status: spaceForm.value.status === '1' ? ('1' as const) : ('0' as const)
  };
  const { error } = editingSpaceId.value
    ? await fetchUpdateWikiSpace(editingSpaceId.value, payload)
    : await fetchCreateWikiSpace(payload);
  spaceSaving.value = false;
  if (error) {
    message.error(error.message || '保存失败');
    return;
  }
  message.success('已保存');
  spaceModalShow.value = false;
  loadSpaces();
}

function confirmDeleteSpace(space: WikiSpaceVO) {
  dialog.warning({
    title: '删除空间',
    content: `确定删除空间「${space.name}」？空间下还有目录或文档时无法删除。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchDeleteWikiSpace(space.id);
      if (error) {
        message.error(error.message || '删除失败');
        return;
      }
      message.success('已删除');
      loadSpaces();
    }
  });
}

/* ==================== 目录 ==================== */

const categoryTree = ref<WikiCategoryNode[]>([]);
const categoryLoading = ref(false);
const categoryModalShow = ref(false);
const categorySaving = ref(false);
const editingCategoryId = ref('');
const categoryForm = ref({ name: '', parentId: '0', sort: null as number | null });

/** 目录扁平行：深度 + 原始节点字段（编辑弹窗需要 parentId/sort，不能只用 label/value） */
interface AdminCategoryRow {
  id: string;
  name: string;
  parentId: string;
  sort: number;
  depth: number;
}

/** 目录扁平行：带缩进与深度，供表格化展示 */
const categoryRows = computed<AdminCategoryRow[]>(() => flattenTree(categoryTree.value));

function flattenTree(nodes: WikiCategoryNode[], depth = 0): AdminCategoryRow[] {
  const out: AdminCategoryRow[] = [];
  for (const node of nodes) {
    out.push({ id: node.id, name: node.name, parentId: node.parentId, sort: node.sort, depth });
    if (node.children.length) out.push(...flattenTree(node.children, depth + 1));
  }
  return out;
}

const categoryTitle = computed(() => (editingCategoryId.value ? '编辑目录' : '新建目录'));

/** 父目录选项：一级 + 现有目录（编辑自身时后端环路校验兜底） */
const parentOptions = computed(() => [
  { label: '无（一级目录）', value: '0' },
  ...categoryRows.value.map(row => ({ label: `${'　'.repeat(row.depth)}${row.name}`, value: row.id }))
]);

async function loadTree() {
  if (!categorySpaceId.value) {
    categoryTree.value = [];
    return;
  }
  categoryLoading.value = true;
  const { data, error } = await fetchWikiCategoryTree(categorySpaceId.value);
  categoryLoading.value = false;
  if (error) {
    message.error('目录加载失败');
    categoryTree.value = [];
    return;
  }
  categoryTree.value = data;
}

function changeCategorySpace(value: string | number | null) {
  categorySpaceId.value = value === null || value === undefined ? '' : String(value);
  loadTree();
}

function openCategoryModal(parentId = '0', node?: AdminCategoryRow) {
  editingCategoryId.value = node?.id || '';
  categoryForm.value = {
    name: node?.name || '',
    parentId: node ? node.parentId : parentId,
    sort: node?.sort ?? 0
  };
  categoryModalShow.value = true;
}

async function saveCategory() {
  if (!categoryForm.value.name.trim()) {
    message.warning('请输入目录名称');
    return;
  }
  if (!categorySpaceId.value) {
    message.warning('请先选择空间');
    return;
  }
  categorySaving.value = true;
  const payload = {
    spaceId: categorySpaceId.value,
    parentId: categoryForm.value.parentId || '0',
    name: categoryForm.value.name.trim(),
    sort: categoryForm.value.sort ?? 0
  };
  const { error } = editingCategoryId.value
    ? await fetchUpdateWikiCategory(editingCategoryId.value, payload)
    : await fetchCreateWikiCategory(payload);
  categorySaving.value = false;
  if (error) {
    message.error(error.message || '保存失败');
    return;
  }
  message.success('已保存');
  categoryModalShow.value = false;
  loadTree();
}

function confirmDeleteCategory(node: { id: string; name: string }) {
  dialog.warning({
    title: '删除目录',
    content: `确定删除目录「${node.name}」？目录下还有子目录或文档时无法删除。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchDeleteWikiCategory(node.id);
      if (error) {
        message.error(error.message || '删除失败');
        return;
      }
      message.success('已删除');
      loadTree();
    }
  });
}

/* ==================== 内容治理 ==================== */

const governRows = ref<WikiArticleVO[]>([]);
const governLoading = ref(false);
const governPageNum = ref(1);
const governPageSize = 10;
const governTotal = ref(0);
const governKeyword = ref('');
const governActiveKeyword = ref('');
const governActing = ref(false);
/** 治理视图：默认看已发布；切到已归档用于「恢复发布」 */
const governStatus = ref<'published' | 'archived'>('published');

async function loadGovernArticles() {
  if (!canGovern.value) return;
  governLoading.value = true;
  const { data, error } = await fetchWikiArticlePage({
    pageNum: governPageNum.value,
    pageSize: governPageSize,
    keyword: governActiveKeyword.value || undefined,
    order: 'latest',
    status: governStatus.value
  });
  governLoading.value = false;
  if (error) {
    message.error('文档列表加载失败');
    governRows.value = [];
    governTotal.value = 0;
    return;
  }
  governRows.value = data.rows;
  governTotal.value = data.total;
}

function switchGovernStatus(next: 'published' | 'archived') {
  if (governStatus.value === next) return;
  governStatus.value = next;
  governPageNum.value = 1;
  loadGovernArticles();
}

/** 归档文档恢复为已发布（后端 publish 支持 archived → published） */
function restore(item: WikiArticleVO) {
  governAction(() => fetchPublishWikiArticle(item.id), '已恢复发布');
}

function governSearch() {
  governActiveKeyword.value = governKeyword.value.trim();
  governPageNum.value = 1;
  loadGovernArticles();
}

function governChangePage(page: number) {
  governPageNum.value = page;
  loadGovernArticles();
}

/** 治理操作统一入口：成功后刷新列表（置顶/精华标记需要立即反映） */
async function governAction(action: () => Promise<{ error: Error | null }>, successText: string) {
  governActing.value = true;
  const { error } = await action();
  governActing.value = false;
  if (error) {
    message.error(error.message || '操作失败');
    return;
  }
  message.success(successText);
  loadGovernArticles();
}

function toggleTop(item: WikiArticleVO) {
  const next = item.topFlag !== '1';
  governAction(() => fetchTopWikiArticle(item.id, next), next ? '已置顶' : '已取消置顶');
}

function toggleEssence(item: WikiArticleVO) {
  const next = item.essenceFlag !== '1';
  governAction(() => fetchEssenceWikiArticle(item.id, next), next ? '已设为精华' : '已取消精华');
}

function archive(item: WikiArticleVO) {
  dialog.warning({
    title: '归档文档',
    content: `确定归档《${item.title}》？归档后不可编辑且不再出现在空间列表。`,
    positiveText: '归档',
    negativeText: '取消',
    onPositiveClick: () => {
      governAction(() => fetchArchiveWikiArticle(item.id), '已归档');
    }
  });
}

onMounted(() => {
  loadSpaces();
  loadGovernArticles();
});
</script>

<template>
  <div class="wiki-page">
    <div class="wiki-head">
      <div>
        <h3 class="wiki-head-title">百科管理</h3>
        <p class="wiki-head-desc">空间与目录决定知识结构，内容治理决定首页展示。</p>
      </div>
      <NButton quaternary @click="router.push('/wiki')">返回首页</NButton>
    </div>

    <NEmpty
      v-if="!canManageCategory && !canGovern"
      description="你暂无百科管理权限，请联系系统管理员分配 wiki:category:edit 或 wiki:admin:edit"
      style="padding: 60px 0"
    />

    <NTabs v-else :default-value="defaultTab" type="line" animated>
      <NTabPane v-if="canManageCategory" name="space" tab="空间管理">
        <div class="wiki-panel">
          <div class="wiki-panel-head">
            <span class="wiki-panel-title">空间列表</span>
            <NButton type="primary" size="small" @click="openSpaceModal()">新建空间</NButton>
          </div>
          <NSpin :show="spacesLoading">
            <NEmpty v-if="!spacesLoading && !spaces.length" description="还没有空间" style="padding: 30px 0" />
            <ul v-else class="wiki-full-list">
              <li v-for="space in spaces" :key="space.id" class="wiki-full-row">
                <div class="wiki-full-main">
                  <div class="wiki-full-title">
                    {{ space.name }}
                    <NTag v-if="space.status === '1'" size="small">已停用</NTag>
                  </div>
                  <div class="wiki-full-desc">{{ space.description || '暂无说明' }}</div>
                  <div class="wiki-full-meta">{{ space.articleCount }} 篇已发布文档 · 排序 {{ space.sort }}</div>
                </div>
                <div class="wiki-full-actions">
                  <NButton size="tiny" secondary @click="openSpaceModal(space)">编辑</NButton>
                  <NButton size="tiny" quaternary type="error" @click="confirmDeleteSpace(space)">删除</NButton>
                </div>
              </li>
            </ul>
          </NSpin>
        </div>
      </NTabPane>

      <NTabPane v-if="canManageCategory" name="category" tab="目录管理">
        <div class="wiki-panel">
          <div class="wiki-panel-head">
            <span class="wiki-panel-title">目录树</span>
            <div class="wiki-panel-tools">
              <NSelect
                :value="categorySpaceId"
                :options="spaces.map(item => ({ label: item.name, value: item.id }))"
                placeholder="选择空间"
                style="width: 180px"
                @update:value="changeCategorySpace"
              />
              <NButton size="small" secondary :disabled="!categorySpaceId" @click="openCategoryModal('0')">
                新建一级目录
              </NButton>
            </div>
          </div>
          <NSpin :show="categoryLoading">
            <NEmpty
              v-if="!categoryLoading && !categoryRows.length"
              description="该空间还没有目录"
              style="padding: 30px 0"
            />
            <ul v-else class="wiki-full-list">
              <li v-for="row in categoryRows" :key="row.id" class="wiki-full-row">
                <div class="wiki-full-main">
                  <div class="wiki-full-title" :style="{ paddingLeft: `${row.depth * 18}px` }">
                    <span v-if="row.depth" class="wiki-tree-prefix">└</span>
                    {{ row.name }}
                  </div>
                </div>
                <div class="wiki-full-actions">
                  <NButton size="tiny" quaternary @click="openCategoryModal(row.id)">新增子目录</NButton>
                  <NButton size="tiny" secondary @click="openCategoryModal('0', row)">编辑</NButton>
                  <NButton size="tiny" quaternary type="error" @click="confirmDeleteCategory(row)">删除</NButton>
                </div>
              </li>
            </ul>
          </NSpin>
        </div>
      </NTabPane>

      <NTabPane v-if="canGovern" name="govern" tab="内容治理">
        <div class="wiki-panel">
          <div class="wiki-panel-head">
            <span class="wiki-panel-title">{{ governStatus === 'archived' ? '已归档文档' : '已发布文档' }}</span>
            <div class="wiki-panel-tools">
              <div class="wiki-tabs">
                <span
                  class="wiki-tab"
                  :class="{ active: governStatus === 'published' }"
                  @click="switchGovernStatus('published')"
                >
                  已发布
                </span>
                <span
                  class="wiki-tab"
                  :class="{ active: governStatus === 'archived' }"
                  @click="switchGovernStatus('archived')"
                >
                  已归档
                </span>
              </div>
              <NInput
                v-model:value="governKeyword"
                placeholder="搜索标题或正文"
                clearable
                style="width: 240px"
                @keyup.enter="governSearch"
                @clear="governSearch"
              />
              <NButton size="small" secondary @click="governSearch">搜索</NButton>
            </div>
          </div>
          <NSpin :show="governLoading">
            <NEmpty
              v-if="!governLoading && !governRows.length"
              :description="governStatus === 'archived' ? '没有已归档的文档' : '没有可治理的文档'"
              style="padding: 30px 0"
            />
            <div v-else class="wiki-list">
              <WikiArticleItem
                v-for="item in governRows"
                :key="item.id"
                :article="item"
                show-space
                @open="router.push(`/wiki/article/${item.id}`)"
              >
                <template #actions>
                  <template v-if="item.status === 'archived'">
                    <NButton size="tiny" secondary type="primary" :disabled="governActing" @click="restore(item)">
                      恢复发布
                    </NButton>
                  </template>
                  <template v-else>
                    <NButton size="tiny" secondary :disabled="governActing" @click="toggleTop(item)">
                      {{ item.topFlag === '1' ? '取消置顶' : '置顶' }}
                    </NButton>
                    <NButton size="tiny" secondary :disabled="governActing" @click="toggleEssence(item)">
                      {{ item.essenceFlag === '1' ? '取消精华' : '精华' }}
                    </NButton>
                    <NButton size="tiny" quaternary type="error" :disabled="governActing" @click="archive(item)">
                      归档
                    </NButton>
                  </template>
                </template>
              </WikiArticleItem>
            </div>
          </NSpin>
          <div v-if="governTotal > governPageSize" class="wiki-pager">
            <NPagination
              :page="governPageNum"
              :page-size="governPageSize"
              :item-count="governTotal"
              @update:page="governChangePage"
            />
          </div>
        </div>
      </NTabPane>
    </NTabs>

    <NModal v-model:show="spaceModalShow" preset="card" :title="spaceTitle" style="width: 520px; max-width: 92vw">
      <NForm label-placement="top">
        <NFormItem label="空间名称">
          <NInput v-model:value="spaceForm.name" placeholder="如：公司制度 / 产品手册" :maxlength="50" show-count />
        </NFormItem>
        <NFormItem label="空间说明">
          <NInput
            v-model:value="spaceForm.description"
            type="textarea"
            :rows="2"
            placeholder="一句话说明这个空间放什么内容"
            :maxlength="500"
          />
        </NFormItem>
        <NFormItem label="排序（越小越靠前）">
          <NInputNumber v-model:value="spaceForm.sort" :min="0" :step="1" style="width: 160px" />
        </NFormItem>
        <NFormItem label="状态">
          <NSelect v-model:value="spaceForm.status" :options="spaceStatusOptions" style="width: 160px" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="wiki-modal-footer">
          <NButton @click="spaceModalShow = false">取消</NButton>
          <NButton type="primary" :loading="spaceSaving" @click="saveSpace">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="categoryModalShow" preset="card" :title="categoryTitle" style="width: 520px; max-width: 92vw">
      <NForm label-placement="top">
        <NFormItem label="目录名称">
          <NInput v-model:value="categoryForm.name" placeholder="如：报销流程" :maxlength="50" show-count />
        </NFormItem>
        <NFormItem label="父目录">
          <NSelect v-model:value="categoryForm.parentId" :options="parentOptions" filterable />
        </NFormItem>
        <NFormItem label="排序（越小越靠前）">
          <NInputNumber v-model:value="categoryForm.sort" :min="0" :step="1" style="width: 160px" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="wiki-modal-footer">
          <NButton @click="categoryModalShow = false">取消</NButton>
          <NButton type="primary" :loading="categorySaving" @click="saveCategory">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.wiki-page {
  padding: 16px 20px 40px;
}

.wiki-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.wiki-head-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-head-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-2);
}

.wiki-panel {
  padding-top: 4px;
}

.wiki-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.wiki-panel-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-panel-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wiki-tabs {
  display: flex;
  gap: 4px;
}

.wiki-tab {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.15s;
}

.wiki-tab:hover {
  color: rgb(var(--primary-color));
}

.wiki-tab.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
  font-weight: 600;
}

.wiki-full-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
}

.wiki-full-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.wiki-full-row:last-child {
  border-bottom: none;
}

.wiki-full-main {
  flex: 1;
  min-width: 0;
}

.wiki-full-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-tree-prefix {
  color: var(--text-4);
  margin-right: 2px;
}

.wiki-full-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.wiki-full-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-full-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.wiki-list {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
}

.wiki-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.wiki-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
