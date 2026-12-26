<script setup lang="ts">
/**
 * 投票列表管理页面
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { FlatResponseData } from '@sa/axios';
import type { CommunityVote, CommunityVoteListResp } from '@/service/api/community/types';
import {
  fetchVoteDelete,
  fetchVoteDetail,
  fetchVoteEnd,
  fetchVoteList,
  fetchVotePublish
} from '@/service/api/community';
import AddVote from './AddVote.vue';
import PreviewModal from './previewModal.vue';
import PhonePreview from './phonePreview.vue';
import VoteData from './voteData.vue';

// vote service mock 分支返回裸数据，就绪分支返回 flat 响应，统一解包
function unwrapVoteList(
  res: CommunityVoteListResp | FlatResponseData<unknown, CommunityVoteListResp>
): CommunityVoteListResp {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVoteListResp;
  }
  return res;
}

function unwrapVoteDetail(res: CommunityVote | FlatResponseData<unknown, CommunityVote>): CommunityVote {
  if (res !== null && typeof res === 'object' && 'data' in res && 'error' in res) {
    if (res.error) throw res.error;
    return res.data as CommunityVote;
  }
  return res;
}

defineOptions({ name: 'VoteList' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const tableData = ref<CommunityVote[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: ({ itemCount }: { itemCount?: number }) => h('span', null, `共 ${itemCount ?? 0} 条`)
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
const showPreview = ref(false);
const previewVoteId = ref<string | number | null>(null);
const phoneVoteId = ref<string | number | null>(null);
const isEdit = ref(false);
const currentEditData = ref<CommunityVote | null>(null);

const addVoteRef = ref<InstanceType<typeof AddVote> | null>(null);
const voteDataVoteId = ref<string | number | null>(null);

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
      return h(NTag, { type: state.type, size: 'small', bordered: false }, { default: () => state.text });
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
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, onClick: () => handlePhonePreview(row) },
              { default: () => '手机预览' }
            ),
            h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
            h(NButton, { size: 'small', text: true, onClick: () => handlePreview(row) }, { default: () => '查看' }),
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
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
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
            h(NButton, { size: 'small', text: true, onClick: () => handleVoteData(row) }, { default: () => '数据' })
          ]
        }
      );
    }
  }
];

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = unwrapVoteList(
      await fetchVoteList({
        keyword: searchForm.keyword || undefined,
        state: searchForm.state ?? undefined,
        pageNo: pagination.page,
        pageSize: pagination.pageSize
      })
    );
    tableData.value = res.list;
    pagination.page = res.pageNo;
    pagination.pageSize = res.pageSize;
    pagination.itemCount = res.total ?? res.list.length;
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
    const detail = unwrapVoteDetail(await fetchVoteDetail(row.id));
    currentEditData.value = detail;
    isEdit.value = true;
    showAddModal.value = true;
  } catch {
    message.error('获取投票详情失败');
  }
}

// 预览（PreviewModal 为 props 驱动，无 expose show，通过 voteId + visible 打开）
function handlePreview(row: CommunityVote) {
  previewVoteId.value = row.id;
  showPreview.value = true;
}

// 手机预览（PhonePreview 内部按 voteId 自行加载详情）
function handlePhonePreview(row: CommunityVote) {
  phoneVoteId.value = row.id;
  showPhonePreview.value = true;
}

// 投票数据（VoteData 为路由页，支持 voteId prop 嵌入弹窗）
function handleVoteData(row: CommunityVote) {
  voteDataVoteId.value = row.id;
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

<template>
  <div class="vote-list-container">
    <NCard :bordered="false" class="vote-list-card">
      <NSpace vertical :size="16">
        <!-- 搜索表单 -->
        <NForm :model="searchForm" inline label-placement="left" @submit="handleSearch">
          <NFormItem label="投票名称" path="keyword">
            <NInput
              v-model:value="searchForm.keyword"
              placeholder="请输入投票名称"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="状态" path="state">
            <NSelect
              v-model:value="searchForm.state"
              :options="stateOptions"
              placeholder="请选择"
              clearable
              style="width: 140px"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon>
                  <NIcon aria-hidden="true"><SearchIcon /></NIcon>
                </template>
                搜索
              </NButton>
              <NButton @click="handleReset">重置</NButton>
            </NSpace>
          </NFormItem>
          <NFormItem style="margin-left: auto">
            <NButton type="primary" @click="handleAdd">
              <template #icon>
                <NIcon aria-hidden="true"><PlusIcon /></NIcon>
              </template>
              新建投票
            </NButton>
          </NFormItem>
        </NForm>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CommunityVote) => row.id"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </NSpace>
    </NCard>

    <!-- 新增/编辑投票弹窗 -->
    <NModal
      v-model:show="showAddModal"
      preset="card"
      :title="isEdit ? '编辑投票' : '新建投票'"
      style="width: 90%; max-width: 900px"
      :bordered="false"
    >
      <AddVote ref="addVoteRef" :edit-data="currentEditData" @success="handleAddSuccess" />
    </NModal>

    <!-- 预览弹窗 -->
    <PreviewModal v-model:visible="showPreview" :vote-id="previewVoteId" />

    <!-- 手机预览弹窗 -->
    <NModal v-model:show="showPhonePreview" preset="card" title="手机预览" style="width: 380px" :bordered="false">
      <PhonePreview v-if="phoneVoteId !== null" v-model:visible="showPhonePreview" :vote-id="phoneVoteId" />
    </NModal>

    <!-- 投票数据弹窗 -->
    <NModal
      v-model:show="showVoteData"
      preset="card"
      title="投票数据"
      style="width: 80%; max-width: 1000px"
      :bordered="false"
    >
      <VoteData v-if="voteDataVoteId !== null" :vote-id="voteDataVoteId" />
    </NModal>
  </div>
</template>

<style scoped>
.vote-list-container {
  padding: 16px;
}

.vote-list-card {
  border-radius: 8px;
}
</style>
