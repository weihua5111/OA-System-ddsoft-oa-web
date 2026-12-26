<script setup lang="ts">
/**
 * TaskMini 日历视图
 * 对应j前端 taskMini/viewCalendarRouter.vue
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import {
  NButton,
  NCalendar,
  NCard,
  NEmpty,
  NIcon,
  NInput,
  NPopover,
  NScrollbar,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import {
  fetchTaskMiniCalendarCount,
  fetchTaskMiniCategoryDelete,
  fetchTaskMiniCategoryList,
  fetchTaskMiniCategorySave,
  fetchTaskMiniList
} from '@/service/api/oa';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { $t } from '@/locales';
import UserSelector from '@/components/UserSelector.vue';
import TaskMiniAddMatter from './addMatter.vue';

defineOptions({ name: 'TaskMiniViewCalendar' });

const message = useMessage();
const taskMiniStore = useTaskMiniStore();

// 状态

/** 搜索标题 */
const searchTitle = ref('');

/** 选中的日期 */
const activeDate = ref('');

/** 日期时间戳 */
const timeStamp = ref(0);

/** 搜索用户列表 */
const searchUserList = ref<any[]>([]);

/** 用户名称 */
const usersName = ref('');

/** 日历红点列表 */
const dotList = ref<string[]>([]);

/** 日历分类列表 */
const categoryList = ref<any[]>([]);

/** 搜索加载态（原脚本引用了未声明的 loading） */
const loading = ref(false);

/** 日历高度 */
const calendarHeight = computed(() => {
  return 'calc(89vh - 3px)';
});

// 组件引用
const calendarRef = ref();
const addMatterRef = ref();
const userSelectorRef = ref();

// 生命周期

onMounted(async () => {
  activeDate.value = formatDate(new Date());
  await loadCategoryList();
  initDotList();
});

// 方法

/** 格式化日期 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 检查日期是否有红点 */
function hasDot(date: Date): boolean {
  return dotList.value.includes(formatDate(date));
}

/** 初始化红点列表 */
async function initDotList() {
  try {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const res = await fetchTaskMiniCalendarCount({
      beginCreateDate: `${formatDate(firstDay)} 00:00:00`,
      endCreateDate: `${formatDate(lastDay)} 23:59:59`
    });

    if (res.data) {
      dotList.value = res.data.map((item: any) => item.date);
    }
  } catch (error) {
    console.error('加载红点列表失败', error);
  }
}

/** 加载分类列表 */
async function loadCategoryList() {
  try {
    const res = await fetchTaskMiniCategoryList();
    if (res.data) {
      categoryList.value = res.data.map((item: any) => ({
        id: item.id,
        title: item.matter,
        color: item.data,
        check: true
      }));
    }
  } catch (error) {
    console.error('加载分类列表失败', error);
  }
}

/** 日期变化（NCalendar update:value 回传时间戳） */
function handleDateChange(value: number) {
  timeStamp.value = value;
  activeDate.value = formatDate(new Date(value));
  // 刷新日历数据
  loadDateData();
}

/** 面板变化（NCalendar panel-change 回传 { year, month }，month 为 0 基） */
function handlePanelChange(info: { year: number; month: number }) {
  activeDate.value = formatDate(new Date(info.year, info.month, 1));
  initDotList();
  // 刷新日历数据
  loadDateData();
}

/** 加载日期数据 */
async function loadDateData() {
  if (!activeDate.value) return;

  try {
    // 调用API加载指定日期的任务数据
    const result = await fetchTaskMiniList({
      beginCreateDate: `${activeDate.value} 00:00:00`,
      endCreateDate: `${activeDate.value} 23:59:59`,
      pageNo: 1,
      pageSize: 50
    });

    if (result.data && result.data.list) {
      // 更新store中的任务列表
      taskMiniStore.taskList = result.data.list;
    }
  } catch {
    console.error('加载日期数据失败');
  }
}

/** 搜索标题 */
async function handleSearch() {
  if (!searchTitle.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }

  loading.value = true;
  try {
    // 调用API搜索任务
    const result = await fetchTaskMiniList({
      keyword: searchTitle.value,
      pageNo: 1,
      pageSize: 20
    } as Parameters<typeof fetchTaskMiniList>[0] & { keyword?: string });

    if (result.data && result.data.list) {
      // 更新搜索结果
      taskMiniStore.taskList = result.data.list;
      message.success(`找到 ${result.data.list.length} 条结果`);
    } else {
      taskMiniStore.taskList = [];
      message.info('未找到匹配的任务');
    }
  } catch {
    message.error('搜索失败，请重试');
  } finally {
    loading.value = false;
  }
}

/** 清除搜索 */
function handleClearSearch() {
  searchTitle.value = '';
  // 重新加载数据
  loadDateData();
}

/** 切换用户选择 */
function handleChangeUser() {
  userSelectorRef.value?.show(searchUserList.value);
}

/** 用户选择回调 */
function handleUserSelected(data: any[]) {
  if (data && data.length > 0) {
    searchUserList.value = data;
    usersName.value = data.map(u => u.name).join('、');
  } else {
    searchUserList.value = [];
    usersName.value = '';
  }
}

/** 清除用户 */
function handleClearUser() {
  searchUserList.value = [];
  usersName.value = '';
}

/** 新建任务 */
function handleAddTask() {
  // 打开新建任务弹窗
  addMatterRef.value?.show();
}

/** 新建分类 */
function handleAddCategory() {
  addMatterRef.value?.show();
}

