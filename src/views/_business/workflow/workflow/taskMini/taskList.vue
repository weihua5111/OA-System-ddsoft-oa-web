<script setup lang="ts">
/**
 * TaskMini 任务列表组件
 * 对应j前端 taskMini/taskList.vue
 *
 * 功能:
 * 1. 搜索表单（关键词、人员、日期、分类等）
 * 2. 上周/本周/下周分组显示
 * 3. 已完成展开/收起
 * 4. 导出功能
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NDropdown,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { fetchTaskMiniExport, fetchTaskMiniExportAll } from '@/service/api/oa';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { $t } from '@/locales';
import UserSelector from '@/components/UserSelector.vue';
import TaskMiniListComponent from './listComponent.vue';
import TaskMiniDetails from './taskDetails.vue';

// 状态

const props = defineProps<{
  refresh?: number;
  showFlag?: boolean;
}>();

const emit = defineEmits<{
  (e: 'taskDetail', taskDetail: any): void;
  (e: 'refresh'): void;
}>();

defineOptions({ name: 'TaskMiniList' });

const message = useMessage();
const taskMiniStore = useTaskMiniStore();

/** 搜索标题 */
const searchTitle = ref('');

/** 搜索延迟定时器 */
const searchTimer = ref<number | null>(null);

/** 已完成展开状态 */
const doneFlag = ref(false);

/** 用户选择器引用 */
const userSelectorRef = ref();

/** 用户名称 */
const username = ref('');

/** 用户列表 */
const userList = ref<any[]>([]);

/** 日期 */
const searchDate = ref<number | null>(null);

/** 搜索表单 */
const searchForm = ref({
  searchType: '1',
  relatedType: '',
  status: '',
  joinType: undefined as string | undefined,
  title: undefined as string | undefined,
  searchUserId: undefined as string | undefined,
  searchDate: undefined as string | undefined,
  type: undefined as string | undefined,
  emergenry: undefined as string | undefined,
  favorites: '0',
  searchUnfinished: undefined as string | undefined,
  orderByType: '',
  orderByEmergenry: '',
  orderByPriority: '',
  // 排序下拉绑定字段（查询类型未声明，后端按 sort 接收）
  sort: undefined as string | undefined
});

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

/** 排序选项 */
const sortOptions = [
  { label: '新建时间正序', value: 'addTimeJust' },
  { label: '新建时间倒序', value: 'addTimeInverted' },
  { label: '优先级正序', value: 'priorityJust' },
  { label: '优先级倒序', value: 'priorityInverted' },
  { label: '开始时间正序', value: 'startTimeJust' },
  { label: '开始时间倒序', value: 'startTimeInverted' },
  { label: '截止时间正序', value: 'dealTimeJust' },
  { label: '超时时间正序', value: 'dealTimeInverted' },
  { label: '超时时间倒序', value: 'timeOutInverted' }
];

// 计算属性

/** 当前类型 */
const currentType = computed(() => {
  // 从siderActive解析当前类型
  const active = taskMiniStore.siderActive;
  if (active.startsWith('1-')) {
    const typeMap: Record<string, string> = {
      '1-0': '全部',
      '1-5': '未开始',
      '1-1': '进行中',
      '1-2': '已超时',
      '1-3': '已完成',
      '1-4': '被催办'
    };
    return typeMap[active] || '全部';
  }
  if (active.startsWith('2-')) {
    const typeMap: Record<string, string> = {
      '2-0': '全部',
      '2-5': '未开始',
      '2-1': '进行中',
      '2-2': '已超时',
      '2-3': '已完成',
      '2-4': '我新建'
    };
    return typeMap[active] || '全部';
  }
  if (active.startsWith('3-')) {
    const typeMap: Record<string, string> = {
      '3-1': '@我的',
      '3-2': '我抄送的',
      '3-3': '抄送我的'
    };
    return typeMap[active] || '';
  }
  return '';
});

