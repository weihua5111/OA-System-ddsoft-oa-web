<script setup lang="ts">
/**
 * 组合面板配置组件
 * 多面板组合布局
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NFormItem, NGi, NGrid, NIcon, NInput, NSelect, NSpace, NSwitch, useMessage } from 'naive-ui';
import { $t } from '@/locales';
import AppSelector from './AppSelector.vue';
import ImageUpload from './ImageUpload.vue';

interface Props {
  modelValue?: Record<string, any>;
  panelList?: Array<{ id: string; name: string; type: string }>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({}),
  panelList: () => []
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

const message = useMessage();

// 模拟面板列表（用于选择组合的面板）
const availablePanels = computed(() => [
  { id: 'p1', name: $t('portal.compose.quickApp'), type: 'appPanel' },
  { id: 'p2', name: $t('portal.compose.todoTask'), type: 'apptodoPanel' },
  { id: 'p3', name: $t('portal.compose.newsFeed'), type: 'columnPanel' },
  { id: 'p4', name: $t('portal.compose.dataStats'), type: 'dataPanel' },
  { id: 'p5', name: $t('portal.compose.userInfo'), type: 'avatarPanel' },
  { id: 'p6', name: $t('portal.compose.imageAlbum'), type: 'atlasPanel' },
  { id: 'p7', name: $t('portal.compose.scheduleCalendar'), type: 'calendarPanel' },
  { id: 'p8', name: $t('portal.compose.messageNotice'), type: 'messagePanel' }
]);

// 状态
const formData = ref({
  selectedPanels: [] as string[],
  layout: '1', // 1: 上左 2: 左 3: 上右
  style: '1', // 样式1/样式2
  moreShow: true,
  moreName: $t('portal.panel.viewMore'),
  moreType: '1',
  moreLink: '',
  moreAppName: '',
  moreAppList: {} as { id: string; name: string; webIcon?: string },
  moreIcon: [] as string[]
});

// tab布局选项
const layoutOptions = computed(() => [
  { label: $t('portal.compose.layout.topLeft'), value: '1' },
  { label: $t('portal.compose.layout.left'), value: '2' },
  { label: $t('portal.compose.layout.topRight'), value: '3' }
]);

// tab样式选项
const styleOptions = computed(() => [
  { label: $t('portal.panel.style.style1'), value: '1' },
  { label: $t('portal.panel.style.style2'), value: '2' }
]);

// 显示更多打开方式选项
const moreTypeOptions = computed(() => [
  { label: $t('portal.panel.moreTypeUrl'), value: '1' },
  { label: $t('portal.panel.moreTypeApp'), value: '2' }
]);

// 选择器状态
const showAppSelector = ref(false);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function handlePanelChange(values: string[]) {
  formData.value.selectedPanels = values;
  updateValue();
}

function handleSelectMoreApp() {
  showAppSelector.value = true;
}

function handleAppSelect(apps: Array<{ id: string; appName: string; webIcon?: string }>) {
  if (apps.length > 0) {
    formData.value.moreAppName = apps[0].appName;
    formData.value.moreAppList = apps[0];
    updateValue();
  }
}

function handleMoreIconChange(urls: string[]) {
  formData.value.moreIcon = urls;
  updateValue();
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
  }
  // 如果有传入面板列表，使用传入的
  if (props.panelList && props.panelList.length > 0) {
    availablePanels.value = [...availablePanels.value, ...props.panelList];
  }
});
</script>

<template>
  <div class="compose-panel-config">
    <!-- 选择面板 -->
    <div class="panel-section">
      <NFormItem :label="$t('portal.compose.selectPanel')">
        <NSelect
          :value="formData.selectedPanels"
          :options="availablePanels.map(p => ({ label: p.name, value: p.id }))"
          multiple
          :placeholder="$t('portal.compose.selectPanelPlaceholder')"
          filterable
          @update:value="handlePanelChange"
        />
      </NFormItem>
    </div>

    <!-- 布局和样式配置 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- tab布局 -->
      <NGi>
        <NFormItem :label="$t('portal.compose.tabLayout')">
          <NSelect
            v-model:value="formData.layout"
            :options="layoutOptions"
            :placeholder="$t('portal.compose.selectLayoutPlaceholder')"
          />
        </NFormItem>
      </NGi>

      <!-- tab样式 -->
      <NGi>
        <NFormItem :label="$t('portal.compose.tabStyle')">
          <NSelect
            v-model:value="formData.style"
            :options="styleOptions"
            :placeholder="$t('portal.atlas.selectStylePlaceholder')"
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 显示更多配置 -->
    <div class="more-section">
      <div class="section-title">{{ $t('portal.panel.moreConfig') }}</div>
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem :label="$t('portal.panel.viewMore')">
            <NSwitch v-model:value="formData.moreShow" />
            <NInput
              v-model:value="formData.moreName"
              :placeholder="$t('portal.panel.customNamePlaceholder')"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem :label="$t('portal.panel.openMode')">
            <NSelect
              v-model:value="formData.moreType"
              :options="moreTypeOptions"
              :disabled="!formData.moreShow"
              style="width: 100px"
            />
            <NInput
              v-if="formData.moreType === '2'"
              :value="formData.moreAppName"
              :placeholder="$t('portal.app.selectAppPlaceholder')"
              readonly
              style="margin-left: 8px; width: 100px"
              @click="handleSelectMoreApp"
            />
            <NInput
              v-else
              v-model:value="formData.moreLink"
              :placeholder="$t('portal.panel.urlPlaceholder')"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 100px"
            />
          </NFormItem>
        </NGi>

        <NGi :span="2">
          <NFormItem :label="$t('portal.panel.moreIcon')">
            <ImageUpload :model-value="formData.moreIcon" :limit="1" @change="handleMoreIconChange" />
          </NFormItem>
        </NGi>
      </NGrid>
    </div>

    <!-- 布局预览 -->
    <div class="layout-preview">
      <div class="preview-label">{{ $t('portal.compose.layoutPreview') }}</div>
      <div class="preview-items">
        <div
          v-for="opt in layoutOptions"
          :key="opt.value"
          class="preview-item"
          :class="{ active: formData.layout === opt.value }"
          role="button"
          tabindex="0"
          @click="formData.layout = opt.value"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="preview-icon">
            <template v-if="opt.value === '1'">
              <!-- 上左布局 -->
              <div class="preview-tabs-top"></div>
              <div class="preview-content-left"></div>
            </template>
            <template v-else-if="opt.value === '2'">
              <!-- 左布局 -->
              <div class="preview-content-full"></div>
            </template>
            <template v-else>
              <!-- 上右布局 -->
              <div class="preview-tabs-top"></div>
              <div class="preview-content-right"></div>
            </template>
          </div>
          <span class="preview-text">{{ opt.label }}</span>
        </div>
      </div>
    </div>

    <!-- 已选面板预览 -->
    <div v-if="formData.selectedPanels.length > 0" class="selected-preview">
      <div class="preview-label">{{ $t('portal.compose.selectedPanels') }}</div>
      <div class="selected-tags">
        <span v-for="panelId in formData.selectedPanels" :key="panelId" class="selected-tag">
          {{ availablePanels.find(p => p.id === panelId)?.name || panelId }}
        </span>
      </div>
    </div>

    <!-- 应用选择器 -->
    <AppSelector v-model:show="showAppSelector" :multiple="false" @confirm="handleAppSelect" />
  </div>
</template>

<style scoped>
.compose-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel-section {
  margin-bottom: 8px;
}

.more-section {
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.section-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.layout-preview,
.selected-preview {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.preview-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
}

.preview-items {
  display: flex;
  gap: 12px;
}

.preview-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  border: 2px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.preview-item:hover {
  border-color: #e0e0e0;
}

.preview-item.active {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.preview-icon {
  display: flex;
  width: 50px;
  height: 40px;
  gap: 2px;
}

.preview-tabs-top {
  width: 100%;
  height: 10px;
  background: #e3f2fd;
  border-radius: 2px;
}

.preview-content-left,
.preview-content-right {
  width: 100%;
  height: 28px;
  background: #fff3e0;
  border-radius: 2px;
}

.preview-content-full {
  width: 100%;
  height: 100%;
  background: #fff3e0;
  border-radius: 2px;
}

.preview-text {
  font-size: 12px;
  color: var(--text-2);
}

.preview-item.active .preview-text {
  color: rgb(var(--primary-color));
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-tag {
  display: inline-block;
  padding: 4px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1);
  border: 1px solid #e0e0e0;
}
</style>
