<template>
  <div class="vote-list-container">
    <n-card :bordered="false" class="vote-list-card">
      <n-space vertical :size="16">
        <!-- 搜索表单 -->
        <n-form :model="searchForm" inline label-placement="left" @submit="handleSearch">
          <n-form-item label="投票名称" path="keyword">
            <n-input
              v-model:value="searchForm.keyword"
              placeholder="请输入投票名称"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
          </n-form-item>
          <n-form-item label="状态" path="state">
            <n-select
              v-model:value="searchForm.state"
              :options="stateOptions"
              placeholder="请选择"
              clearable
              style="width: 140px"
            />
          </n-form-item>
          <n-form-item>
            <n-space>
              <n-button type="primary" @click="handleSearch">
                <template #icon>
                  <n-icon aria-hidden="true"><SearchIcon /></n-icon>
                </template>
                搜索
              </n-button>
              <n-button @click="handleReset">重置</n-button>
            </n-space>
          </n-form-item>
          <n-form-item style="margin-left: auto">
            <n-button type="primary" @click="handleAdd">
              <template #icon>
                <n-icon aria-hidden="true"><PlusIcon /></n-icon>
              </template>
              新建投票
            </n-button>
          </n-form-item>
        </n-form>

        <!-- 数据表格 -->
        <n-data-table
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CommunityVote) => row.id"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </n-space>
    </n-card>

    <!-- 新增/编辑投票弹窗 -->
    <n-modal
      v-model:show="showAddModal"
      preset="card"
      :title="isEdit ? '编辑投票' : '新建投票'"
      style="width: 90%; max-width: 900px"
      :bordered="false"
    >
      <add-vote ref="addVoteRef" :edit-data="currentEditData" @success="handleAddSuccess" />
    </n-modal>

    <!-- 预览弹窗 -->
    <preview-modal ref="previewModalRef" />

    <!-- 手机预览弹窗 -->
    <n-modal
      v-model:show="showPhonePreview"
      preset="card"
      title="手机预览"
      style="width: 380px"
      :bordered="false"
    >
      <phone-preview ref="phonePreviewRef" />
    </n-modal>

    <!-- 投票数据弹窗 -->
    <n-modal
      v-model:show="showVoteData"
      preset="card"
      title="投票数据"
      style="width: 80%; max-width: 1000px"
      :bordered="false"
    >
      <vote-data ref="voteDataRef" />
    </n-modal>
  </div>
</template>

<script setup lang="ts">
/**
 * 投票列表管理页面
 * @author chenweihua
 */
