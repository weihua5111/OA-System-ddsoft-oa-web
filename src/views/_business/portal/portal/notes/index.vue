<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createNote,
  deleteNote,
  fetchNoteDetail,
  fetchNoteList,
  fetchNoteRecycleBin,
  fetchStarNotes,
  fetchTopNotes,
  restoreNote,
  searchNotes,
  toggleNoteStar,
  toggleNoteTop,
  updateNote
} from '@/service/api/notes';
import type { Note } from '@/types/api/note';
import NoteEditor from './modules/note-editor.vue';
import NoteShareModal from './modules/note-share-modal.vue';
import NoteRecordsModal from './modules/note-records-modal.vue';

const message = useMessage();

const loading = ref(false);
const noteList = ref<Note[]>([]);
const activeTab = ref('all');
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});
const searchKeyword = ref('');

// 当前用户ID（实际应从用户状态获取）
const currentUserId = 'admin';

const editorVisible = ref(false);
const currentNote = ref<Note | null>(null);
const isCreating = ref(false);

const shareModalVisible = ref(false);
const recordsModalVisible = ref(false);
const shareNoteId = ref<number | null>(null);
const recordsNoteId = ref<number | null>(null);

onMounted(() => {
  loadData();
});

async function loadData() {
  loading.value = true;
  try {
    let data: Note[] = [];

    switch (activeTab.value) {
      case 'top':
        data = await fetchTopNotes(currentUserId);
        break;
      case 'star':
        data = await fetchStarNotes(currentUserId);
        break;
      case 'search':
        if (searchKeyword.value.trim()) {
          data = await searchNotes(currentUserId, searchKeyword.value.trim());
        } else {
          data = [];
        }
        break;
      case 'trash':
        data = await fetchNoteRecycleBin();
        break;
      default:
        data = await fetchNoteList({
          userId: currentUserId,
          page: pagination.page,
          pageSize: pagination.pageSize
        });
    }

    // 兼容旧字段映射
    noteList.value = data.map(note => ({
      ...note,
      noteTitle: note.noteTitle || note.title,
      noteContent: note.noteContent || note.content,
      isPinned: note.isPinned ?? note.isTop === 1,
      isFavorite: note.isFavorite ?? note.isStar === 1
    }));
    pagination.total = data.length;
  } catch {
    message.error('加载笔记失败');
  } finally {
    loading.value = false;
  }
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
  pagination.page = 1;
  loadData();
}

async function handleSearch() {
  activeTab.value = 'search';
  await loadData();
}

function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handleCreate() {
  currentNote.value = null;
  isCreating.value = true;
  editorVisible.value = true;
}

async function handleEdit(row: Note) {
  try {
    const detail = await fetchNoteDetail(row.id!, currentUserId);
    currentNote.value = {
      ...detail,
      noteTitle: detail.noteTitle || detail.title,
      noteContent: detail.noteContent || detail.content
    };
    isCreating.value = false;
    editorVisible.value = true;
  } catch {
    message.error('加载笔记详情失败');
  }
}

