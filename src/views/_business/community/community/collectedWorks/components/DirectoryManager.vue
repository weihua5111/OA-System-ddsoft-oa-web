<script setup lang="ts">
/**
 * 作品目录管理组件
 * 支持章节的增删改、排序、拖拽
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import {
  fetchWorkChapterCreate,
  fetchWorkChapterDelete,
  fetchWorkChapterList,
  fetchWorkChapterUpdate
} from '@/service/api/community';
import type {
  CommunityCollectedWorkChapter,
  CommunityCollectedWorkChapterCreateDTO
} from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出 fetchWorkChapterSave（创建/更新分离），
// 视图内按是否带 id 分流到既有 create/update，保持保存语义不变。
type ChapterForm = Partial<CommunityCollectedWorkChapterCreateDTO> & {
  id?: string | number;
  workId?: string | number;
  title: string;
};

async function fetchWorkChapterSave(form: ChapterForm, fallbackWorkId: string | number) {
  const workId = form.workId ?? fallbackWorkId;
  if (form.id !== undefined && form.id !== null) {
    return fetchWorkChapterUpdate(workId, form.id, { ...form });
  }
  return fetchWorkChapterCreate(workId, { ...form });
}

const props = withDefaults(defineProps<Props>(), {
  readonly: false
});

const emit = defineEmits<{
  (e: 'chapter-click', chapter: CommunityCollectedWorkChapter): void;
  (e: 'chapter-update', chapter: CommunityCollectedWorkChapter): void;
  (e: 'refresh'): void;
}>();

defineOptions({ name: 'DirectoryManager' });

interface Props {
  workId: string | number;
  readonly?: boolean;
}

const loading = ref(false);
const chapters = ref<CommunityCollectedWorkChapter[]>([]);
const dialogVisible = ref(false);
const submitting = ref(false);
const editingChapter = ref<CommunityCollectedWorkChapter | null>(null);

const chapterForm = ref<ChapterForm>({
  title: '',
  content: '',
  sortOrder: 0,
  isFree: '1',
  status: 'published'
});

const chaptersGrouped = computed(() => {
  const published: CommunityCollectedWorkChapter[] = [];
  const drafts: CommunityCollectedWorkChapter[] = [];
  chapters.value.forEach(ch => {
    if (ch.status === 'published') {
      published.push(ch);
    } else {
      drafts.push(ch);
    }
  });
  return { published, drafts };
});

async function loadChapters() {
  if (!props.workId) return;
  loading.value = true;
  try {
    const { data } = await fetchWorkChapterList(props.workId);
    const list = (data?.list ?? []) as CommunityCollectedWorkChapter[];
    chapters.value = list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  } finally {
    loading.value = false;
  }
}

function openAddDialog() {
  editingChapter.value = null;
  chapterForm.value = {
    workId: Number(props.workId),
    title: '',
    content: '',
    sortOrder: chapters.value.length,
    isFree: '1',
    status: 'published'
  };
  dialogVisible.value = true;
}

function openEditDialog(chapter: CommunityCollectedWorkChapter) {
  if (props.readonly) return;
  editingChapter.value = chapter;
  chapterForm.value = {
    id: chapter.id,
    workId: Number(props.workId),
    title: chapter.title || '',
    content: chapter.content || '',
    sortOrder: chapter.sortOrder || 0,
    isFree: chapter.isFree || '1',
    status: chapter.status || 'published'
  };
  dialogVisible.value = true;
}

function handleChapterClick(chapter: CommunityCollectedWorkChapter) {
  emit('chapter-click', chapter);
}

async function handleSaveChapter() {
  if (!chapterForm.value.title?.trim()) {
    window.$message.warning('请输入章节标题');
    return;
  }
  submitting.value = true;
  try {
    await fetchWorkChapterSave(chapterForm.value, props.workId);
    window.$message.success(editingChapter.value ? '章节更新成功' : '章节创建成功');
    dialogVisible.value = false;
    await loadChapters();
    emit('refresh');
  } catch {
    window.$message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

async function handleDeleteChapter(chapter: CommunityCollectedWorkChapter, e: Event) {
  e.stopPropagation();
  if (props.readonly) return;

  window.$dialog?.warning({
    title: '确认删除',
    content: `确定要删除章节《${chapter.title}》吗？删除后无法恢复。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchWorkChapterDelete(props.workId, chapter.id);
        window.$message.success('删除成功');
        chapters.value = chapters.value.filter(c => c.id !== chapter.id);
        emit('refresh');
      } catch {
        window.$message.error('删除失败');
      }
    }
  });
}

function moveChapter(index: number, direction: 'up' | 'down') {
  const newIndex = direction === 'up' ? index - 1 : index + 1;
  if (newIndex < 0 || newIndex >= chapters.value.length) return;

  const temp = chapters.value[index];
  chapters.value[index] = chapters.value[newIndex];
  chapters.value[newIndex] = temp;
}

function formatWordCount(count?: number): string {
  if (!count) return '0';
  return count.toLocaleString(getLocale());
}

defineExpose({
  loadChapters
});
</script>

<template>
  <div class="directory-manager">
    <!-- 头部操作栏 -->
    <div class="directory-header">
      <span class="chapter-count">共 {{ chapters.length }} 章</span>
      <NButton v-if="!readonly" type="primary" size="small" @click="openAddDialog">
        <template #icon>
          <icon-park-outline-plus />
        </template>
        添加章节
      </NButton>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="directory-loading">
      <NSpin size="small" />
      <span>加载中...</span>
    </div>

    <!-- 空状态 -->
    <div v-else-if="chapters.length === 0" class="directory-empty">
      <icon-park-outline-book-one class="empty-icon" />
      <p>暂无章节</p>
      <NButton v-if="!readonly" type="primary" size="small" @click="openAddDialog">添加第一章</NButton>
    </div>

    <!-- 章节列表 -->
    <div v-else class="chapter-list">
      <!-- 已发布章节 -->
      <template v-if="chaptersGrouped.published.length > 0">
        <div class="chapter-group-title">
          <icon-park-outline-check-circle />
          已发布 ({{ chaptersGrouped.published.length }})
        </div>
        <div
          v-for="(chapter, index) in chaptersGrouped.published"
          :key="chapter.id"
          class="chapter-item"
          role="button"
          tabindex="0"
          @click="handleChapterClick(chapter)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="chapter-left">
            <span class="chapter-number">{{ index + 1 }}</span>
            <div class="chapter-info">
              <span class="chapter-title">{{ chapter.title }}</span>
              <span class="chapter-meta">
                {{ formatWordCount(chapter.wordCount) }}字
                <NTag v-if="chapter.isFree === '1'" type="success" size="small">免费</NTag>
                <NTag v-else type="warning" size="small">付费</NTag>
              </span>
            </div>
          </div>
          <div v-if="!readonly" class="chapter-actions">
            <NSpace>
              <NButton
                text
                size="tiny"
                :disabled="index === 0"
                @click.stop="moveChapter(chaptersGrouped.published.indexOf(chapter), 'up')"
              >
                <icon-park-outline-up />
              </NButton>
              <NButton
                text
                size="tiny"
                :disabled="index === chaptersGrouped.published.length - 1"
                @click.stop="moveChapter(chaptersGrouped.published.indexOf(chapter), 'down')"
              >
                <icon-park-outline-down />
              </NButton>
              <NButton text size="tiny" type="primary" @click.stop="openEditDialog(chapter)">
                <icon-park-outline-edit-one />
              </NButton>
              <NButton text size="tiny" type="error" @click.stop="handleDeleteChapter(chapter, $event)">
                <icon-park-outline-delete />
              </NButton>
            </NSpace>
          </div>
        </div>
      </template>

      <!-- 草稿章节 -->
      <template v-if="chaptersGrouped.drafts.length > 0">
        <div class="chapter-group-title draft">
          <icon-park-outline-edit-two />
          草稿 ({{ chaptersGrouped.drafts.length }})
        </div>
        <div
          v-for="(chapter, index) in chaptersGrouped.drafts"
          :key="chapter.id"
          class="chapter-item draft"
          role="button"
          tabindex="0"
          @click="handleChapterClick(chapter)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="chapter-left">
            <span class="chapter-number">{{ chaptersGrouped.published.length + index + 1 }}</span>
            <div class="chapter-info">
              <span class="chapter-title">{{ chapter.title }}</span>
              <span class="chapter-meta">
                {{ formatWordCount(chapter.wordCount) }}字
                <NTag type="default" size="small">草稿</NTag>
              </span>
            </div>
          </div>
          <div v-if="!readonly" class="chapter-actions">
            <NButton text size="tiny" type="primary" @click.stop="openEditDialog(chapter)">
              <icon-park-outline-edit-one />
            </NButton>
            <NButton text size="tiny" type="error" @click.stop="handleDeleteChapter(chapter, $event)">
              <icon-park-outline-delete />
            </NButton>
          </div>
        </div>
      </template>
    </div>

    <!-- 章节编辑弹窗 -->
    <NModal
      v-model:show="dialogVisible"
      preset="card"
      :title="editingChapter ? '编辑章节' : '添加章节'"
      style="max-width: 700px; width: 95vw"
      :bordered="false"
    >
      <NForm :model="chapterForm" label-placement="top">
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="章节标题" required>
              <NInput v-model:value="chapterForm.title" placeholder="请输入章节标题" maxlength="200" show-count />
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
          <NGi>
            <NFormItem label="排序序号">
              <NInputNumber v-model:value="chapterForm.sortOrder" :min="0" :max="9999" />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem label="章节内容">
              <NInput v-model:value="chapterForm.content" type="textarea" placeholder="请输入章节内容..." :rows="10" />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="dialogVisible = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSaveChapter">保存章节</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.directory-manager {
  background: var(--n-color);
  border-radius: 8px;
}

.directory-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.chapter-count {
  font-size: 14px;
  color: var(--n-text-color-3);
}

.directory-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px;
  color: var(--n-text-color-3);
}

.directory-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 8px;
  opacity: 0.4;
}

.chapter-list {
  max-height: 500px;
  overflow-y: auto;
}

.chapter-group-title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 12px;
  color: var(--n-text-color-3);
  background: var(--n-color-target);
}

.chapter-group-title.draft {
  color: var(--n-warning-color);
}

.chapter-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-bottom: 1px solid var(--n-border-color);
}

.chapter-item:hover {
  background: var(--n-color-hover);
}

.chapter-item.draft {
  opacity: 0.7;
}

.chapter-item:last-child {
  border-bottom: none;
}

.chapter-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.chapter-number {
  width: 24px;
  height: 24px;
  background: var(--n-color-target);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 500;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}

.chapter-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chapter-title {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.chapter-actions {
  flex-shrink: 0;
  margin-left: 8px;
}
</style>
