<script setup lang="ts">
/**
 * 文集/作品集编辑器
 * 支持：创建作品 + 章节管理
 * @author chenweihua
 */
import { ref, reactive, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchWorkSave, fetchWorkDetail, fetchWorkChapterList, fetchWorkChapterSave, fetchWorkChapterDelete } from '@/service/api/community';
import type { CommunityCollectedWork, CommunityCollectedWorkChapter, CommunityCollectedWorkChapterCreateDTO } from '@/service/api/community/types';

defineOptions({ name: 'CommunityCollectedWorkEditor' });

const route = useRoute();
const router = useRouter();

const workId = route.params.id as string | undefined;
const isEdit = !!workId;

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

const workForm = reactive({
  id: workId || undefined,
  title: '',
  coverImage: '',
  description: '',
  category: '',
  tags: [] as string[],
  status: 'draft' as string,
  isPublic: '1' as string
});

const tagInput = ref('');
const workRules = {
  title: { required: true, message: '请输入作品标题', trigger: 'blur' }
};

// 章节表单
const chapters = ref<CommunityCollectedWorkChapter[]>([]);
const chapterLoading = ref(false);
const chapterDialogVisible = ref(false);
const chapterForm = reactive<CommunityCollectedWorkChapterCreateDTO>({
  workId: undefined as any,
  title: '',
  content: '',
  isFree: '1',
  status: 'published'
});
const chapterEditId = ref<string | number | undefined>(undefined);

async function loadWork() {
  if (!workId) return;
  try {
    const res = await fetchWorkDetail(workId);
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
    const res = await fetchWorkChapterList(workId);
    chapters.value = res.list;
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
    const id = await fetchWorkSave(workForm as any);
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
  if (!workForm.tags.includes(tagInput.value.trim())) {
    workForm.tags.push(tagInput.value.trim());
  }
  tagInput.value = '';
}

function handleRemoveTag(index: number) {
  workForm.tags.splice(index, 1);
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
  if (!chapterForm.content.trim()) {
    window.$message.warning('请输入章节内容');
    return;
  }
  chapterSubmitting.value = true;
  try {
    chapterForm.workId = Number(workId);
    await fetchWorkChapterSave(chapterForm as any);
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
  window.$dialog.warning({
    title: '确认删除',
    content: `确定要删除章节《${chapter.title}》吗？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchWorkChapterDelete(chapter.id);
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
    <n-card title="作品信息" class="work-card">
      <n-form :model="workForm" :rules="workRules" label-placement="top">
        <n-grid :cols="2" :x-gap="16">
          <!-- 标题 -->
          <n-gi :span="2">
            <n-form-item label="作品标题" path="title">
              <n-input
                v-model:value="workForm.title"
                placeholder="请输入作品标题（必填）"
                maxlength="200"
                show-count
              />
            </n-form-item>
          </n-gi>

          <!-- 分类 -->
          <n-gi>
            <n-form-item label="作品分类" path="category">
              <n-select
                v-model:value="workForm.category"
                placeholder="选择分类"
                :options="categories"
                clearable
              />
            </n-form-item>
          </n-gi>

          <!-- 状态 -->
          <n-gi>
            <n-form-item label="发布状态" path="status">
              <n-select
                v-model:value="workForm.status"
                :options="[
                  { label: '草稿', value: 'draft' },
                  { label: '已发布', value: 'published' }
                ]"
              />
            </n-form-item>
          </n-gi>

          <!-- 简介 -->
          <n-gi :span="2">
            <n-form-item label="作品简介" path="description">
              <n-input
                v-model:value="workForm.description"
                type="textarea"
                placeholder="请输入作品简介..."
                :rows="3"
                maxlength="1000"
                show-count
              />
            </n-form-item>
          </n-gi>

          <!-- 封面图 -->
          <n-gi :span="2">
            <n-form-item label="封面图片URL" path="coverImage">
              <n-input
                v-model:value="workForm.coverImage"
                placeholder="输入封面图片URL（可选）"
              />
              <div v-if="workForm.coverImage" class="cover-preview">
                <n-image :src="workForm.coverImage" width="120" height="160" object-fit="cover" />
              </div>
            </n-form-item>
          </n-gi>

          <!-- 标签 -->
          <n-gi :span="2">
            <n-form-item label="标签">
              <n-space>
                <n-tag
                  v-for="(tag, index) in workForm.tags"
                  :key="index"
                  closable
                  @close="handleRemoveTag(index)"
                >
                  {{ tag }}
                </n-tag>
              </n-space>
              <n-input-group style="margin-top: 8px; max-width: 300px;">
                <n-input v-model:value="tagInput" placeholder="输入标签后回车添加" @keyup.enter="handleAddTag" />
                <n-button type="primary" @click="handleAddTag">添加</n-button>
              </n-input-group>
            </n-form-item>
          </n-gi>
        </n-grid>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button @click="handleCancel">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="handleSaveWork">
            {{ isEdit ? '保存作品' : '创建作品' }}
          </n-button>
        </n-space>
      </template>
    </n-card>

    <!-- 章节管理（仅编辑模式可见） -->
    <n-card v-if="isEdit" title="章节管理" class="chapter-card">
      <template #header-extra>
        <n-button type="primary" size="small" @click="openChapterDialog()">
          <template #icon><icon-park-outline-plus /></template>
          添加章节
        </n-button>
      </template>

      <n-spin :show="chapterLoading">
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
                <n-tag v-if="chapter.isFree === '1'" type="success" size="small">免费</n-tag>
                <n-tag v-else type="warning" size="small">付费</n-tag>
                <n-tag v-if="chapter.status === 'published'" type="info" size="small">已发布</n-tag>
                <n-tag v-else type="default" size="small">草稿</n-tag>
              </span>
            </div>
            <div class="chapter-actions">
              <n-button text size="small" type="primary" @click="openChapterDialog(chapter)">
                <icon-park-outline-edit-one /> 编辑
              </n-button>
              <n-button text size="small" type="error" @click="handleDeleteChapter(chapter, $event)">
                <icon-park-outline-delete /> 删除
              </n-button>
            </div>
          </div>
        </div>
      </n-spin>
    </n-card>

    <!-- 章节编辑弹窗 -->
    <n-modal v-model:show="chapterDialogVisible" preset="card" :title="chapterEditId ? '编辑章节' : '添加章节'" style="max-width: 800px; width: 90vw;" :bordered="false">
      <n-form :model="chapterForm" label-placement="top">
        <n-grid :cols="3" :x-gap="12">
          <n-gi :span="2">
            <n-form-item label="章节标题" path="title">
              <n-input v-model:value="chapterForm.title" placeholder="请输入章节标题" maxlength="200" />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="是否免费">
              <n-select
                v-model:value="chapterForm.isFree"
                :options="[
                  { label: '免费试读', value: '1' },
                  { label: '付费章节', value: '0' }
                ]"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="发布状态">
              <n-select
                v-model:value="chapterForm.status"
                :options="[
                  { label: '已发布', value: 'published' },
                  { label: '草稿', value: 'draft' }
                ]"
              />
            </n-form-item>
          </n-gi>
          <n-gi :span="3">
            <n-form-item label="章节内容" path="content">
              <n-input
                v-model:value="chapterForm.content"
                type="textarea"
                placeholder="请输入章节内容..."
                :rows="12"
              />
            </n-form-item>
          </n-gi>
        </n-grid>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button @click="chapterDialogVisible = false">取消</n-button>
          <n-button type="primary" :loading="chapterSubmitting" @click="handleSaveChapter">
            保存章节
          </n-button>
        </n-space>
      </template>
    </n-modal>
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
