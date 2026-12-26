<script setup lang="ts">
/**
 * 笔记管理页面
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, BookOutline, SearchOutline } from '@vicons/ionicons5';
import {
  type CommunityNote,
  type CommunityNoteLabel,
  fetchNoteCreate,
  fetchNoteDelete,
  fetchNoteLabelCreate,
  fetchNoteLabelDelete,
  fetchNoteLabelList,
  fetchNoteSearch,
  fetchNoteUpdate,
  fetchNotesList,
  fetchNotesMyList
} from '@/service/api/community';

// 20261226 p04：service 层 CommunityNote 未声明 userName、CommunityNoteLabel 未声明
// noteCount（后端实际可能回传），视图侧以交叉类型补齐展示字段。
type NoteItem = CommunityNote & { userName?: string };
type NoteLabelItem = CommunityNoteLabel & { noteCount?: number };

defineOptions({ name: 'CommunityNotesIndex' });

const message = useMessage();

// 列表数据
const loading = ref(false);
const noteList = ref<CommunityNote[]>([]);
const labelList = ref<NoteLabelItem[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

// 获取标签选项
function getLabelOptions() {
  return labelList.value.map(l => ({ label: l.name, value: String(l.id) }));
}

// 搜索
const searchKeyword = ref('');
const activeTab = ref('my');
const selectedLabelId = ref<string | null>(null);

// 弹窗
const modalVisible = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const editId = ref<string | number | null>(null);
const detailVisible = ref(false);
const detailNote = ref<NoteItem | null>(null);

const formData = reactive({
  title: '',
  content: '',
  labelId: '',
  isPublic: false
});

const labelFormData = reactive({
  name: '',
  color: '#1890ff'
});

const labelModalVisible = ref(false);
const labelFormLoading = ref(false);

// 表格列
const columns: DataTableColumns<CommunityNote> = [
  {
    title: '标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row =>
      h('span', { class: 'cursor-pointer text-primary hover:underline', onClick: () => handleView(row) }, row.title)
  },
  {
    title: '标签',
    key: 'labelName',
    width: 100,
    render: row => h(NTag, { size: 'small', type: 'info' }, { default: () => row.labelName || '未分类' })
  },
  {
    title: '公开',
    key: 'isPublic',
    width: 80,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.isPublic ? 'success' : 'default' },
        { default: () => (row.isPublic ? '是' : '否') }
      )
  },
  { title: '浏览', key: 'viewCount', width: 80 },
  { title: '评论', key: 'commentCount', width: 80 },
  { title: '分享', key: 'shareCount', width: 80 },
  { title: '更新时间', key: 'updateTime', width: 180, render: row => row.updateTime?.substring(0, 19) || '-' },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'info', onClick: () => handleShare(row) },
              { default: () => '分享' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row.id)
              },
              {
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该笔记？'
              }
            )
          ]
        }
      )
  }
];

// 加载笔记列表
async function loadNoteList() {
  loading.value = true;
  try {
    const params = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      labelId: selectedLabelId.value || undefined
    };
    const res = activeTab.value === 'my' ? await fetchNotesMyList(params) : await fetchNotesList(params);
    if (res) {
      noteList.value = res.list || [];
      pagination.total = res.total || 0;
    }
  } catch (e) {
    message.error('加载笔记列表失败');
  } finally {
    loading.value = false;
  }
}

// 加载标签列表
async function loadLabelList() {
  try {
    const res = await fetchNoteLabelList();
    if (res) {
      labelList.value = res as any;
    }
  } catch (e) {
    console.error('加载标签失败', e);
  }
}

// 搜索
function handleSearch() {
  if (!searchKeyword.value?.trim()) {
    loadNoteList();
    return;
  }
  loading.value = true;
  fetchNoteSearch(searchKeyword.value, { pageNo: pagination.page, pageSize: pagination.pageSize })
    .then(res => {
      if (res) {
        noteList.value = res.list || [];
        pagination.total = res.total || 0;
      }
    })
    .catch(() => message.error('搜索失败'))
    .finally(() => {
      loading.value = false;
    });
}

// 切换Tab
function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.page = 1;
  loadNoteList();
}

// 新建笔记
function handleAdd() {
  isEdit.value = false;
  editId.value = null;
  Object.assign(formData, { title: '', content: '', labelId: '', isPublic: false });
  modalVisible.value = true;
}

// 编辑笔记
function handleEdit(note: CommunityNote) {
  isEdit.value = true;
  editId.value = note.id;
  Object.assign(formData, {
    title: note.title,
    content: note.content,
    labelId: note.labelId || '',
    isPublic: note.isPublic || false
  });
  modalVisible.value = true;
}

// 查看详情
function handleView(note: CommunityNote) {
  detailNote.value = note;
  detailVisible.value = true;
}

// 保存笔记
async function handleSave() {
  if (!formData.title?.trim()) {
    message.warning('请输入笔记标题');
    return;
  }
  modalLoading.value = true;
  try {
    if (isEdit.value && editId.value) {
      await fetchNoteUpdate({ id: editId.value, ...formData });
      message.success('更新成功');
    } else {
      await fetchNoteCreate(formData);
      message.success('创建成功');
    }
    modalVisible.value = false;
    loadNoteList();
  } catch (e: any) {
    message.error(e.message || '操作失败');
  } finally {
    modalLoading.value = false;
  }
}

// 删除笔记
async function handleDelete(id: string | number) {
  try {
    await fetchNoteDelete(id);
    message.success('删除成功');
    loadNoteList();
  } catch (e) {
    message.error('删除失败');
  }
}

// 分享
function handleShare(note: CommunityNote) {
  message.info('分享功能开发中');
}

// 标签相关
function openLabelModal() {
  Object.assign(labelFormData, { name: '', color: '#1890ff' });
  labelModalVisible.value = true;
}

async function handleSaveLabel() {
  if (!labelFormData.name?.trim()) {
    message.warning('请输入标签名称');
    return;
  }
  labelFormLoading.value = true;
  try {
    await fetchNoteLabelCreate(labelFormData);
    message.success('创建成功');
    labelModalVisible.value = false;
    loadLabelList();
  } catch (e: any) {
    message.error(e.message || '创建失败');
  } finally {
    labelFormLoading.value = false;
  }
}

async function handleDeleteLabel(id: string | number) {
  try {
    await fetchNoteLabelDelete(id);
    message.success('删除成功');
    loadLabelList();
  } catch (e) {
    message.error('删除失败');
  }
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadNoteList();
}

onMounted(() => {
  loadNoteList();
  loadLabelList();
});
</script>

<template>
  <div class="community-notes-index p-16px">
    <!-- 操作栏 -->
    <NCard class="mb-16px">
      <div class="flex items-center justify-between">
        <NSpace>
          <NInputGroup>
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索笔记..."
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
            <NButton @click="handleSearch">
              <template #icon>
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </template>
            </NButton>
          </NInputGroup>
          <NSelect
            v-model:value="selectedLabelId"
            :options="getLabelOptions()"
            placeholder="筛选标签"
            clearable
            style="width: 140px"
            @update:value="loadNoteList"
          />
        </NSpace>
        <NSpace>
          <NButton @click="openLabelModal">
            <template #icon>
              <NIcon aria-hidden="true"><BookOutline /></NIcon>
            </template>
            管理标签
          </NButton>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新建笔记
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 标签筛选 -->
    <NCard class="mb-16px">
      <NTabs type="line" :value="activeTab" @update:value="handleTabChange">
        <NTabPane name="my" tab="我的笔记" />
        <NTabPane name="all" tab="全部笔记" />
      </NTabs>
    </NCard>

    <!-- 笔记列表 -->
    <NCard>
      <NSpin :show="loading">
        <NEmpty v-if="noteList.length === 0" description="暂无笔记" />
        <NDataTable
          v-else
          :columns="columns"
          :data="noteList"
          :row-key="(row: CommunityNote) => row.id"
          :bordered="true"
          :pagination="{
            page: pagination.page,
            pageSize: pagination.pageSize,
            pageSizes: [10, 20, 50],
            showSizePicker: true,
            showQuickJumper: true,
            itemCount: pagination.total,
            onUpdatePage: handlePageChange,
            onUpdatePageSize: (size: number) => {
              pagination.pageSize = size;
              pagination.page = 1;
              loadNoteList();
            }
          }"
        />
      </NSpin>
    </NCard>

    <!-- 新建/编辑笔记弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? '编辑笔记' : '新建笔记'"
      style="width: 700px"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="标题" required>
          <NInput v-model:value="formData.title" placeholder="请输入笔记标题" />
        </NFormItem>
        <NFormItem label="标签">
          <NSelect
            v-model:value="formData.labelId"
            :options="labelList.map(l => ({ label: l.name, value: String(l.id) }))"
            placeholder="选择标签"
            clearable
          />
        </NFormItem>
        <NFormItem label="内容">
          <NInput v-model:value="formData.content" type="textarea" :rows="10" placeholder="请输入笔记内容..." />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="modalLoading" @click="handleSave">
            {{ isEdit ? '保存' : '创建' }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 笔记详情 -->
    <NModal v-model:show="detailVisible" preset="card" title="笔记详情" style="width: 800px">
      <div v-if="detailNote">
        <div class="mb-16px text-18px font-bold">{{ detailNote.title }}</div>
        <div class="mb-16px flex items-center gap-16px text-12px text-gray-500">
          <span>{{ detailNote.userName }}</span>
          <span>更新于 {{ detailNote.updateTime?.substring(0, 19) }}</span>
          <span>浏览 {{ detailNote.viewCount }}</span>
          <span>评论 {{ detailNote.commentCount }}</span>
        </div>
        <NTag v-if="detailNote.labelName" type="info" class="mb-16px">{{ detailNote.labelName }}</NTag>
        <div class="whitespace-pre-wrap text-14px">{{ detailNote.content }}</div>
      </div>
    </NModal>

    <!-- 标签管理弹窗 -->
    <NModal v-model:show="labelModalVisible" preset="card" title="管理标签" style="width: 400px">
      <div class="mb-16px">
        <div class="mb-16px flex gap-8px">
          <NInput v-model:value="labelFormData.name" placeholder="标签名称" />
          <NColorPicker
            v-model:value="labelFormData.color"
            :swatches="['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2']"
          />
          <NButton type="primary" :loading="labelFormLoading" @click="handleSaveLabel">添加</NButton>
        </div>
      </div>
      <NSpace>
        <NTag
          v-for="label in labelList"
          :key="label.id"
          closable
          :color="{ color: label.color, textColor: '#fff' }"
          @close="handleDeleteLabel(label.id)"
        >
          {{ label.name }} ({{ label.noteCount }})
        </NTag>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.community-notes-index {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>
