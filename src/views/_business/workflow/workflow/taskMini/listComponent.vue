<script setup lang="ts">
/**
 * TaskMini 列表项组件
 * 对应j前端 taskMini/listComponent.vue
 *
 * 功能:
 * 1. 任务列表展示
 * 2. 收藏/取消收藏
 * 3. 完成任务/取消完成
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NList,
  NListItem,
  NPopover,
  NRate,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  type TaskMini,
  fetchTaskMiniCancelFav,
  fetchTaskMiniCancelFinish,
  fetchTaskMiniFav,
  fetchTaskMiniFinish,
  fetchTaskMiniList
} from '@/service/api/oa';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';

/** 列表行：在 TaskMini 上补充前端勾选态 checkFlag（运行时由列表映射生成） */
type TaskMiniRow = TaskMini & { checkFlag?: boolean };

// 属性

const props = defineProps<{
  searchForm: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'finish'): void;
  (e: 'cancel'): void;
  (e: 'detail', event: { item: TaskMini; pageNo: number }): void;
}>();

defineOptions({ name: 'TaskMiniListComponent' });

const message = useMessage();
const taskMiniStore = useTaskMiniStore();

// 状态

/** 加载状态 */
const dataLoading = ref(false);

/** 数据列表 */
const data = ref<TaskMiniRow[]>([]);

/** 总数 */
const total = ref(0);

/** 当前页 */
const pageNo = ref(1);

/** 每页大小 */
const pageSize = computed(() => {
  return taskMiniStore.config?.funcShowWpage === '1' ? 10 : -1;
});

// 监听

// 监听搜索表单变化
watch(
  () => props.searchForm,
  () => {
    pageNo.value = 1;
    loadData();
  },
  { deep: true, immediate: true }
);

// 方法

/** 加载数据 */
async function loadData() {
  dataLoading.value = true;
  try {
    const params = {
      ...props.searchForm,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    };
    const res = await fetchTaskMiniList(params);
    if (res.data?.list) {
      data.value = res.data.list.map((item: TaskMini) => ({
        ...item,
        checkFlag: item.status === '5'
      }));
      total.value = res.data.total || 0;

      // 如果是已完成列表，更新store中的已完成数量
      if (props.searchForm.status === '5') {
        taskMiniStore.doneCount = total.value;
      }
    }
  } catch (error: any) {
    message.error(error.message || '加载失败');
  } finally {
    dataLoading.value = false;
  }
}

/** 分页变化 */
function handlePageChange(page: number) {
  pageNo.value = page;
  loadData();
}

/** 切换完成状态 */
async function handleCheckChange(item: TaskMiniRow) {
  dataLoading.value = true;
  try {
    if (item.checkFlag) {
      // 取消完成
      await fetchTaskMiniCancelFinish(item.id);
      message.success('取消成功');
    } else {
      // 完成
      await fetchTaskMiniFinish(item.id);
      message.success('操作成功');
    }
    await taskMiniStore.refreshAllStats();
    emit('finish');
    loadData();
  } catch (error: any) {
    item.checkFlag = !item.checkFlag; // 恢复状态
    message.error(error.message || '操作失败');
  } finally {
    dataLoading.value = false;
  }
}

