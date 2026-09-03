<script setup lang="ts">
/**
 * TaskMini 周工作安排表视图
 * 对应j前端 taskMini/viewWeek.vue
 */
import { defineOptions } from 'vue';
import { ref, onMounted, computed } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NInput,
  NSelect,
  NDatePicker,
  NTag,
  NIcon,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { fetchTaskMiniWeek, fetchTaskMiniExport } from '@/service/api/oa';
import TaskMiniDetails from './taskDetails.vue';
import UserSelector from '@/components/UserSelector.vue';

defineOptions({ name: 'TaskMiniViewWeek' });

const message = useMessage();
const taskMiniStore = useTaskMiniStore();

// ==================== 状态 ====================

/** 加载状态 */
const loading = ref(false);

/** 数据列表 */
const data = ref<any[]>([]);

/** 搜索表单 */
const searchForm = ref({
  searchType: '1',
  title: undefined as string | undefined,
  searchOffice: undefined as string | undefined,
  searchYearWeek: undefined as string | undefined,
  type: undefined as string | undefined,
  status: undefined as string | undefined,
  emergenry: undefined as string | undefined,
  searchCreateUser: undefined as string | undefined,
  searchMember: undefined as string | undefined
});

/** 周字符串 */
const weekString = ref('');

/** 紧急程度选项 */
const emergenryOptions = [
  { label: '一般', value: '1' },
  { label: '紧急', value: '2' },
  { label: '非常紧急', value: '3' }
];

/** 任务类型选项 */
const taskTypeOptions = [
  { label: '日常任务', value: '1' },
  { label: '项目任务', value: '2' },
  { label: '会议任务', value: '3' },
  { label: '其他', value: '4' }
];

// 详情组件引用
const detailsRef = ref();

// 用户选择器
const userSelectorRef = ref();
const userSelectorType = ref('');
const newlyUserList = ref<any[]>([]);
const handlerList = ref<any[]>([]);
const searchCreateUser = ref('');
const searchMember = ref('');
const deptName = ref('');

// ==================== 表格列 ====================

const columns = [
  {
    title: '周',
    key: 'week',
    width: 120,
    align: 'center' as const
  },
  {
    title: '新建人',
    key: 'createUser',
    width: 200,
    align: 'center' as const
  },
  {
    title: '办理人',
    key: 'memberStr',
    width: 200,
    align: 'center' as const
  },
  {
    title: '优先级',
    key: 'priority',
    width: 120,
    align: 'center' as const
  },
  {
    title: '工作内容',
    key: 'title',
    width: 300
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 200,
    align: 'center' as const
  },
  {
    title: '相关数据',
    key: 'data',
    width: 250
  },
  {
    title: '完成情况',
    key: 'statusText',
    width: 150,
    align: 'center' as const
  },
  {
    title: '完成说明',
    key: 'explain',
    width: 250
  },
  {
    title: '说明备注',
    key: 'memo'
  }
];

// ==================== 生命周期 ====================

onMounted(() => {
  initWeek();
  loadData();
});

// ==================== 方法 ====================

/** 初始化周信息 */
function initWeek() {
  if (taskMiniStore.config?.searchWeek === '1') {
    weekString.value = `${moment().format('YYYY-MM-DD')} / 本周`;
  } else {
    weekString.value = '全部任务';
  }
}

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchTaskMiniWeek(searchForm.value);
    if (res.data) {
      data.value = res.data.map((item: any) => ({
        ...item,
        week: getWeekDay(item.createDate),
        statusText: getStatusText(item.status)
      }));
    }
  } catch (error: any) {
    message.error(error.message || '加载失败');
  } finally {
    loading.value = false;
  }
}

/** 获取星期 */
function getWeekDay(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return weekDays[date.getDay()];
}

/** 获取状态文本 */
function getStatusText(status: string): string {
  const map: Record<string, string> = {
    '0': '已删除',
    '1': '待分配',
    '2': '未开始',
    '3': '进行中',
    '4': '已超时',
    '5': '已完成',
    '9': '已暂停'
  };
  return map[status] || status;
}

/** 获取状态颜色 */
function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    '3': '#409EFF',
    '4': '#F56C6C',
    '5': '#67C23A',
    '9': '#E6A23C'
  };
  return map[status] || '#909399';
}

/** 日期变化 */
function handleDateChange(date: number | null, dateString: string) {
  if (date && dateString) {
    weekString.value = `${moment(date).format('YYYY-MM-DD')} / ${dateString}`;
    // 解析周信息
    const idx = dateString.lastIndexOf('周');
    let weekDate = dateString.substring(0, idx);
    if (weekDate.length === 6) {
      const idx2 = weekDate.lastIndexOf('-');
      weekDate = weekDate.substring(0, idx2) + '0' + weekDate.substring(idx2);
    }
    weekDate = weekDate.split('-');
    searchForm.value.searchYearWeek = weekDate[0] + weekDate[1];
  } else {
    weekString.value = `${moment().format('YYYY-MM-DD')} / 本周`;
    searchForm.value.searchYearWeek = undefined;
  }
  loadData();
}

/** 分类变化 */
function handleTypeChange(value: string | null) {
  searchForm.value.type = value || undefined;
  loadData();
}

