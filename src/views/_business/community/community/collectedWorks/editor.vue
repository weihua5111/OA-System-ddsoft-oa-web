<script setup lang="ts">
/**
 * 文集/作品集编辑器
 * 支持：创建作品 + 章节管理
 * @author chenweihua
 */
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  fetchWorkChapterCreate,
  fetchWorkChapterDelete,
  fetchWorkChapterList,
  fetchWorkChapterUpdate,
  fetchWorkCreate,
  fetchWorkDetail,
  fetchWorkUpdate
} from '@/service/api/community';
import type {
  CommunityCollectedWork,
  CommunityCollectedWorkChapter,
  CommunityCollectedWorkChapterCreateDTO,
  CommunityCollectedWorkCreateDTO
} from '@/service/api/community/types';

// 20261226 p04：service 层未导出 fetchWorkSave / fetchWorkChapterSave（创建与更新分离），
// 视图内按 id 分流到既有 create/update，保持保存与跳转语义不变。
type WorkForm = CommunityCollectedWorkCreateDTO & { id?: string | number };
type ChapterForm = Partial<CommunityCollectedWorkChapterCreateDTO> & {
  id?: string | number;
  workId?: string | number;
  title: string;
};

async function fetchWorkSave(form: WorkForm) {
  if (form.id !== undefined && form.id !== null && form.id !== '') {
    const { error } = await fetchWorkUpdate(form.id, { ...form });
    if (error) throw error;
    return form.id;
  }
  const { data, error } = await fetchWorkCreate({ ...form });
  if (error || data === null) throw error ?? new Error('作品保存失败');
  return data;
}

async function fetchWorkChapterSave(form: ChapterForm, fallbackWorkId: string | number) {
  const workId = form.workId ?? fallbackWorkId;
  if (form.id !== undefined && form.id !== null) {
    return fetchWorkChapterUpdate(workId, form.id, { ...form });
  }
  return fetchWorkChapterCreate(workId, { ...form });
}

defineOptions({ name: 'CommunityCollectedWorkEditor' });

const route = useRoute();
const router = useRouter();

const workId = route.params.id as string | undefined;
const isEdit = Boolean(workId);

const submitting = ref(false);
const chapterSubmitting = ref(false);

// 作品表单
const categories = [
  { label: '小说', value: '小说' },
  { label: '散文', value: '散文' },
  { label: '诗歌', value: '诗歌' },
  { label: '技术文档', value: '技术文档' },
  { label: '其他', value: '其他' }
];

const workForm = reactive<WorkForm>({
  id: workId || undefined,
  title: '',
  coverImage: '',
  description: '',
  category: '',
  tags: [],
  status: 'draft',
  isPublic: '1'
});

const tagInput = ref('');
const workRules = {
  title: { required: true, message: '请输入作品标题', trigger: 'blur' }
};

// 章节表单
const chapters = ref<CommunityCollectedWorkChapter[]>([]);
const chapterLoading = ref(false);
const chapterDialogVisible = ref(false);
const chapterForm = reactive<ChapterForm>({
  title: '',
  content: '',
  isFree: '1',
  status: 'published'
});
const chapterEditId = ref<string | number | undefined>(undefined);

async function loadWork() {
  if (!workId) return;
  try {
    const { data, error } = await fetchWorkDetail(workId);
    if (error || !data) throw error ?? new Error('加载作品失败');
    const res = data;
    workForm.id = res.id;
    workForm.title = res.title || '';
    workForm.coverImage = res.coverImage || '';
    workForm.description = res.description || '';
    workForm.category = res.category || '';
    workForm.status = res.status || 'draft';
    workForm.isPublic = res.isPublic || '1';
    if (res.tags) {
      try {
        workForm.tags = JSON.parse(res.tags);
      } catch {
        workForm.tags = [];
      }
    }
  } catch {
    window.$message.error('加载作品失败');
  }
}

async function loadChapters() {
  if (!workId) return;
  chapterLoading.value = true;
  try {
    const { data } = await fetchWorkChapterList(workId);
    chapters.value = (data?.list ?? []) as CommunityCollectedWorkChapter[];
  } finally {
    chapterLoading.value = false;
  }
}

