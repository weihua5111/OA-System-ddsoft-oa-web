<script setup lang="ts">
/**
 * 应用选择器组件
 */
import { computed, ref } from 'vue';
import { NAvatar, NButton, NCheckbox, NGi, NGrid, NInput, NModal, NScrollbar, NSpace, useMessage } from 'naive-ui';

interface AppItem {
  id: string;
  appName: string;
  webIcon?: string;
  appNoun?: string;
}

interface Props {
  show: boolean;
  multiple?: boolean;
  limit?: number;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  multiple: false,
  limit: 0
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', apps: AppItem[]): void;
}>();

const message = useMessage();

// 状态
const searchKeyword = ref('');
const selectedApps = ref<AppItem[]>([]);

// 模拟应用列表数据
const appList = ref<AppItem[]>([
  { id: '1', appName: '审批流程', webIcon: '/icon/flow.png', appNoun: '审批' },
  { id: '2', appName: '文件管理', webIcon: '/icon/file.png', appNoun: '文件' },
  { id: '3', appName: '会议管理', webIcon: '/icon/meeting.png', appNoun: '会议' },
  { id: '4', appName: '任务中心', webIcon: '/icon/task.png', appNoun: '任务' },
  { id: '5', appName: '通讯录', webIcon: '/icon/contact.png', appNoun: '通讯录' },
  { id: '6', appName: '日程安排', webIcon: '/icon/schedule.png', appNoun: '日程' },
  { id: '7', appName: '项目管理', webIcon: '/icon/project.png', appNoun: '项目' },
  { id: '8', appName: '知识库', webIcon: '/icon/wiki.png', appNoun: '知识' },
  { id: '9', appName: '数据分析', webIcon: '/icon/chart.png', appNoun: '分析' },
  { id: '10', appName: '公告通知', webIcon: '/icon/notice.png', appNoun: '公告' }
]);

// 过滤后的应用列表
const filteredAppList = computed(() => {
  if (!searchKeyword.value) {
    return appList.value;
  }
  const keyword = searchKeyword.value.toLowerCase();
  return appList.value.filter(
    app => app.appName.toLowerCase().includes(keyword) || app.appNoun?.toLowerCase().includes(keyword)
  );
});

// 方法
function handleAppClick(app: AppItem) {
  const index = selectedApps.value.findIndex(a => a.id === app.id);
  if (index > -1) {
    selectedApps.value.splice(index, 1);
  } else if (props.multiple) {
    if (props.limit > 0 && selectedApps.value.length >= props.limit) {
      message.warning(`最多只能选择 ${props.limit} 个应用`);
      return;
    }
    selectedApps.value.push(app);
  } else {
    selectedApps.value = [app];
  }
}

function isSelected(app: AppItem): boolean {
  return selectedApps.value.some(a => a.id === app.id);
}

function handleConfirm() {
  if (selectedApps.value.length === 0) {
    message.warning('请至少选择一个应用');
    return;
  }
  emit('confirm', selectedApps.value);
  emit('update:show', false);
}

function handleCancel() {
  emit('update:show', false);
}

function handleClose() {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="选择应用"
    style="width: 600px"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <div class="app-selector">
      <!-- 搜索框 -->
      <div class="search-bar">
        <NInput v-model:value="searchKeyword" placeholder="搜索应用名称..." clearable>
          <template #prefix>
            <NButton quaternary circle size="small" @click.stop>
              <template #icon>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NButton>
          </template>
        </NInput>
      </div>

      <!-- 已选应用 -->
      <div v-if="selectedApps.length > 0" class="selected-section">
        <div class="section-label">已选应用 ({{ selectedApps.length }})</div>
        <div class="selected-apps">
          <div
            v-for="app in selectedApps"
            :key="app.id"
            class="selected-app-item"
            role="button"
            tabindex="0"
            @click="handleAppClick(app)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NAvatar :size="24" :src="app.webIcon" />
            <span class="app-name">{{ app.appName }}</span>
            <NIcon :component="CloseOutline" size="14" class="close-icon" aria-hidden="true" />
          </div>
        </div>
      </div>

      <!-- 应用列表 -->
      <NScrollbar style="max-height: 350px">
        <div class="app-grid">
          <div
            v-for="app in filteredAppList"
            :key="app.id"
            class="app-item"
            :class="{ selected: isSelected(app) }"
            role="button"
            tabindex="0"
            @click="handleAppClick(app)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NCheckbox :checked="isSelected(app)" />
            <NAvatar :size="40" :src="app.webIcon" />
            <span class="app-item-name">{{ app.appName }}</span>
            <span v-if="app.appNoun" class="app-noun">{{ app.appNoun }}</span>
          </div>
        </div>
      </NScrollbar>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.app-selector {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-bar {
  padding: 0 4px;
}

.selected-section {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 12px;
}

.section-label {
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
}

.selected-apps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-app-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.selected-app-item:hover {
  background: #ffe6e6;
}

.selected-app-item .close-icon {
  color: #999;
}

.selected-app-item:hover .close-icon {
  color: #d03050;
}

.app-name {
  font-size: 12px;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 4px;
}

.app-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 2px solid transparent;
}

.app-item:hover {
  background: #f0f7ff;
  border-color: #e6f7ff;
}

.app-item.selected {
  background: #e6f7ff;
  border-color: #0088fe;
}

.app-item-name {
  font-size: 13px;
  color: #333;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-noun {
  font-size: 11px;
  color: #999;
  background: #f0f0f0;
  padding: 2px 6px;
  border-radius: 3px;
}
</style>