/** 是否显示搜索栏 */
const showSearch = computed(() => {
  return props.showFlag && taskMiniStore.config?.listShowSearch === '1';
});

/** 是否区分上/本/下周 */
const diffWeek = computed(() => {
  return taskMiniStore.config?.funcDiffWeek === '1';
});

/** 是否收起已完成 */
const collapseFinished = computed(() => {
  return taskMiniStore.config?.funcCollFinish === '1';
});

// 监听

// 监听刷新
watch(
  () => props.refresh,
  () => {
    loadList();
  }
);

// 监听查询参数变化
watch(
  () => taskMiniStore.queryParams,
  () => {
    updateSearchForm();
    loadList();
  },
  { deep: true }
);

// 方法

/** 更新搜索表单 */
function updateSearchForm() {
  const params = taskMiniStore.queryParams;
  searchForm.value = {
    searchType: params.searchType || '1',
    relatedType: params.relatedType || '',
    status: params.status || '',
    joinType: params.joinType,
    title: params.title,
    searchUserId: params.searchUserId,
    searchDate: params.searchDate,
    type: params.type,
    emergenry: params.emergenry,
    favorites: params.favorites || '0',
    searchUnfinished: params.searchUnfinished,
    orderByType: taskMiniStore.config?.listSortType === '1' ? '1' : '',
    orderByEmergenry: taskMiniStore.config?.listSortEmergenry === '1' ? '1' : '',
    orderByPriority: taskMiniStore.config?.listSortPriority === '1' ? '1' : '',
    // 排序下拉绑定字段（ref 初始类型含 sort），刷新查询条件时保留当前选择
    sort: searchForm.value.sort
  };

  // 根据siderActive设置状态
  const active = taskMiniStore.siderActive;

  if (active.startsWith('1-')) {
    // 全部待办
    if (active === '1-0') {
      searchForm.value.status = '';
      searchForm.value.searchUnfinished = '1';
    } else if (active === '1-3') {
      searchForm.value.status = '5';
      searchForm.value.searchUnfinished = undefined;
    } else if (active === '1-5') {
      searchForm.value.status = '2';
    } else if (active === '1-1') {
      searchForm.value.status = '3';
    } else if (active === '1-2') {
      searchForm.value.status = '4';
    }
  } else if (active.startsWith('2-')) {
    // 我管理的
    searchForm.value.relatedType = '1';
    if (active === '2-0') {
      searchForm.value.status = '';
      searchForm.value.searchUnfinished = '1';
    } else if (active === '2-3') {
      searchForm.value.status = '5';
    } else if (active === '2-5') {
      searchForm.value.status = '2';
    } else if (active === '2-1') {
      searchForm.value.status = '3';
    } else if (active === '2-2') {
      searchForm.value.status = '4';
    } else if (active === '2-4') {
      searchForm.value.relatedType = '4';
    }
  } else if (active.startsWith('3-')) {
    if (active === '3-1') {
      searchForm.value.relatedType = '11';
    } else if (active === '3-2') {
      searchForm.value.joinType = '5';
    } else if (active === '3-3') {
      searchForm.value.joinType = '2';
    }
  }

  // 初始化已完成展开状态
  doneFlag.value = !collapseFinished.value;
}

/** 加载列表 */
function loadList() {
  // 各列表组件会自动响应searchForm变化
}

/** 搜索标题 */
function handleSearchTitle() {
  if (searchTimer.value) {
    clearTimeout(searchTimer.value);
  }
  searchTimer.value = window.setTimeout(() => {
    searchForm.value.title = searchTitle.value || undefined;
  }, 1200);
}

/** 清除标题搜索 */
function handleClearTitle() {
  searchTitle.value = '';
  searchForm.value.title = undefined;
}

