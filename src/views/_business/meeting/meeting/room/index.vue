<script setup lang="ts">
/**
 * 会议室列表页面
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
// 修复：显式使用 .vue 默认导入，避免当前 Vite 配置下同目录组件解析失败
import type { MeetingRoom } from '../types';
import { deleteMeetingRoom, fetchCompanyTree, fetchMeetingRoomList } from '../api';
import RoomAddModal from './RoomAddModal.vue';
// 修复：显式使用 .vue 默认导入，避免当前 Vite 配置下同目录组件解析失败
import RoomDetailModal from './RoomDetailModal.vue';

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 公司树 */
const companyTree = ref<any[]>([]);

/** 查询参数 */
const queryParams = ref({
  name: '',
  device: '',
  companyId: null as number | null
});

/** 公司选项 */
const companyOptions = computed(() => [{ label: '全部公司', value: null }, ...convertTreeToOptions(companyTree.value)]);

/** 是否显示新增弹窗 */
const showAddModal = ref(false);

/** 是否显示详情弹窗 */
const showDetailModal = ref(false);

/** 编辑的会议室 */
const editingRoom = ref<MeetingRoom | null>(null);

/** 查看的会议室 */
const viewingRoom = ref<MeetingRoom | null>(null);

/** 表格列 */
const columns: DataTableColumns<MeetingRoom> = [
  { title: '归属公司', key: 'companyName', width: 150 },
  { title: '会议室名称', key: 'name', width: 150 },
  { title: '会议室地点', key: 'address', width: 200 },
  { title: '会议室类型', key: 'typeVal', width: 120, align: 'center' },
  { title: '容量', key: 'capacity', width: 80, align: 'center', render: row => `${row.capacity || 0} 人` },
  { title: '设备', key: 'device', ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    align: 'center',
    render(row) {
      return h(
        NSpace,
        { size: 'small', justify: 'center' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handleOccupy(row)
              },
              { default: () => '占用查询' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handleEdit(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => `确定删除会议室"${row.name}"吗？`
              }
            )
          ]
        }
      );
    }
  }
];

/** 加载会议室列表 */
async function loadRoomList() {
  loading.value = true;

  try {
    const params: any = {};
    if (queryParams.value.name) params.name = queryParams.value.name;
    if (queryParams.value.device) params.device = queryParams.value.device;
    if (queryParams.value.companyId) params.companyId = queryParams.value.companyId;

    const res = await fetchMeetingRoomList(params);
    if (res?.data !== null && res?.data !== undefined) {
      roomList.value = res.data.records ?? [];
    }
  } catch (error) {
    console.error('加载会议室列表失败:', error);
    message.error('加载会议室列表失败');
  } finally {
    loading.value = false;
  }
}

/** 加载公司树 */
async function loadCompanyTree() {
  try {
    const res = await fetchCompanyTree();
    if (res?.data !== null && res?.data !== undefined) {
      companyTree.value = res.data || [];
    }
  } catch (error) {
    console.error('加载公司列表失败:', error);
  }
}

/** 转换树形数据为选项 */
function convertTreeToOptions(tree: any[], prefix = ''): Array<{ label: string; value: number }> {
  const options: Array<{ label: string; value: number }> = [];
  for (const item of tree) {
    options.push({
      label: prefix + item.title,
      value: item.value
    });
    if (item.children?.length) {
      options.push(...convertTreeToOptions(item.children, `${prefix}--`));
    }
  }
  return options;
}

/** 查询 */
function handleSearch() {
  loadRoomList();
}

/** 重置 */
function handleReset() {
  queryParams.value = {
    name: '',
    device: '',
    companyId: null
  };
  loadRoomList();
}

/** 新建 */
function handleAdd() {
  editingRoom.value = null;
  showAddModal.value = true;
}

/** 编辑 */
function handleEdit(room: MeetingRoom) {
  editingRoom.value = room;
  showAddModal.value = true;
}

/** 查看详情 */
function handleView(room: MeetingRoom) {
  viewingRoom.value = room;
  showDetailModal.value = true;
}

/** 占用查询 */
function handleOccupy(room: MeetingRoom) {
  router.push({ name: 'meeting-room-occupy', query: { id: room.id, showSider: 0 } });
}

/** 删除 */
async function handleDelete(room: MeetingRoom) {
  try {
    await deleteMeetingRoom(room.id);
    message.success('删除成功');
    await loadRoomList();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 新增成功 */
function handleAddSuccess() {
  showAddModal.value = false;
  loadRoomList();
}

onMounted(async () => {
  await Promise.all([loadRoomList(), loadCompanyTree()]);
});
</script>

<template>
  <div class="meeting-room-page">
    <!-- 操作栏 -->
    <NCard :bordered="false" class="toolbar-card">
      <div class="toolbar">
        <div class="toolbar-left">
          <NSelect
            v-model:value="queryParams.companyId"
            :options="companyOptions"
            placeholder="选择公司"
            clearable
            style="width: 200px"
            @update:value="handleSearch"
          />
          <NInput
            v-model:value="queryParams.device"
            placeholder="输入设备"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
          <NInput
            v-model:value="queryParams.name"
            placeholder="输入会议室名称"
            clearable
            style="width: 180px"
            @keyup.enter="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
            搜索
          </NButton>
        </div>

        <div class="toolbar-right">
          <NButton @click="loadRoomList">
            <template #icon>
              <NIcon :component="RefreshOutline" aria-hidden="true" />
            </template>
            刷新
          </NButton>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建会议室
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 会议室列表 -->
    <NCard :bordered="false" class="content-card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && roomList.length === 0" description="暂无会议室" />
        <NDataTable
          v-else
          :columns="columns"
          :data="roomList"
          :loading="loading"
          :pagination="false"
          :row-key="(row: MeetingRoom) => row.id"
          striped
        />
      </NSpin>
    </NCard>

    <!-- 新增/编辑弹窗 -->
    <RoomAddModal
      v-model:visible="showAddModal"
      :room-data="editingRoom"
      :company-tree="companyTree"
      @success="handleAddSuccess"
    />

    <!-- 详情弹窗 -->
    <RoomDetailModal v-model:visible="showDetailModal" :room-data="viewingRoom" />
  </div>
</template>

<style scoped lang="scss">
.meeting-room-page {
  padding: 16px;
  min-height: 100%;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.content-card {
  border-radius: 8px;
}
</style>