/** 编辑分类 */
function handleEditCategory(item: any) {
  addMatterRef.value?.show(item);
}

/** 删除分类 */
async function handleDeleteCategory(item: any) {
  try {
    await fetchTaskMiniCategoryDelete(item.id);
    message.success('删除成功');
    await loadCategoryList();
  } catch (error: any) {
    message.error(error.message || '删除失败');
  }
}

/** 切换分类勾选 */
function handleToggleCheck(item: any) {
  item.check = !item.check;
  // 更新分类列表到 store（store 仅暴露 categoryList 状态，无 setCategoryList action，直接赋值）
  taskMiniStore.categoryList = categoryList.value;
}

/** 保存分类回调 */
async function handleCategorySaved() {
  await loadCategoryList();
}

/** 获取日期红点 */
function getDateCellRender(date: Date) {
  const dateStr = formatDate(date);
  const hasDot = dotList.value.includes(dateStr);
  return {
    dot: hasDot
  };
}
</script>

<template>
  <div class="taskmini-viewcalendar">
    <div class="calendar-container">
      <!-- 左侧日历卡片 -->
      <NCard class="calendar-card" :style="{ height: calendarHeight }">
        <div class="calendar-header">
          <NInput v-model:value="searchTitle" placeholder="搜索日程" clearable @input="handleSearch">
            <template #prefix>
              <NIcon name="search" aria-hidden="true" />
            </template>
            <template #suffix>
              <NIcon
                v-if="searchTitle"
                name="close-circle"
                class="clear-icon"
                aria-hidden="true"
                @click="handleClearSearch"
              />
              <NIcon
                :name="searchUserList.length > 0 ? 'filter' : 'filter-outline'"
                :style="{ color: searchUserList.length > 0 ? '#0065ff' : undefined }"
                @click="handleChangeUser"
              />
            </template>
          </NInput>

          <NButton circle type="primary" @click="handleAddTask">
            <NIcon name="plus" aria-hidden="true" />
          </NButton>

          <NInput v-if="usersName" :value="usersName" readonly placeholder="选择人员">
            <template #prefix>
              <NIcon name="user" aria-hidden="true" />
            </template>
            <template #suffix>
              <NIcon name="close" aria-hidden="true" @click="handleClearUser" />
            </template>
          </NInput>
        </div>

        <NCalendar
          :value="timeStamp"
          :is-date-disabled="() => false"
          @update:value="handleDateChange"
          @panel-change="handlePanelChange"
        >
          <template #default="{ year, month, date }">
            <div class="date-cell">
              <span class="date-cell__num">{{ date }}</span>
              <span v-if="hasDot(new Date(year, month, date))" class="dot" />
            </div>
          </template>
        </NCalendar>

        <div class="category-section">
          <div class="category-header">
            <NTag type="info">分类管理</NTag>
            <NButton text type="primary" @click="handleAddCategory">
              <NIcon name="plus" aria-hidden="true" />
              新建分类
            </NButton>
          </div>

          <NScrollbar style="max-height: calc(100vh - 420px)">
            <div class="category-list">
              <div v-for="item in categoryList" :key="item.id" class="category-item">
                <div
                  class="category-check"
                  role="button"
                  tabindex="0"
                  @click="handleToggleCheck(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="check-box" :style="{ background: item.check ? item.color : '#d9d9d9' }" />
                  <span :style="{ color: item.check ? item.color : '#909399' }">
                    {{ item.title }}
                  </span>
                </div>
                <div class="category-actions">
                  <NIcon name="edit" aria-hidden="true" @click="handleEditCategory(item)" />
                  <NIcon name="delete" aria-hidden="true" @click="handleDeleteCategory(item)" />
                </div>
              </div>

              <NEmpty v-if="categoryList.length === 0" description="暂无分类" />
            </div>
          </NScrollbar>
        </div>
      </NCard>

      <!-- 右侧日历内容 -->
      <NCard class="calendar-content-card" :style="{ height: calendarHeight }">
        <template #header>
          <span>{{ activeDate }}</span>
        </template>
        <!-- 日历组件占位（需要集成第三方日历组件） -->
        <div class="calendar-placeholder">
          <NEmpty description="日历内容区域">
            <template #extra>
              <NButton type="primary" size="small">新建任务</NButton>
            </template>
          </NEmpty>
        </div>
      </NCard>
    </div>

    <!-- 新建分类弹窗 -->
    <TaskMiniAddMatter ref="addMatterRef" @saved="handleCategorySaved" />

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @ok="handleUserSelected" />
  </div>
</template>

<style scoped>
.taskmini-viewcalendar {
  height: 100%;
}

.calendar-container {
  display: flex;
  gap: 16px;
  height: 100%;
}

.calendar-card {
  width: 270px;
  flex-shrink: 0;
  overflow: hidden;
}

.calendar-header {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  align-items: center;
}

.calendar-header .n-input {
  flex: 1;
}

.clear-icon {
  cursor: pointer;
}

.date-cell {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f81d22;
}

.category-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.category-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.category-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
}

.category-item:hover {
  background: var(--hover-bg-color);
}

.category-check {
  display: flex;
  align-items: center;
  gap: 8px;
}

.check-box {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  transition: background 0.2s;
}

.category-actions {
  display: none;
  gap: 8px;
}

.category-item:hover .category-actions {
  display: flex;
}

.calendar-content-card {
  flex: 1;
  overflow: hidden;
}

.calendar-placeholder {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
}
</style>
