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
const styleOptions = [
  { label: '样式1', value: '1' },
  { label: '样式2', value: '2' },
  { label: '样式3', value: '3' }
];

// 布局选项
const layoutOptions = [
  { label: '左右', value: '1' },
  { label: '上下', value: '2' }
];

// 应用列表（模拟数据）
const appList = ref<AppItem[]>([
  { id: '1', appName: '审批流程', webIcon: '/icon/flow.png', num: 5 },
  { id: '2', appName: '文件管理', webIcon: '/icon/file.png' },
  { id: '3', appName: '会议管理', webIcon: '/icon/meeting.png', num: 2 },
  { id: '4', appName: '任务中心', webIcon: '/icon/task.png', num: 8 },
  { id: '5', appName: '通讯录', webIcon: '/icon/contact.png' },
  { id: '6', appName: '日程安排', webIcon: '/icon/schedule.png', num: 3 }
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
        <label>选择应用</label>
        <div class="selected-apps">
          <span v-if="formData.appList.length === 0" class="placeholder">请选择应用</span>
          <template v-else>
            <NBadge v-for="app in formData.appList" :key="app.id" :value="app.num" :max="99" :offset="[10, -5]">
              <div
                class="selected-app-item"
                role="button"
                tabindex="0"
                @click="handleRemoveApp(app)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <NAvatar :size="24" :src="app.webIcon" @error="handleAppIconError" />
                <span class="app-name">{{ app.appName }}</span>
              </div>
            </NBadge>
          </template>
        </div>
      </div>

      <div class="config-item">
        <label>应用列表</label>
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
            <label>显示样式</label>
            <NSelect v-model:value="formData.style" :options="styleOptions" />
          </div>
        </NGi>
        <NGi>
          <div class="config-item">
            <label>布局方式</label>
            <NSelect v-model:value="formData.layout" :options="layoutOptions" />
          </div>
        </NGi>
        <NGi>
          <div class="config-item">
            <label>显示分类</label>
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
  color: #666;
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
  color: #999;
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
  background: #f0f7ff;
}

.app-item.selected {
  background: #e6f7ff;
}

.app-item-name {
  font-size: 12px;
  color: #333;
  text-align: center;
  max-width: 70px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
