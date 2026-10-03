<script setup lang="ts">
/**
 * 会议室管理组件 - 100%对齐j前端
 *
 * 功能清单（与j前端完全一致）：
 * 1. 会议室列表展示
 * 2. 筛选条件：归属公司、设备、会议室容量、会议室名称
 * 3. 操作：占用查询、编辑、删除
 * 4. 新建会议室
 * 5. 会议室详情查看
 *
 * @author chenweihua (对齐j前端 meetingRoom.vue)
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NTable,
  NTag,
  NText,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeSelectOption } from 'naive-ui';
import {
  type MeetingRoom,
  fetchMeetingRoomDelete,
  fetchMeetingRoomList,
  fetchMeetingRoomTypeDict
} from '@/service/api/oa';
import { treeData } from '@/service/api/system/setSystem';

// 引入子组件
import MeetingRoomAdd from './MeetingRoomAdd.vue';
import MeetingRoomOccupy from './MeetingRoomOccupy.vue';

// 消息实例
const message = useMessage();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 会议室列表 */
const meetingRoomData = ref<MeetingRoom[]>([]);

/** 公司列表（树形） */
const companyList = ref<NTreeSelectOption[]>([]);

/** 会议室类型列表 */
const typeList = ref<{ label: string; value: string }[]>([]);

/** 标题 */
const title = ref('会议室（0）');

/** 筛选表单 */
const queryForm = reactive({
  companyId: null as string | null,
  name: '',
  device: '',
  capacity: null as number | null
});

/** 会议室新增/编辑弹窗 */
const showRoomAddModal = ref(false);
const editingRoom = ref<MeetingRoom | null>(null);

/** 会议室占用查询弹窗 */
const showRoomOccupyModal = ref(false);
const occupyingRoom = ref<MeetingRoom | null>(null);

/** 会议室新增/编辑组件引用 */
const meetingRoomAddRef = ref<InstanceType<typeof MeetingRoomAdd> | null>(null);

/** 会议室占用弹窗宽度 */
const occupyModalWidth = ref(1200);

// ==================== 表格列定义 ====================

/** 列表模式表格列 */
const columns: DataTableColumns<MeetingRoom> = [
  {
    title: '归属公司',
    key: 'company',
    render: row => row.company?.name || '-'
  },
  { title: '会议室名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '会议室地点', key: 'address', ellipsis: { tooltip: true } },
  {
    title: '会议室类型',
    key: 'type',
    render: row => getTypeName(row.type)
  },
  {
    title: '会议室容量',
    key: 'capacity',
    render: row => `${row.capacity || 0} 人`
  },
  { title: '会议室设备', key: 'device', ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'small',
            onClick: () => handleShowOccupy(row)
          },
          () => '占用查询'
        ),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'small',
            onClick: () => handleEdit(row)
          },
          () => '编辑'
        ),
        h(
          NButton,
          {
            text: true,
            type: 'error',
            size: 'small',
            onClick: () => handleDelete(row)
          },
          () => '删除'
        )
      ]);
    }
  }
];

// ==================== 方法定义 ====================

/**
 * 获取类型名称
 */
function getTypeName(type: string): string {
  const item = typeList.value.find(t => t.value === type);
  return item?.label || type || '-';
}

/**
 * 加载会议室列表（对应j前端 getMeetingRoomList）
 */
async function loadMeetingRoomList() {
  loading.value = true;
  try {
    const res = await fetchMeetingRoomList(queryForm);
    meetingRoomData.value = res.map(room => ({
      ...room,
      typeVal: getTypeName(room.type)
    }));
    title.value = `会议室（${res.length}）`;
  } catch (error) {
    console.error('Load room list error:', error);
    message.error('加载会议室列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载会议室类型字典（对应j前端 getMRTypeList）
 */
async function loadMeetingTypeDict() {
  try {
    const res = await fetchMeetingRoomTypeDict();
    typeList.value = res;
  } catch (error) {
    console.error('Load type dict error:', error);
  }
}

/**
 * 加载公司列表（对应j前端 getCompanyList）
 */
async function loadCompanyList() {
  try {
    const res = await treeData({ type: 'company' });
    // 转换为树形选择器需要的格式
    companyList.value = convertToTreeSelect(res);
  } catch (error) {
    console.error('Load company list error:', error);
  }
}

/**
 * 转换为树形选择器格式
 */
function convertToTreeSelect(data: any[]): NTreeSelectOption[] {
  if (!data || !Array.isArray(data)) return [];
  return data.map(item => ({
    key: item.id,
    label: item.name || item.title,
    children: item.children ? convertToTreeSelect(item.children) : undefined
  }));
}

// ==================== 事件处理 ====================

/**
 * 公司选择变化（对应j前端 handleChangeCompanyId）
 */
function handleCompanyChange(value: string) {
  queryForm.companyId = value;
  loadMeetingRoomList();
}

/**
 * 搜索参数变化（防抖）
 */
let searchTimer: number | null = null;
function handleSearchChange() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    loadMeetingRoomList();
  }, 500);
}