/** 收藏/取消收藏 */
async function handleToggleFav(item: TaskMini) {
  try {
    if (item.favorites === '1') {
      await fetchTaskMiniCancelFav(item.id);
      item.favorites = '0';
      message.success('已取消收藏');
    } else {
      await fetchTaskMiniFav(item.id);
      item.favorites = '1';
      message.success('收藏成功');
    }
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
}

/** 查看详情 */
function handleDetail(item: TaskMini) {
  item.readFlag = '1';
  emit('detail', { item, pageNo: pageNo.value });
}

/** 获取办理人员列表 */
function filterHandleUsers(workers: any[]): any[] {
  if (!workers) return [];
  return workers.filter(w => w.type === 1).map(w => w.teamWorker);
}

/** 获取办理人员（带状态） */
function filterHandleUsersWithStatus(workers: any[]): any[] {
  if (!workers) return [];
  return workers.filter(w => w.type === 1);
}

/** 检查是否可点击完成 */
function canCheckDone(workers: any[], createUserId: string): boolean {
  // 门店配置类型未声明 userId，运行时由后端配置下发，局部扩展读取
  const userId = (taskMiniStore.config as { userId?: string } | null | undefined)?.userId || '';
  if (createUserId === userId) return false;

  const handleUserIds = workers?.filter(w => w.type === 1).map(w => w.teamWorker?.id) || [];
  if (handleUserIds.includes(userId) && handleUserIds.length === 1) {
    return false;
  }
  return true;
}

/** 计算超时时长 */
function calculateOvertime(deadline: string, finishDate?: string): string {
  const end = new Date(deadline).getTime();
  const now = finishDate ? new Date(finishDate).getTime() : Date.now();
  if (now <= end) return '';

  const msec = now - end;
  const d = Math.floor(msec / 1000 / 60 / 60 / 24);
  const h = Math.floor((msec / 1000 / 60 / 60) % 24);
  const m = Math.floor((msec / 1000 / 60) % 60);

  return `${d}天${h > 9 ? h : `0${h}`}小时${m > 9 ? m : `0${m}`}分钟`;
}

/** 格式化标签 */
function formatLabel(label: string): string[] {
  if (!label) return [];
  return label.split('|').filter(Boolean);
}

/** 获取状态颜色 */
function getStatusColor(status: string): string {
  const colorMap: Record<string, string> = {
    '0': '#909399',
    '1': '#1890ff',
    '2': '#fa8c16',
    '3': '#1890ff',
    '4': '#fa8c16',
    '5': '#52c41a',
    '9': '#e6a23c'
  };
  return colorMap[status] || '#909399';
}

/** 获取状态文本 */
function getStatusText(status: string): string {
  const textMap: Record<string, string> = {
    '0': '已删除',
    '1': '待分配',
    '2': '未开始',
    '3': '进行中',
    '4': '已超时',
    '5': '已完成',
    '9': '已暂停'
  };
  return textMap[status] || status;
}
</script>

<template>
  <div class="taskmini-list-component">
    <NSpin :show="dataLoading">
      <NList>
        <NListItem v-for="item in data" :key="item.id" class="task-item">
          <!-- 操作区域 -->
          <template #suffix>
            <div class="task-actions">
              <!-- 收藏按钮 -->
              <NButton text @click="handleToggleFav(item)">
                <i
                  class="anticon"
                  :class="[item.favorites === '1' ? 'anticon-star' : 'anticon-star-o']"
                  :style="{ color: '#ff9f47', fontSize: '16px' }"
                />
              </NButton>
            </div>
          </template>

          <!-- 任务内容 -->
          <div class="task-content">
            <!-- 勾选框 + 标题 -->
            <div class="task-header">
              <NCheckbox
                v-model:checked="item.checkFlag"
                :disabled="canCheckDone(item.oaTaskTeamWorkerList, item.createUser?.id)"
                @change="handleCheckChange(item)"
              />

              <!-- 新建人头像 -->
              <NTooltip v-if="taskMiniStore.config?.createMember === '1' && item.createUser">
                <template #trigger>
                  <NAvatar
                    :size="24"
                    :src="item.createUser.photo ? `/api${item.createUser.photo}` : undefined"
                    class="user-avatar"
                  />
                </template>
                {{ item.createUser.name }}
              </NTooltip>

              <!-- 未读标记 -->
              <NTag v-if="item.readFlag === '0'" type="error" size="small">未读</NTag>

              <!-- 标题 -->
              <div
                class="task-title"
                role="button"
                tabindex="0"
                @click="handleDetail(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <span v-html="sanitizeRichTextHtml(item.titleLable)" />
              </div>
            </div>

            <!-- 任务描述 -->
            <div v-if="taskMiniStore.config?.listShowStatus === '1'" class="task-desc">
              <NTooltip v-if="filterHandleUsersWithStatus(item.oaTaskTeamWorkerList).length >= 2">
                <template #trigger>
                  <div class="user-status-preview">
                    <span
                      v-for="(worker, idx) in filterHandleUsersWithStatus(item.oaTaskTeamWorkerList).slice(0, 3)"
                      :key="idx"
                    >
                      {{ worker.teamWorker?.name }}
                      <span :style="{ color: getStatusColor(worker.taskStatus) }">
                        ({{
                          worker.taskStatus === '0'
                            ? '未开始'
                            : worker.taskStatus === '1'
                              ? '进行中'
                              : worker.taskStatus === '3'
                                ? '已完成'
                                : '已超时'
                        }})
                      </span>
                    </span>
                  </div>
                </template>
                <div>
                  <div v-for="(worker, idx) in filterHandleUsersWithStatus(item.oaTaskTeamWorkerList)" :key="idx">
                    {{ worker.teamWorker?.name }} ({{ getStatusText(worker.taskStatus) }})
                  </div>
                </div>
              </NTooltip>
            </div>
          </div>

          <!-- 任务信息区域 -->
          <div class="task-info">
            <!-- 办理人头像列表 -->
            <div v-if="taskMiniStore.config?.listShowMember === '1'" class="handler-avatars">
              <NTooltip v-for="(user, idx) in filterHandleUsers(item.oaTaskTeamWorkerList).slice(0, 6)" :key="user.id">
                <template #trigger>
                  <NAvatar
                    :size="34"
                    :src="user.photo ? `/api${user.photo}` : undefined"
                    :style="{ border: '2px solid #fff', marginRight: '-12px' }"
                  />
                </template>
                {{ user.name }}
              </NTooltip>
              <NAvatar
                v-if="filterHandleUsers(item.oaTaskTeamWorkerList).length > 6"
                :size="34"
                style="background: #fde3cf; color: #f56a00"
              >
                +{{ filterHandleUsers(item.oaTaskTeamWorkerList).length - 6 }}
              </NAvatar>
            </div>

            <!-- 标签 -->
            <div v-if="taskMiniStore.config?.listShowTag === '1'" class="task-tags">
              <NTag
                v-for="(tag, idx) in formatLabel(item.label)"
                :key="idx"
                type="default"
                :color="{ color: '#fff0f6', textColor: '#eb2f96', borderColor: '#ffadd2' }"
              >
                {{ tag }}
              </NTag>
            </div>

            <!-- 分类 -->
            <NTag v-if="taskMiniStore.config?.listShowType === '1' && item.type" type="info">
              {{ item.type }}
            </NTag>

            <!-- 清单 -->
            <NTag v-if="item.workNode" type="primary">
              {{ item.workNode.fullName }}
            </NTag>

            <!-- 紧急程度 -->
            <NTag
              v-if="taskMiniStore.config?.listShowEmergenry === '1' && item.emergenry"
              :type="item.emergenry === '3' ? 'error' : item.emergenry === '2' ? 'warning' : 'default'"
            >
              {{ item.emergenry === '1' ? '一般' : item.emergenry === '2' ? '紧急' : '非常紧急' }}
            </NTag>

            <!-- 超时信息 -->
            <NTooltip v-if="taskMiniStore.config?.listShowOvertime === '1'">
              <template #trigger>
                <div class="overtime-info">
                  <NTag
                    v-if="item.status !== '5'"
                    :type="!item.deadline || new Date(item.deadline).getTime() > Date.now() ? 'success' : 'warning'"
                  >
                    {{
                      !item.deadline || new Date(item.deadline).getTime() > Date.now()
                        ? '正常'
                        : `已超时 ${calculateOvertime(item.deadline, item.finishDate)}`
                    }}
                  </NTag>
                  <NTag
                    v-else-if="item.status === '5'"
                    :type="
                      !item.finishDate || new Date(item.finishDate).getTime() <= new Date(item.deadline).getTime()
                        ? 'success'
                        : 'warning'
                    "
                  >
                    {{
                      !item.finishDate || new Date(item.finishDate).getTime() <= new Date(item.deadline).getTime()
                        ? '正常完成'
                        : `超时 ${calculateOvertime(item.deadline, item.finishDate)} 完成`
                    }}
                  </NTag>
                </div>
              </template>
            </NTooltip>

            <!-- 优先级 -->
            <NRate
              v-if="taskMiniStore.config?.listShowPriority === '1' && item.priority && item.priority !== '0'"
              :value="Number(item.priority)"
              readonly
            />

            <!-- 开始时间 -->
            <span v-if="item.startDate">开始：{{ item.startDate }}</span>

            <!-- 截止时间 -->
            <span v-if="taskMiniStore.config?.listShowDeadline === '1' && item.deadline">
              截止：{{ item.deadline }}
            </span>
          </div>
        </NListItem>
      </NList>
    </NSpin>

    <!-- 分页 -->
    <div v-if="taskMiniStore.config?.funcShowWpage === '1' && total > 0" class="pagination">
      <NPagination
        v-model:page="pageNo"
        :page-count="Math.ceil(total / pageSize)"
        :page-slot="5"
        show-quick-jumper
        @update:page="handlePageChange"
      />
    </div>
  </div>
</template>

<style scoped>
.taskmini-list-component {
  min-height: 200px;
}

.task-item {
  padding: 12px 16px;
  cursor: pointer;
}

.task-item:hover {
  background: var(--hover-bg-color);
}

.task-actions {
  display: flex;
  align-items: center;
}

.task-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-avatar {
  cursor: pointer;
}

.task-title {
  max-width: 500px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.task-title:hover {
  opacity: 0.8;
}

.task-desc {
  padding-left: 32px;
}

.user-status-preview {
  display: inline;
  max-width: 500px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.handler-avatars {
  display: flex;
  align-items: center;
}

.task-tags {
  display: flex;
  gap: 4px;
}

.overtime-info {
  display: inline-block;
}

.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding: 0 16px;
}
</style>