async function handleDelete(row: Note) {
  try {
    await deleteNote(row.id!, currentUserId);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

async function handleRecover(row: Note) {
  try {
    await restoreNote(row.id!, currentUserId);
    message.success('恢复成功');
    loadData();
  } catch {
    message.error('恢复失败');
  }
}

async function handleToggleTop(row: Note) {
  try {
    await toggleNoteTop(row.id!, currentUserId);
    message.success(row.isTop === 1 ? '已取消置顶' : '已置顶');
    loadData();
  } catch {
    message.error('操作失败');
  }
}

async function handleToggleStar(row: Note) {
  try {
    await toggleNoteStar(row.id!, currentUserId);
    message.success(row.isStar === 1 ? '已取消星标' : '已添加星标');
    loadData();
  } catch {
    message.error('操作失败');
  }
}

function handleShare(row: Note) {
  shareNoteId.value = row.id ?? null;
  shareModalVisible.value = true;
}

function handleLogs(row: Note) {
  recordsNoteId.value = row.id ?? null;
  recordsModalVisible.value = true;
}

async function handleSaveNote(data: { title: string; content: string; labels: string[] }) {
  try {
    if (isCreating.value) {
      await createNote({
        title: data.title,
        content: data.content
      });
      message.success('创建成功');
    } else {
      await updateNote(currentNote.value!.id!, {
        title: data.title,
        content: data.content
      });
      message.success('保存成功');
    }
    editorVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  }
}

function handleEditorClose() {
  editorVisible.value = false;
  currentNote.value = null;
  isCreating.value = false;
}

const getColorStyle = (colorTag?: string) => {
  const colorMap: Record<string, string> = {
    red: '#f5222d',
    orange: '#fa8c16',
    yellow: '#fadb14',
    green: '#52c41a',
    blue: '#1890ff',
    purple: '#722ed1',
    pink: '#eb2f96'
  };
  return colorMap[colorTag || ''] || '#1890ff';
};

const columns = computed<DataTableColumns<Note>>(() => [
  {
    title: '',
    key: 'colorTag',
    width: 4,
    render: (row: Note) => {
      if (!row.colorTag) return null;
      return h('div', {
        style: {
          width: '4px',
          height: '100%',
          minHeight: '40px',
          background: getColorStyle(row.colorTag),
          borderRadius: '2px'
        }
      });
    }
  },
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (row: Note) => {
      const title = row.noteTitle || row.title || '无标题';
      const icons: string[] = [];
      if (row.isTop === 1 || row.isPinned) icons.push('📌');
      if (row.isStar === 1 || row.isFavorite) icons.push('⭐');
      return h('span', {}, [icons.length ? `${icons.join(' ')} ` : '', title]);
    }
  },
  {
    title: '类型',
    key: 'noteType',
    width: 80,
    render: (row: Note) => {
      const types: Record<number, string> = { 0: '富文本', 1: 'Markdown', 2: '纯文本' };
      return types[row.noteType ?? 0] || '富文本';
    }
  },
  {
    title: '更新者',
    key: 'updateBy',
    width: 100,
    render: (row: Note) => row.updateBy || row.createBy || '-'
  },
  {
    title: '更新时间',
    key: 'updateTime',
    width: 180,
    render: (row: Note) => row.updateTime || row.createTime || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 260,
    fixed: 'right',
    render: (row: Note) => {
      const isDeleted = activeTab.value === 'trash';
      const actions: ReturnType<typeof h>[] = [];
      if (!isDeleted) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              quaternary: true,
              onClick: () => handleToggleTop(row)
            },
            { default: () => (row.isTop === 1 ? '📌' : '📍') }
          ),
          h(
            NButton,
            {
              size: 'small',
              quaternary: true,
              onClick: () => handleToggleStar(row)
            },
            { default: () => (row.isStar === 1 ? '⭐' : '☆') }
          ),
          h(NButton, { size: 'small', onClick: () => handleEdit(row) }, { default: () => '编辑' }),
          h(NButton, { size: 'small', type: 'warning', onClick: () => handleShare(row) }, { default: () => '分享' }),
          h(NButton, { size: 'small', type: 'info', onClick: () => handleLogs(row) }, { default: () => '日志' }),
          h(NButton, { size: 'small', type: 'error', onClick: () => handleDelete(row) }, { default: () => '删除' })
        );
      }
      if (isDeleted) {
        actions.push(
          h(NButton, { size: 'small', type: 'success', onClick: () => handleRecover(row) }, { default: () => '恢复' })
        );
      }

      return h(NSpace, { size: 4 }, { default: () => actions });
    }
  }
]);
</script>

<template>
  <div class="notes-page">
    <NSpace vertical :size="16" style="height: 100%">
      <NCard :bordered="false" style="flex-shrink: 0">
        <NSpace vertical :size="12">
          <NSpace align="center">
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索笔记..."
              clearable
              style="width: 300px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <i class="i-carbon-search" />
              </template>
            </NInput>
            <NButton @click="handleSearch">搜索</NButton>
            <NButton type="primary" @click="handleCreate">
              <template #icon>
                <i class="i-carbon-add" />
              </template>
              新建笔记
            </NButton>
          </NSpace>

          <NTabs :value="activeTab" type="line" @update:value="handleTabChange">
            <NTabPane name="all" tab="全部" />
            <NTabPane name="top" tab="置顶" />
            <NTabPane name="star" tab="星标" />
            <NTabPane name="search" tab="搜索结果" />
            <NTabPane name="trash" tab="回收站" />
          </NTabs>
        </NSpace>
      </NCard>

      <NCard :bordered="false" style="flex: 1; overflow: auto">
        <NSpin :show="loading">
          <NDataTable
            :columns="columns"
            :data="noteList"
            :pagination="pagination"
            :row-key="(row: Note) => row.id ?? ''"
            :scroll-x="900"
            @update:page="handlePageChange"
          />
          <NEmpty v-if="noteList.length === 0 && !loading" description="暂无笔记" style="margin-top: 60px" />
        </NSpin>
      </NCard>
    </NSpace>

    <NModal
      v-model:show="editorVisible"
      preset="card"
      :title="isCreating ? '新建笔记' : '编辑笔记'"
      style="width: 90%; max-width: 900px; height: 80vh"
      :mask-closable="false"
    >
      <NoteEditor :note="currentNote" @save="handleSaveNote" @close="handleEditorClose" />
    </NModal>

    <NoteShareModal v-model:visible="shareModalVisible" :note-id="shareNoteId" />

    <NoteRecordsModal v-model:visible="recordsModalVisible" :note-id="recordsNoteId" />
  </div>
</template>

<style scoped>
.notes-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
}
</style>