/** 选择日期 */
function handleDateChange(date: number | null) {
  if (date) {
    const d = new Date(date);
    searchForm.value.searchDate = d.toISOString().slice(0, 10);
  } else {
    searchForm.value.searchDate = undefined;
  }
}

/** 选择用户 */
function handleChangeUser() {
  userSelectorRef.value?.show();
}

/** 用户选择回调 */
function handleUserSelected(data: any[]) {
  if (data && data.length > 0) {
    userList.value = data;
    searchForm.value.searchUserId = data[0].id;
    username.value = data[0].name;
  } else {
    userList.value = [];
    searchForm.value.searchUserId = undefined;
    username.value = '';
  }
}

/** 切换收藏 */
function handleToggleFav() {
  searchForm.value.favorites = searchForm.value.favorites === '1' ? '0' : '1';
}

/** 切换已完成展开 */
function handleToggleDone() {
  doneFlag.value = !doneFlag.value;
}

/** 完成任务回调 */
function handleFinishTask() {
  emit('refresh');
}

/** 取消完成回调 */
function handleCancelTask() {
  loadList();
  emit('refresh');
}

/** 查看详情 */
function handleDetail(event: any, type: string) {
  // 通过store或事件传递详情
  emit('taskDetail', event.item);
}

/** 导出菜单点击 */
function handleExportMenuClick(key: string) {
  if (key === 'all_data') {
    handleExportAll();
  } else {
    handleExportSearch();
  }
}