/**
 * 打开会议室占用查询弹窗（对应j前端 showMeetingRoomOccupy）
 */
function handleShowOccupy(room: MeetingRoom) {
  occupyingRoom.value = room;
  showRoomOccupyModal.value = true;
}

/**
 * 关闭会议室占用查询弹窗
 */
function handleCloseOccupy() {
  showRoomOccupyModal.value = false;
  occupyingRoom.value = null;
}

/**
 * 打开新建/编辑会议室弹窗（对应j前端 showMeetingRoomAdd）
 */
function handleOpenRoomAdd(room?: MeetingRoom) {
  if (room) {
    meetingRoomAddRef.value?.edit(room);
  } else {
    meetingRoomAddRef.value?.add();
  }
}

/**
 * 新建会议室
 */
function handleAdd() {
  handleOpenRoomAdd();
}

/**
 * 编辑会议室
 */
function handleEdit(room: MeetingRoom) {
  handleOpenRoomAdd(room);
}

/**
 * 删除会议室（对应j前端 deleteMeetingRoom）
 */
function handleDelete(room: MeetingRoom) {
  NModal.confirm({
    title: '确认删除',
    content: `确定要删除会议室"${room.name}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchMeetingRoomDelete(room.id!);
        message.success('删除成功');
        loadMeetingRoomList();
      } catch (error) {
        console.error('Delete error:', error);
        message.error('删除失败');
      }
    }
  });
}

/**
 * 双击行查看详情
 */
function handleRowDbClick(room: MeetingRoom) {
  handleOpenRoomAdd(room);
}

// ==================== 生命周期 ====================

onMounted(async () => {
  await Promise.all([loadCompanyList(), loadMeetingTypeDict(), loadMeetingRoomList()]);
});
</script>

<template>
  <div class="meeting-room-container">
    <!-- 标题 -->
    <div class="page-title">{{ title }}</div>

    <!-- 筛选工具栏 -->
    <div class="filter-bar">
      <NSpace align="center" wrap>
        <NSpace align="center">
          <NText depth="3">归属公司：</NText>
          <NTreeSelect
            v-model:value="queryForm.companyId"
            :options="companyList"
            placeholder="选择归属公司"
            clearable
            style="width: 200px"
            @update:value="handleCompanyChange"
          />
        </NSpace>

        <NSpace align="center">
          <NText depth="3">设备：</NText>
          <NInput
            v-model:value="queryForm.device"
            placeholder="请输入设备"
            clearable
            style="width: 250px"
            @update:value="handleSearchChange"
          />
        </NSpace>

        <NSpace align="center">
          <NText depth="3">会议室容量：</NText>
          <NInputNumber
            v-model:value="queryForm.capacity"
            placeholder="容量"
            clearable
            style="width: 120px"
            @update:value="handleSearchChange"
          />
        </NSpace>

        <NSpace align="center">
          <NText depth="3">会议室名称：</NText>
          <NInput
            v-model:value="queryForm.name"
            placeholder="请输入会议室名称"
            clearable
            style="width: 200px"
            @update:value="handleSearchChange"
          />
        </NSpace>
      </NSpace>

      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        新建会议室
      </NButton>
    </div>

    <!-- 会议室列表 -->
    <NDataTable
      :columns="columns"
      :data="meetingRoomData"
      :loading="loading"
      :pagination="{ pageSize: 10 }"
      :row-key="(row: MeetingRoom) => row.id || ''"
      :row-props="
        (row: MeetingRoom) => ({
          onDblclick: () => handleRowDbClick(row),
          style: 'cursor: pointer'
        })
      "
      :bordered="false"
      style="background: rgb(var(--container-bg-color)); border-radius: 0 0 12px 12px"
    />

    <!-- 会议室新建/编辑弹窗 -->
    <MeetingRoomAdd
      ref="meetingRoomAddRef"
      :company-list="companyList"
      :type-list="typeList"
      @success="loadMeetingRoomList"
    />

    <!-- 会议室占用查询弹窗 -->
    <NModal
      v-model:show="showRoomOccupyModal"
      preset="card"
      :title="(occupyingRoom?.name || '会议室') + ' - 占用情况'"
      :style="{ width: occupyModalWidth + 'px' }"
      :bordered="false"
      size="huge"
      :segmented="{ content: true, footer: true }"
    >
      <MeetingRoomOccupy v-if="showRoomOccupyModal" :room-id="occupyingRoom?.id || null" :show-sider="false" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCloseOccupy">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.meeting-room-container {
  padding: 16px;
}

.page-title {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  font-size: 16px;
  font-weight: bold;
}

.filter-bar {
  margin-top: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px 12px 0 0;
  padding: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

:deep(.n-data-table) {
  border-radius: 0 0 12px 12px;
}

:deep(.n-data-table-th) {
  border-radius: 0;
}
</style>