import { ref, reactive, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NDataTable,
  NTag,
  NSelect,
  NIcon,
  NModal,
  NPopconfirm,
  useMessage,
  useDialog
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import type { CommunityVote, VoteStatus } from '@/service/api/community/types';
import {
  fetchVoteList,
  fetchVoteDelete,
  fetchVotePublish,
  fetchVoteEnd,
  fetchVoteDetail
} from '@/service/api/community';
import AddVote from './AddVote.vue';
import PreviewModal from './previewModal.vue';
import PhonePreview from './phonePreview.vue';
import VoteData from './voteData.vue';

defineOptions({ name: 'VoteList' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const tableData = ref<CommunityVote[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: ({ itemCount }: { itemCount: number }) => `共 ${itemCount} 条`
});

const searchForm = reactive({
  keyword: '',
  state: null as number | null
});

const stateOptions = [
  { label: '未发布', value: 1 },
  { label: '已发布', value: 2 },
  { label: '已开始', value: 3 },
  { label: '已结束', value: 4 }
];

// 弹窗状态
const showAddModal = ref(false);
const showPhonePreview = ref(false);
const showVoteData = ref(false);
const isEdit = ref(false);
const currentEditData = ref<CommunityVote | null>(null);

const addVoteRef = ref<InstanceType<typeof AddVote> | null>(null);
const previewModalRef = ref<InstanceType<typeof PreviewModal> | null>(null);
const phonePreviewRef = ref<InstanceType<typeof PhonePreview> | null>(null);
const voteDataRef = ref<InstanceType<typeof VoteData> | null>(null);

// 表格列定义
const columns: DataTableColumns<CommunityVote> = [
  {
    title: '投票标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'state',
    width: 100,
    render(row) {
      const stateMap: Record<number, { type: 'error' | 'info' | 'success' | 'warning'; text: string }> = {
        1: { type: 'error', text: '未发布' },
        2: { type: 'info', text: '已发布' },
        3: { type: 'success', text: '已开始' },
        4: { type: 'warning', text: '已结束' }
      };
      const state = stateMap[row.state] || { type: 'default', text: '未知' };
      return h(
        NTag,
        { type: state.type, size: 'small', bordered: false },
        { default: () => state.text }
      );
    }
  },
  {
    title: '创建人',
    key: 'createUserName',
    width: 120
  },
  {
    title: '参与人数',
    key: 'voteCount',
    width: 100
  },
  {
    title: '开始时间',
    key: 'startTime',
    width: 180
  },
  {
    title: '结束时间',
    key: 'endTime',
    width: 180
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, {
        default: () => [
          h(
            NButton,
            { size: 'small', text: true, onClick: () => handlePhonePreview(row) },
            { default: () => '手机预览' }
          ),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          h(
            NButton,
            { size: 'small', text: true, onClick: () => handlePreview(row) },
            { default: () => '查看' }
          ),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          row.state !== 3 && row.state !== 4
            ? h(
                NButton,
                { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) },
                { default: () => '编辑' }
              )
            : h(NTag, { size: 'small', bordered: false, type: 'default' }, { default: () => '编辑' }),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row.id)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  { size: 'small', text: true, type: 'error' },
                  { default: () => '删除' }
                ),
              default: () => '确定删除该投票吗？'
            }
          ),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          row.state === 1
            ? h(
                NButton,
                { size: 'small', text: true, type: 'success', onClick: () => handlePublish(row.id) },
                { default: () => '发布' }
              )
            : h(NTag, { size: 'small', bordered: false, type: 'default' }, { default: () => '发布' }),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          row.state !== 4
            ? h(
                NButton,
                { size: 'small', text: true, type: 'warning', onClick: () => handleEnd(row.id) },
                { default: () => '结束' }
              )
            : h(NTag, { size: 'small', bordered: false, type: 'default' }, { default: () => '结束' }),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          h(
            NButton,
            { size: 'small', text: true, onClick: () => handleVoteData(row) },
            { default: () => '数据' }
          )
        ]
      });
    }
  }
];

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchVoteList({
      keyword: searchForm.keyword || undefined,
      state: searchForm.state ?? undefined,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    tableData.value = res.list;
    pagination.page = res.pageNo;
    pagination.pageSize = res.pageSize;
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  loadData();
}

// 重置
function handleReset() {
  searchForm.keyword = '';
  searchForm.state = null;
  handleSearch();
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadData();
}

// 新增
function handleAdd() {
  isEdit.value = false;
  currentEditData.value = null;
  showAddModal.value = true;
}

// 编辑
async function handleEdit(row: CommunityVote) {
  try {
    const detail = await fetchVoteDetail(row.id);
    currentEditData.value = detail;
    isEdit.value = true;
    showAddModal.value = true;
  } catch {
    message.error('获取投票详情失败');
  }
}

// 预览
function handlePreview(row: CommunityVote) {
  previewModalRef.value?.show(row.id);
}

// 手机预览
async function handlePhonePreview(row: CommunityVote) {
  try {
    const detail = await fetchVoteDetail(row.id);
    phonePreviewRef.value?.show(detail);
    showPhonePreview.value = true;
  } catch {
    message.error('获取投票详情失败');
  }
}

// 投票数据
function handleVoteData(row: CommunityVote) {
  voteDataRef.value?.show(row.id);
  showVoteData.value = true;
}

// 发布
async function handlePublish(id: string | number) {
  try {
    await fetchVotePublish(id);
    message.success('发布成功');
    loadData();
  } catch {
    message.error('发布失败');
  }
}

// 结束
async function handleEnd(id: string | number) {
  dialog.warning({
    title: '确认结束',
    content: '确定要结束该投票吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchVoteEnd(id);
        message.success('结束成功');
        loadData();
      } catch {
        message.error('结束失败');
      }
    }
  });
}

// 删除
async function handleDelete(id: string | number) {
  try {
    await fetchVoteDelete(id);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

// 新增成功
function handleAddSuccess() {
  showAddModal.value = false;
  loadData();
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.vote-list-container {
  padding: 16px;
}

.vote-list-card {
  border-radius: 8px;
}
</style>