/** 导出全部数据 */
async function handleExportAll() {
  try {
    const exportRes = await fetchTaskMiniExportAll();
    const blob = exportRes.data;
    if (!blob) throw new Error('导出数据为空');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `任务列表-全部任务${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch (error: any) {
    message.error(error.message || '导出失败');
  }
}

/** 导出查询数据 */
async function handleExportSearch() {
  try {
    const params = { ...searchForm.value, pageSize: undefined };
    const exportRes = await fetchTaskMiniExport(params);
    const blob = exportRes.data;
    if (!blob) throw new Error('导出数据为空');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `任务列表-${currentType.value}${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch (error: any) {
    message.error(error.message || '导出失败');
  }
}

// 详情组件引用
const detailsRef = ref();
</script>

<template>
  <div class="taskmini-list">
    <!-- 搜索区域 -->
    <NCard v-if="showSearch" class="search-card">
      <NForm layout="inline">
        <NFormItem v-if="taskMiniStore.config?.searchShowKeyword === '1'">
          <NInput
            v-model:value="searchTitle"
            placeholder="标题"
            clearable
            @input="handleSearchTitle"
            @clear="handleClearTitle"
          />
        </NFormItem>

        <NFormItem v-if="taskMiniStore.config?.searchShowTeamworker === '1'">
          <NInput :value="username" placeholder="人员" readonly @click="handleChangeUser" />
        </NFormItem>

        <NFormItem v-if="taskMiniStore.config?.searchShowDate === '1'">
          <NDatePicker v-model:value="searchDate" type="date" clearable @update:value="handleDateChange" />
        </NFormItem>

        <NFormItem v-if="taskMiniStore.config?.searchShowType === '1'">
          <NSelect
            v-model:value="searchForm.type"
            :options="taskTypeOptions"
            placeholder="分类"
            clearable
            style="width: 150px"
          />
        </NFormItem>

        <NFormItem v-if="taskMiniStore.config?.searchShowEmergenry === '1'">
          <NSelect
            v-model:value="searchForm.emergenry"
            :options="emergenryOptions"
            placeholder="紧急程度"
            clearable
            style="width: 150px"
          />
        </NFormItem>

        <NFormItem>
          <NSelect
            v-model:value="searchForm.sort"
            :options="sortOptions"
            placeholder="排序"
            clearable
            style="width: 150px"
          />
        </NFormItem>

        <NFormItem>
          <NButton text @click="handleToggleFav">
            <NIcon :name="searchForm.favorites === '1' ? 'star' : 'star-outline'" aria-hidden="true" />
          </NButton>
        </NFormItem>

        <NFormItem>
          <NDropdown
            :options="[
              { label: '导出全部数据', key: 'all_data' },
              { label: '导出查询数据', key: 'search_data' }
            ]"
            @select="handleExportMenuClick"
          >
            <NButton type="primary">
              导出
              <NIcon name="chevron-down" aria-hidden="true" />
            </NButton>
          </NDropdown>
        </NFormItem>
      </NForm>
    </NCard>

    <!-- 列表区域 -->
    <div class="list-container">
      <!-- 不区分上/本/下周 -->
      <div v-if="!diffWeek && currentType !== '已完成'" class="list-section">
        <TaskMiniListComponent
          ref="allListRef"
          :search-form="searchForm"
          @finish="handleFinishTask"
          @detail="(e: any) => handleDetail(e, 'all')"
        />
      </div>

      <!-- 区分上/本/下周 -->
      <div v-if="diffWeek && currentType !== '已完成'">
        <!-- 上周及其他所有 -->
        <div class="list-section">
          <h3 class="section-title">上周及其他所有</h3>
          <TaskMiniListComponent
            :search-form="{ weekType: '1', ...searchForm }"
            @finish="handleFinishTask"
            @detail="(e: any) => handleDetail(e, 'lastWeek')"
          />
        </div>

        <!-- 本周 -->
        <div class="list-section">
          <h3 class="section-title current">本周</h3>
          <TaskMiniListComponent
            :search-form="{ weekType: '2', ...searchForm }"
            @finish="handleFinishTask"
            @detail="(e: any) => handleDetail(e, 'week')"
          />
        </div>

        <!-- 下周及其他所有 -->
        <div v-if="currentType !== '已超时'" class="list-section">
          <h3 class="section-title next">下周及其他所有</h3>
          <TaskMiniListComponent
            :search-form="{ weekType: '3', ...searchForm }"
            @finish="handleFinishTask"
            @detail="(e: any) => handleDetail(e, 'nextWeek')"
          />
        </div>
      </div>

      <!-- 已完成展开区域 -->
      <div
        v-if="
          currentType === '全部' ||
          currentType === '我新建' ||
          currentType === '@我的' ||
          currentType === '我抄送的' ||
          currentType === '抄送我的' ||
          currentType === '被催办'
        "
        class="done-toggle"
        role="button"
        tabindex="0"
        @click="handleToggleDone"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span v-if="!doneFlag">
          展开已完成
          <NIcon name="chevron-down" aria-hidden="true" />
        </span>
        <span v-else>
          收起已完成 ({{ taskMiniStore.doneCount }})
          <NIcon name="chevron-up" aria-hidden="true" />
        </span>
      </div>

      <!-- 已完成列表 -->
      <div v-if="doneFlag" class="list-section done-section">
        <TaskMiniListComponent
          :search-form="{ ...searchForm, status: '5', searchUnfinished: undefined }"
          @cancel="handleCancelTask"
          @detail="(e: any) => handleDetail(e, 'done')"
        />
      </div>
    </div>

    <!-- 任务详情弹窗 -->
    <TaskMiniDetails ref="detailsRef" @refresh="handleFinishTask" />

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="1" @ok="handleUserSelected" />
  </div>
</template>

<style scoped>
.taskmini-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-card {
  border-radius: 12px;
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.list-section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px;
}

.section-title {
  margin: 0 0 16px 0;
  padding-left: 10px;
  font-size: 14px;
  color: var(--text-3);
}

.section-title.current {
  color: #0065ff;
}

.section-title.next {
  color: #1abb00;
}

.done-toggle {
  text-align: center;
  color: #0065ff;
  background: rgb(var(--container-bg-color));
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
}

.done-toggle:hover {
  opacity: 0.8;
}

.done-section {
  margin-top: 16px;
}
</style>
