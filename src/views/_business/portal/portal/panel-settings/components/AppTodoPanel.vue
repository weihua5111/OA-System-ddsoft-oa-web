<script setup lang="ts">
/**
 * 应用待办面板配置组件
 * 待办/已办/抄送流程面板配置
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NFormItem, NGi, NGrid, NIcon, NInput, NSelect, NSpace, NSwitch, useMessage } from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';
import FlowSelector from './FlowSelector.vue';
import AppSelector from './AppSelector.vue';
import ImageUpload from './ImageUpload.vue';

interface WorkNameItem {
  workNameExpression: string;
}

interface Props {
  modelValue?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({})
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

const message = useMessage();

// 状态
const formData = ref({
  processName: '',
  processList: [] as Array<{ id: string; name: string }>,
  doShow: true,
  doName: $t('portal.panel.todo'),
  dealShow: true,
  dealName: $t('portal.panel.done'),
  ccShow: true,
  ccName: $t('portal.panel.cc'),
  importance: true,
  moreShow: true,
  moreName: $t('portal.panel.viewMore'),
  moreType: '1', // 1: url/路由 2: 应用
  moreLink: '',
  moreAppName: '',
  moreAppList: {} as { id: string; name: string; webIcon?: string },
  moreIcon: [] as string[],
  list: [{ workName: {} as WorkNameItem }] as Array<{ workName: WorkNameItem }>
});

// 显示更多打开方式选项
const moreTypeOptions = computed(() => [
  { label: $t('portal.panel.moreTypeUrl'), value: '1' },
  { label: $t('portal.panel.moreTypeApp'), value: '2' }
]);

// 选择器状态
const showFlowSelector = ref(false);
const showAppSelector = ref(false);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function handleSelectFlow() {
  showFlowSelector.value = true;
}

function handleFlowSelect(flows: Array<{ id: string; flowName: string }>) {
  formData.value.processName = flows.map(f => f.flowName).join(',');
  formData.value.processList = flows;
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

function handleAddList() {
  formData.value.list.push({ workName: {} });
  updateValue();
}

function handleRemoveList(index: number) {
  if (formData.value.list.length > 1) {
    formData.value.list.splice(index, 1);
    updateValue();
  }
}

function showWorkNameExpression(index: number) {
  // 工作名称选择器，实际项目中接入
  message.info($t('portal.panel.workNameSelectorDeveloping'));
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
    if (!formData.value.list || formData.value.list.length === 0) {
      formData.value.list = [{ workName: {} }];
    }
  }
});
</script>

<template>
  <div class="app-todo-panel-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- 选择流程 -->
      <NGi>
        <NFormItem :label="$t('portal.panel.selectProcess')">
          <div class="input-with-button">
            <NInput
              :value="formData.processName"
              :placeholder="$t('portal.panel.selectProcessPlaceholder')"
              readonly
              @click="handleSelectFlow"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 待办 -->
      <NGi>
        <NFormItem :label="$t('portal.panel.todo')">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.doShow" />
            <NInput
              v-model:value="formData.doName"
              :placeholder="$t('portal.panel.todoNamePlaceholder')"
              :disabled="!formData.doShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 已办 -->
      <NGi>
        <NFormItem :label="$t('portal.panel.done')">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.dealShow" />
            <NInput
              v-model:value="formData.dealName"
              :placeholder="$t('portal.panel.doneNamePlaceholder')"
              :disabled="!formData.dealShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 抄送 -->
      <NGi>
        <NFormItem :label="$t('portal.panel.cc')">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.ccShow" />
            <NInput
              v-model:value="formData.ccName"
              :placeholder="$t('portal.panel.ccNamePlaceholder')"
              :disabled="!formData.ccShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 重要程度 -->
      <NGi>
        <NFormItem :label="$t('portal.panel.importance')">
          <NSwitch v-model:value="formData.importance" />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 显示更多配置 -->
    <div class="more-section">
      <div class="section-title">
        <span>{{ $t('portal.panel.moreConfig') }}</span>
      </div>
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
              style="width: 120px"
            />
            <NInput
              v-if="formData.moreType === '2'"
              :value="formData.moreAppName"
              :placeholder="$t('portal.app.selectAppPlaceholder')"
              readonly
              style="margin-left: 8px; width: 120px"
              @click="handleSelectMoreApp"
            />
            <NInput
              v-else
              v-model:value="formData.moreLink"
              :placeholder="$t('portal.panel.urlPlaceholder')"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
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

    <!-- 自定义列配置 -->
    <div class="list-section">
      <div class="section-title">
        <span>{{ $t('portal.panel.customColumnConfig') }}</span>
        <NButton size="small" @click="handleAddList">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          {{ $t('common.add') }}
        </NButton>
      </div>

      <div v-for="(item, index) in formData.list" :key="index" class="list-item">
        <NGrid :cols="3" :x-gap="12">
          <NGi>
            <NFormItem :label="$t('portal.panel.workName')">
              <NInput
                :value="item.workName?.workNameExpression"
                :placeholder="$t('portal.panel.workNamePlaceholder')"
                readonly
                @click="showWorkNameExpression(index)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <div v-if="formData.list.length > 1" class="list-remove">
          <NButton size="small" type="error" ghost @click="handleRemoveList(index)">
            <template #icon>
              <NIcon :component="RemoveOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </div>
    </div>

    <!-- 流程选择器 -->
    <FlowSelector v-model:show="showFlowSelector" :multiple="true" @confirm="handleFlowSelect" />

    <!-- 应用选择器 -->
    <AppSelector v-model:show="showAppSelector" :multiple="false" @confirm="handleAppSelect" />
  </div>
</template>

<style scoped>
.app-todo-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.input-with-button {
  display: flex;
  gap: 8px;
}

.input-with-switch {
  display: flex;
  align-items: center;
}

.more-section,
.list-section {
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.list-item {
  position: relative;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 8px;
}

.list-remove {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>