async function handleSaveWork() {
  if (!workForm.title.trim()) {
    window.$message.warning('请输入作品标题');
    return;
  }
  submitting.value = true;
  try {
    const id = await fetchWorkSave(workForm);
    if (!isEdit) {
      // 创建后跳转到编辑页
      router.replace(`/community/collectedWorks/editor/${id}`);
    } else {
      window.$message.success('保存成功');
    }
  } catch {
    window.$message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

function handleAddTag() {
  if (!tagInput.value.trim()) return;
  if (!workForm.tags) workForm.tags = [];
  if (!workForm.tags.includes(tagInput.value.trim())) {
    workForm.tags.push(tagInput.value.trim());
  }
  tagInput.value = '';
}

function handleRemoveTag(index: number) {
  workForm.tags?.splice(index, 1);
}

function openChapterDialog(chapter?: CommunityCollectedWorkChapter) {
  if (chapter) {
    chapterEditId.value = chapter.id;
    chapterForm.workId = workId || '';
    chapterForm.title = chapter.title || '';
    chapterForm.content = chapter.content || '';
    chapterForm.isFree = chapter.isFree || '1';
    chapterForm.status = chapter.status || 'published';
  } else {
    chapterEditId.value = undefined;
    chapterForm.workId = workId || '';
    chapterForm.title = '';
    chapterForm.content = '';
    chapterForm.isFree = '1';
    chapterForm.status = 'published';
  }
  chapterDialogVisible.value = true;
}

async function handleSaveChapter() {
  if (!workId) {
    window.$message.warning('请先保存作品后再添加章节');
    return;
  }
  if (!chapterForm.title.trim()) {
    window.$message.warning('请输入章节标题');
    return;
  }
  if (!(chapterForm.content ?? '').trim()) {
    window.$message.warning('请输入章节内容');
    return;
  }
  chapterSubmitting.value = true;
  try {
    chapterForm.workId = Number(workId);
    await fetchWorkChapterSave(chapterForm, workId);
    window.$message.success(chapterEditId.value ? '章节更新成功' : '章节创建成功');
    chapterDialogVisible.value = false;
    await loadChapters();
  } catch {
    window.$message.error('保存章节失败');
  } finally {
    chapterSubmitting.value = false;
  }
}

async function handleDeleteChapter(chapter: CommunityCollectedWorkChapter, e: Event) {
  e.stopPropagation();
  if (!workId) return;
  window.$dialog?.warning({
    title: '确认删除',
    content: `确定要删除章节《${chapter.title}》吗？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchWorkChapterDelete(workId, chapter.id);
        window.$message.success('删除成功');
        chapters.value = chapters.value.filter(c => c.id !== chapter.id);
      } catch {
        window.$message.error('删除失败');
      }
    }
  });
}

function handleCancel() {
  router.back();
}

onMounted(async () => {
  if (isEdit) {
    await loadWork();
    await loadChapters();
  }
});
</script>

<template>
  <div class="work-editor">
    <!-- 作品信息编辑 -->
    <NCard title="作品信息" class="work-card">
      <NForm :model="workForm" :rules="workRules" label-placement="top">
        <NGrid :cols="2" :x-gap="16">
          <!-- 标题 -->
          <NGi :span="2">
            <NFormItem label="作品标题" path="title">
              <NInput v-model:value="workForm.title" placeholder="请输入作品标题（必填）" maxlength="200" show-count />
            </NFormItem>
          </NGi>

          <!-- 分类 -->
          <NGi>
            <NFormItem label="作品分类" path="category">
              <NSelect v-model:value="workForm.category" placeholder="选择分类" :options="categories" clearable />
            </NFormItem>
          </NGi>

          <!-- 状态 -->
          <NGi>
            <NFormItem label="发布状态" path="status">
              <NSelect
                v-model:value="workForm.status"
                :options="[
                  { label: '草稿', value: 'draft' },
                  { label: '已发布', value: 'published' }
                ]"
              />
            </NFormItem>
          </NGi>

          <!-- 简介 -->
          <NGi :span="2">
            <NFormItem label="作品简介" path="description">
              <NInput
                v-model:value="workForm.description"
                type="textarea"
                placeholder="请输入作品简介..."
                :rows="3"
                maxlength="1000"
                show-count
              />
            </NFormItem>
          </NGi>

          <!-- 封面图 -->
          <NGi :span="2">
            <NFormItem label="封面图片URL" path="coverImage">
              <NInput v-model:value="workForm.coverImage" placeholder="输入封面图片URL（可选）" />
              <div v-if="workForm.coverImage" class="cover-preview">
                <NImage :src="workForm.coverImage" width="120" height="160" object-fit="cover" />
              </div>
            </NFormItem>
          </NGi>

          <!-- 标签 -->
          <NGi :span="2">
            <NFormItem label="标签">
              <NSpace>
                <NTag v-for="(tag, index) in workForm.tags" :key="index" closable @close="handleRemoveTag(index)">
                  {{ tag }}
                </NTag>
              </NSpace>
              <NInputGroup style="margin-top: 8px; max-width: 300px">
                <NInput v-model:value="tagInput" placeholder="输入标签后回车添加" @keyup.enter="handleAddTag" />
                <NButton type="primary" @click="handleAddTag">添加</NButton>
              </NInputGroup>
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSaveWork">
            {{ isEdit ? '保存作品' : '创建作品' }}
          </NButton>
        </NSpace>
      </template>
    </NCard>

    <!-- 章节管理（仅编辑模式可见） -->
    <NCard v-if="isEdit" title="章节管理" class="chapter-card">
      <template #header-extra>
        <NButton type="primary" size="small" @click="openChapterDialog()">
          <template #icon><icon-park-outline-plus /></template>
          添加章节
        </NButton>
      </template>

      <NSpin :show="chapterLoading">
        <div v-if="chapters.length === 0 && !chapterLoading" class="empty-chapters">
          <icon-park-outline-book-one class="empty-icon" />
          <p>暂无章节，点击上方按钮添加第一章</p>
        </div>

        <div v-else class="chapter-list">
          <div v-for="(chapter, index) in chapters" :key="chapter.id" class="chapter-item">
            <span class="chapter-no">{{ index + 1 }}</span>
            <div class="chapter-info">
              <span class="chapter-title">{{ chapter.title }}</span>
              <span class="chapter-meta">
                {{ chapter.wordCount || 0 }}字
                <NTag v-if="chapter.isFree === '1'" type="success" size="small">免费</NTag>
                <NTag v-else type="warning" size="small">付费</NTag>
                <NTag v-if="chapter.status === 'published'" type="info" size="small">已发布</NTag>
                <NTag v-else type="default" size="small">草稿</NTag>
              </span>
            </div>
            <div class="chapter-actions">
              <NButton text size="small" type="primary" @click="openChapterDialog(chapter)">
                <icon-park-outline-edit-one />
                编辑
              </NButton>
              <NButton text size="small" type="error" @click="handleDeleteChapter(chapter, $event)">
                <icon-park-outline-delete />
                删除
              </NButton>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>

    <!-- 章节编辑弹窗 -->
    <NModal
      v-model:show="chapterDialogVisible"
      preset="card"
      :title="chapterEditId ? '编辑章节' : '添加章节'"
      style="max-width: 800px; width: 90vw"
      :bordered="false"
    >
      <NForm :model="chapterForm" label-placement="top">
        <NGrid :cols="3" :x-gap="12">
          <NGi :span="2">
            <NFormItem label="章节标题" path="title">
              <NInput v-model:value="chapterForm.title" placeholder="请输入章节标题" maxlength="200" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="是否免费">
              <NSelect
                v-model:value="chapterForm.isFree"
                :options="[
                  { label: '免费试读', value: '1' },
                  { label: '付费章节', value: '0' }
                ]"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="发布状态">
              <NSelect
                v-model:value="chapterForm.status"
                :options="[
                  { label: '已发布', value: 'published' },
                  { label: '草稿', value: 'draft' }
                ]"
              />
            </NFormItem>
          </NGi>
          <NGi :span="3">
            <NFormItem label="章节内容" path="content">
              <NInput v-model:value="chapterForm.content" type="textarea" placeholder="请输入章节内容..." :rows="12" />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="chapterDialogVisible = false">取消</NButton>
          <NButton type="primary" :loading="chapterSubmitting" @click="handleSaveChapter">保存章节</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.work-editor {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.work-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.chapter-card {
  border-radius: 12px;
}

.cover-preview {
  margin-top: 8px;
  border-radius: 6px;
  overflow: hidden;
  display: inline-block;
}

.empty-chapters {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
  opacity: 0.4;
}

.chapter-list {
  display: flex;
  flex-direction: column;
}

.chapter-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--n-border-color);
  transition: background-color 0.2s;
}

.chapter-item:last-child {
  border-bottom: none;
}

.chapter-item:hover {
  background-color: var(--n-color-hover);
}

.chapter-no {
  width: 28px;
  height: 28px;
  background: var(--n-color-target);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}

.chapter-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chapter-title {
  font-size: 14px;
  font-weight: 500;
}

.chapter-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.chapter-actions {
  display: flex;
  gap: 8px;
}
</style>
