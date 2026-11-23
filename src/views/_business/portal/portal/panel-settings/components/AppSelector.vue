<script setup lang="ts">
/**
 * 应用选择器组件
 */
import { computed, ref } from 'vue';
import { NAvatar, NButton, NCheckbox, NGi, NGrid, NInput, NModal, NScrollbar, NSpace, useMessage } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';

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
const appList = computed<AppItem[]>(() => [
  {
    id: '1',
    appName: $t('portal.app.approvalFlow'),
    webIcon: '/icon/flow.png',
    appNoun: $t('portal.app.noun.approval')
  },
  { id: '2', appName: $t('portal.app.fileManage'), webIcon: '/icon/file.png', appNoun: $t('portal.app.noun.file') },
  {
    id: '3',
    appName: $t('portal.app.meetingManage'),
    webIcon: '/icon/meeting.png',
    appNoun: $t('portal.app.noun.meeting')
  },
  { id: '4', appName: $t('portal.app.taskCenter'), webIcon: '/icon/task.png', appNoun: $t('portal.app.noun.task') },
  {
    id: '5',
    appName: $t('portal.app.addressBook'),
    webIcon: '/icon/contact.png',
    appNoun: $t('portal.app.noun.addressBook')
  },
  {
    id: '6',
    appName: $t('portal.app.schedule'),
    webIcon: '/icon/schedule.png',
    appNoun: $t('portal.app.noun.schedule')
  },
  {
    id: '7',
    appName: $t('portal.app.projectManage'),
    webIcon: '/icon/project.png',
    appNoun: $t('portal.app.noun.project')
  },
  {
    id: '8',
    appName: $t('portal.app.knowledgeBase'),
    webIcon: '/icon/wiki.png',
    appNoun: $t('portal.app.noun.knowledge')
  },
  {
    id: '9',
    appName: $t('portal.app.dataAnalysis'),
    webIcon: '/icon/chart.png',
    appNoun: $t('portal.app.noun.analysis')
  },
  {
    id: '10',
    appName: $t('portal.app.announcement'),
    webIcon: '/icon/notice.png',
    appNoun: $t('portal.app.noun.announcement')
  }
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
      message.warning($t('portal.app.maxSelectLimit', { n: props.limit }));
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
    message.warning($t('portal.app.selectAtLeastOne'));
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
    :title="$t('portal.app.selectApp')"
    style="width: 600px"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <div class="app-selector">
      <!-- 搜索框 -->
      <div class="search-bar">
        <NInput v-model:value="searchKeyword" :placeholder="$t('portal.app.searchPlaceholder')" clearable>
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
        <div class="section-label">{{ $t('portal.app.selectedApps', { n: selectedApps.length }) }}</div>
        <div class="selected-apps">
          <div
            v-for="app in selectedApps"
            :key="app.id"
            class="selected-app-item"
            role="button"
            tabindex="0"
            @click="handleAppClick(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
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
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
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
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleConfirm">{{ $t('portal.common.ok') }}</NButton>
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
  color: var(--text-2);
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
  color: var(--text-3);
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
  background: rgb(var(--primary-color) / 0.06);
  border-color: rgb(var(--primary-color) / 0.06);
}

.app-item.selected {
  background: rgb(var(--primary-color) / 0.06);
  border-color: rgb(var(--primary-color));
}

.app-item-name {
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-noun {
  font-size: 11px;
  color: var(--text-3);
  background: var(--fill-3);
  padding: 2px 6px;
  border-radius: 3px;
}
</style>
