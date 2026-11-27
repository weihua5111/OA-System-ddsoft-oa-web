<script setup lang="ts">
/**
 * 文档新建 / 编辑页（同一页面双模式，靠 ?id 区分）。
 *
 * 20261127-chenweihua：
 * 1. 新建默认存草稿（与后端 create 一致），「保存并发布」= 先建后发布，
 *    任何一步失败都停在编辑页并保留已填内容，不跳转；
 * 2. 编辑时空间不可改（后端 update 也忽略 spaceId），只允许在同空间内换目录；
 * 3. 目录选项来自空间目录树扁平化，层级用缩进提示，不引入树形下拉的额外依赖。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDynamicTags, NForm, NFormItem, NInput, NSelect, NSpin, useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  fetchCreateWikiArticle,
  fetchPublishWikiArticle,
  fetchUpdateWikiArticle,
  fetchWikiArticleDetail,
  fetchWikiCategoryTree,
  fetchWikiSpaceList
} from '@/service/api/wiki';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import type { WikiCategoryNode, WikiSpaceVO } from '@/types/api/wiki';
import { flattenCategories } from './shared';

defineOptions({ name: 'WikiEdit' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const articleId = computed(() => String(route.query.id ?? ''));
const isEdit = computed(() => Boolean(articleId.value));

const loading = ref(false);
const saving = ref(false);
const spaceOptions = ref<SelectOption[]>([]);
const spaces = ref<WikiSpaceVO[]>([]);
const categoryOptions = ref<SelectOption[]>([]);
const treeLoading = ref(false);

const form = ref({
  spaceId: '',
  categoryId: '',
  title: '',
  summary: '',
  tags: [] as string[],
  content: ''
});

/** 当前文档状态：已发布时「保存」即生效，不再显示发布按钮（避免重复发布报错） */
const articleStatus = ref<'draft' | 'published' | 'archived'>('draft');
const canPublish = computed(() => articleStatus.value !== 'published' && articleStatus.value !== 'archived');

/** 编辑态的空间名（空间不可改，用只读文本展示，避免用禁用下拉造成可改的错觉） */
const spaceName = computed(() => spaces.value.find(item => item.id === form.value.spaceId)?.name || '');

watch(
  () => [route.query.id, route.query.spaceId, route.query.categoryId],
  () => {
    init();
  },
  { immediate: true }
);

async function init() {
  loading.value = true;
  const { data: spaceList, error: spaceError } = await fetchWikiSpaceList();
  if (spaceError) {
    loading.value = false;
    message.error('知识空间加载失败');
    return;
  }
  spaces.value = spaceList;
  spaceOptions.value = spaceList.map(item => ({ label: item.name, value: item.id }));

  if (isEdit.value) {
    const { data, error } = await fetchWikiArticleDetail(articleId.value, false);
    if (error || !data) {
      loading.value = false;
      message.error('文档不存在或无权访问');
      return;
    }
    form.value = {
      spaceId: data.spaceId,
      categoryId: data.categoryId,
      title: data.title,
      summary: data.summary,
      tags: [...data.tags],
      content: data.content
    };
    articleStatus.value = data.status;
  } else {
    const initialSpace = String(route.query.spaceId ?? '');
    articleStatus.value = 'draft';
    form.value = {
      spaceId: initialSpace || spaceList[0]?.id || '',
      categoryId: String(route.query.categoryId ?? ''),
      title: '',
      summary: '',
      tags: [],
      content: ''
    };
  }
  await loadCategories(form.value.spaceId, form.value.categoryId);
  loading.value = false;
}

/** 目录选项随空间变化；keepCategoryId 仅在初始化时用于回填（用户手动切空间则清空） */
async function loadCategories(spaceId: string, keepCategoryId = '') {
  categoryOptions.value = [];
  form.value.categoryId = '';
  if (!spaceId) return;
  treeLoading.value = true;
  const { data, error } = await fetchWikiCategoryTree(spaceId);
  treeLoading.value = false;
  if (error) {
    message.error('目录加载失败');
    return;
  }
  categoryOptions.value = toOptions(data);
  const exists = keepCategoryId && categoryOptions.value.some(item => item.value === keepCategoryId);
  if (exists) form.value.categoryId = keepCategoryId;
}

function toOptions(nodes: WikiCategoryNode[]): SelectOption[] {
  return flattenCategories(nodes).map(item => ({ label: item.label, value: item.value }));
}

function changeSpace(value: string | number | null) {
  const spaceId = value === null || value === undefined ? '' : String(value);
  form.value.spaceId = spaceId;
  loadCategories(spaceId);
}