/** 状态变化 */
function handleStatusChange(value: string | null) {
  searchForm.value.status = value || undefined;
  loadData();
}

/** 紧急程度变化 */
function handleEmergenryChange(value: string | null) {
  searchForm.value.emergenry = value || undefined;
  loadData();
}

/** 新建人选择 */
function handleSelectCreateUser() {
  userSelectorType.value = 'newly';
  userSelectorRef.value?.show();
}

/** 办理人选择 */
function handleSelectHandler() {
  userSelectorType.value = 'handler';
  userSelectorRef.value?.show();
}

/** 用户选择回调 */
function handleUserSelected(data: any[]) {
  if (userSelectorType.value === 'newly') {
    if (data && data.length > 0) {
      newlyUserList.value = data;
      searchForm.value.searchCreateUser = data[0].id;
      searchCreateUser.value = data[0].name;
    } else {
      newlyUserList.value = [];
      searchForm.value.searchCreateUser = undefined;
      searchCreateUser.value = '';
    }
  } else if (userSelectorType.value === 'handler') {
    if (data && data.length > 0) {
      handlerList.value = data;
      searchForm.value.searchMember = data[0].id;
      searchMember.value = data[0].name;
    } else {
      handlerList.value = [];
      searchForm.value.searchMember = undefined;
      searchMember.value = '';
    }
  }
  loadData();
}

/** 标题搜索 */
const searchTimer = ref<number | null>(null);
function handleTitleInput() {
  if (searchTimer.value) {
    clearTimeout(searchTimer.value);
  }
  searchTimer.value = window.setTimeout(() => {
    loadData();
  }, 1200);
}

/** 查看详情 */
function handleDetail(row: any) {
  detailsRef.value?.show(row.id, 'viewWeek');
}

/** 导出 */
async function handleExport() {
  try {
    const blob = await fetchTaskMiniExport(searchForm.value);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `周工作安排表${moment().format('YYYYMMDDHHmmss')}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch (error: any) {
    message.error(error.message || '导出失败');
  }
}
</script>

<template>
  <div class="taskmini-viewweek">
    <NCard class="search-card">
      <NSpace>
        <NInput
          v-model:value="searchForm.title"
          placeholder="标题"
          clearable
          style="width: 200px"
          @input="handleTitleInput"
        />

        <NInput
          :value="searchCreateUser"
          placeholder="新建人"
          readonly
          style="width: 140px"
          @click="handleSelectCreateUser"
        />

        <NInput
          :value="searchMember"
          placeholder="办理人"
          readonly
          style="width: 140px"
          @click="handleSelectHandler"
        />

        <NDatePicker
          type="week"
          clearable
          @update:value="handleDateChange"
        />

        <NSelect
          v-model:value="searchForm.type"
          :options="taskTypeOptions"
          placeholder="分类"
          clearable
          style="width: 120px"
          @update:value="handleTypeChange"
        />

        <NSelect
          v-model:value="searchForm.status"
          placeholder="状态"
          clearable
          style="width: 120px"
          @update:value="handleStatusChange"
        >
          <NSelect-option value="0">已删除</NSelect-option>
          <NSelect-option value="1">待分配</NSelect-option>
          <NSelect-option value="2">未开始</NSelect-option>
          <NSelect-option value="3">进行中</NSelect-option>
          <NSelect-option value="4">已超时</NSelect-option>
          <NSelect-option value="5">已完成</NSelect-option>
          <NSelect-option value="9">已暂停</NSelect-option>
        </NSelect>

        <NSelect
          v-model:value="searchForm.emergenry"
          :options="emergenryOptions"
          placeholder="紧急程度"
          clearable
          style="width: 120px"
          @update:value="handleEmergenryChange"
        />

        <NButton type="primary" @click="handleExport">
          导出
        </NButton>
      </NSpace>
    </NCard>

    <div class="week-header">
      周工作安排表<span>（{{ weekString }}）</span>
    </div>

    <NCard>
      <NDataTable
        :columns="columns"
        :data="data"
        :loading="loading"
        :scroll="{ x: 2100 }"
        :pagination="false"
        row-key="id"
      >
        <template #createUser="{ row }">
          <span>{{ row.createUser?.name }}</span>
        </template>

        <template #title="{ row }">
          <div
            class="task-title"
            :style="{ color: row.color }"
            @click="handleDetail(row)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            {{ row.title }}
          </div>
        </template>

        <template #statusText="{ row }">
          <span :style="{ color: getStatusColor(row.status) }">
            {{ row.statusText }}
          </span>
        </template>
      </NDataTable>
    </NCard>

    <!-- 详情 -->
    <TaskMiniDetails ref="detailsRef" />

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="1"
      @ok="handleUserSelected"
    />
  </div>
</template>

<style scoped>
.taskmini-viewweek {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-card {
  border-radius: 12px;
}

.week-header {
  text-align: center;
  font-size: 18px;
  font-weight: bold;
  margin-bottom: 8px;
}

.week-header span {
  font-weight: normal;
  font-size: 14px;
  color: #909399;
}

.task-title {
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-title:hover {
  opacity: 0.8;
}
</style>
