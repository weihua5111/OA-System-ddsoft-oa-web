<script setup lang="ts">
/**
 * 应用面板配置组件
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCarousel,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSelect,
  NSpace,
  NSwitch,
  NUpload,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';

interface AppItem {
  id: string;
  appName: string;
  webIcon: string;
  num?: number;
}

const props = defineProps<{
  modelValue?: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

const message = useMessage();

// 状态
const formData = ref({
  appName: '',
  appList: [] as AppItem[],
  style: '1',
  isShowClassify: true,
  layout: '1',
  isAdd: false
});

// 样式选项
const styleOptions = computed(() => [
  { label: $t('portal.panel.style.style1'), value: '1' },
  { label: $t('portal.panel.style.style2'), value: '2' },
  { label: $t('portal.panel.style.style3'), value: '3' }
]);

// 布局选项
const layoutOptions = computed(() => [
  { label: $t('portal.panel.layout.leftRight'), value: '1' },
  { label: $t('portal.panel.layout.topBottom'), value: '2' }
]);

// 应用列表（模拟数据）
const appList = computed<AppItem[]>(() => [
  { id: '1', appName: $t('portal.app.approvalFlow'), webIcon: '/icon/flow.png', num: 5 },
  { id: '2', appName: $t('portal.app.fileManage'), webIcon: '/icon/file.png' },
  { id: '3', appName: $t('portal.app.meetingManage'), webIcon: '/icon/meeting.png', num: 2 },
  { id: '4', appName: $t('portal.app.taskCenter'), webIcon: '/icon/task.png', num: 8 },
  { id: '5', appName: $t('portal.app.addressBook'), webIcon: '/icon/contact.png' },
  { id: '6', appName: $t('portal.app.schedule'), webIcon: '/icon/schedule.png', num: 3 }
]);

// 计算属性
const selectedApps = computed(() => {
  return formData.value.appList.map(app => app.appName).join('、');
});

// 每页显示数量
const pageSize = ref(10);
const pages = computed(() => {
  const result: AppItem[][] = [];
  for (let i = 0; i < appList.value.length; i += pageSize.value) {
    result.push(appList.value.slice(i, i + pageSize.value));
  }
  return result;
});

// 方法
function handleAppSelect(app: AppItem) {
  const exists = formData.value.appList.find(a => a.id === app.id);
  if (exists) {
    formData.value.appList = formData.value.appList.filter(a => a.id !== app.id);
  } else {
    formData.value.appList.push(app);
  }
  emit('update:modelValue', formData.value);
}

function handleRemoveApp(app: AppItem) {
  formData.value.appList = formData.value.appList.filter(a => a.id !== app.id);
  emit('update:modelValue', formData.value);
}

function handleAppIconError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/default-app.png';
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
  }
});
</script>

<template>
  <div class="app-panel-config">
    <div class="config-section">
      <div class="config-item">
        <label>{{ $t('portal.app.selectApp') }}</label>
        <div class="selected-apps">
          <span v-if="formData.appList.length === 0" class="placeholder">
            {{ $t('portal.app.selectAppPlaceholder') }}
          </span>
          <template v-else>
            <NBadge v-for="app in formData.appList" :key="app.id" :value="app.num" :max="99" :offset="[10, -5]">
              <div
                class="selected-app-item"
                role="button"
                tabindex="0"
                @click="handleRemoveApp(app)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NAvatar :size="24" :src="app.webIcon" @error="handleAppIconError" />
                <span class="app-name">{{ app.appName }}</span>
              </div>
            </NBadge>
          </template>
        </div>
      </div>

      <div class="config-item">
        <label>{{ $t('portal.app.appList') }}</label>
        <NCarousel
          :interval="0"
          :dots="pages.length > 1 ? undefined : false"
          :arrow="pages.length > 1 ? 'hover' : false"
        >
          <div v-for="(page, index) in pages" :key="index" class="app-page">
            <div
              v-for="app in page"
              :key="app.id"
              class="app-item"
              :class="{ selected: formData.appList.some(a => a.id === app.id) }"
              @click="handleAppSelect(app)"
            >
              <NBadge :value="app.num" :max="99" :offset="[15, -5]" :show="!!app.num">
                <NAvatar :size="48" :src="app.webIcon" @error="handleAppIconError" />
              </NBadge>
              <span class="app-item-name">{{ app.appName }}</span>
            </div>
          </div>
        </NCarousel>
      </div>

      <NGrid :cols="3" :x-gap="12">
        <NGi>
          <div class="config-item">
            <label>{{ $t('portal.panel.displayStyle') }}</label>
            <NSelect v-model:value="formData.style" :options="styleOptions" />
          </div>
        </NGi>
        <NGi>
          <div class="config-item">
            <label>{{ $t('portal.panel.layoutType') }}</label>
            <NSelect v-model:value="formData.layout" :options="layoutOptions" />
          </div>
        </NGi>
        <NGi>
          <div class="config-item">
            <label>{{ $t('portal.panel.showCategory') }}</label>
            <NSwitch v-model:value="formData.isShowClassify" />
          </div>
        </NGi>
      </NGrid>
    </div>
  </div>
</template>

<style scoped>
.app-panel-config {
  padding: 12px 0;
}

.config-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.config-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.config-item label {
  font-size: 13px;
  color: var(--text-2);
}

.selected-apps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 40px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.placeholder {
  color: var(--text-3);
  font-size: 13px;
}

.selected-app-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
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

.app-name {
  font-size: 12px;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-page {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 80px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.app-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.app-item.selected {
  background: rgb(var(--primary-color) / 0.06);
}

.app-item-name {
  font-size: 12px;
  color: var(--text-1);
  text-align: center;
  max-width: 70px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