/** 纯文本判空：编辑器可能只剩空标签（如 `<p></p>`），不能只看字符串长度 */
function hasText(html: string): boolean {
  return (
    html
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim().length > 0
  );
}

function validate(): boolean {
  if (!form.value.spaceId) {
    message.warning('请选择知识空间');
    return false;
  }
  if (!form.value.categoryId) {
    message.warning('请选择所属目录');
    return false;
  }
  if (!form.value.title.trim()) {
    message.warning('请输入标题');
    return false;
  }
  if (!hasText(form.value.content)) {
    message.warning('请输入正文');
    return false;
  }
  return true;
}

function payload() {
  return {
    spaceId: form.value.spaceId,
    categoryId: form.value.categoryId,
    title: form.value.title.trim(),
    summary: form.value.summary.trim() || undefined,
    content: form.value.content,
    tags: form.value.tags
  };
}

/** 保存：新建 POST / 编辑 PUT；publishAfterSave 时新建后立刻发布 */
async function save(publishAfterSave: boolean) {
  if (saving.value || !validate()) return;
  saving.value = true;
  let id = articleId.value;
  if (isEdit.value) {
    const { error } = await fetchUpdateWikiArticle(id, payload());
    if (error) {
      saving.value = false;
      message.error(error.message || '保存失败');
      return;
    }
  } else {
    const { data, error } = await fetchCreateWikiArticle(payload());
    if (error || !data) {
      saving.value = false;
      message.error(error?.message || '保存失败');
      return;
    }
    id = data;
  }
  if (publishAfterSave) {
    const { error } = await fetchPublishWikiArticle(id);
    if (error) {
      saving.value = false;
      message.error(`已保存为草稿，但发布失败：${error.message || '未知错误'}`);
      router.replace({ path: '/wiki/edit', query: { id } });
      return;
    }
  }
  saving.value = false;
  message.success(publishAfterSave ? '已发布' : '已保存');
  router.replace(`/wiki/article/${id}`);
}

function cancel() {
  router.back();
}
</script>

<template>
  <div class="wiki-page">
    <div class="wiki-edit-head">
      <h3 class="wiki-edit-title">{{ isEdit ? '编辑文档' : '新建文档' }}</h3>
      <div class="wiki-edit-actions">
        <NButton :disabled="saving" @click="cancel">取消</NButton>
        <NButton secondary type="primary" :loading="saving" @click="save(false)">
          {{ articleStatus === 'published' ? '保存' : '保存草稿' }}
        </NButton>
        <NButton v-if="canPublish" type="primary" :loading="saving" @click="save(true)">发布</NButton>
      </div>
    </div>

    <NSpin :show="loading">
      <NForm label-placement="top" class="wiki-edit-form">
        <div class="wiki-edit-row">
          <NFormItem label="知识空间" class="wiki-edit-col">
            <NInput v-if="isEdit" :value="spaceName || '—'" disabled />
            <NSelect
              v-else
              :value="form.spaceId"
              :options="spaceOptions"
              placeholder="选择知识空间"
              @update:value="changeSpace"
            />
          </NFormItem>
          <NFormItem label="所属目录" class="wiki-edit-col">
            <NSelect
              v-model:value="form.categoryId"
              :options="categoryOptions"
              :loading="treeLoading"
              placeholder="选择目录"
              filterable
            />
          </NFormItem>
        </div>

        <NFormItem label="标题">
          <NInput v-model:value="form.title" placeholder="一句话说清这篇文档讲什么" :maxlength="200" show-count />
        </NFormItem>

        <NFormItem label="摘要（留空自动截取正文）">
          <NInput
            v-model:value="form.summary"
            type="textarea"
            :rows="2"
            placeholder="可选，列表卡片展示用"
            :maxlength="500"
            show-count
          />
        </NFormItem>

        <NFormItem label="标签（最多 5 个，回车添加）">
          <NDynamicTags v-model:value="form.tags" :max="5" />
        </NFormItem>

        <NFormItem label="正文">
          <RichTextEditor v-model="form.content" :height="420" placeholder="开始写文档…" />
        </NFormItem>
      </NForm>
    </NSpin>
  </div>
</template>

<style scoped>
.wiki-page {
  padding: 16px 20px 40px;
  max-width: 1080px;
}

.wiki-edit-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.wiki-edit-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-edit-actions {
  display: flex;
  gap: 8px;
}

.wiki-edit-form {
  padding: 20px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
}

.wiki-edit-row {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.wiki-edit-col {
  flex: 1;
  min-width: 240px;
}
</style>
