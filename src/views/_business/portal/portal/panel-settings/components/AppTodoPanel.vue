<script setup lang="ts">
/**
 * 应用待办面板配置组件
 * 待办/已办/抄送流程面板配置
 */
import { ref, onMounted } from 'vue';
import { NFormItem, NInput, NSelect, NSwitch, NGrid, NGi, NButton, NSpace, NIcon, NCard, useMessage } from 'naive-ui';
;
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
  doName: '待办',
  dealShow: true,
  dealName: '已办',
  ccShow: true,
  ccName: '抄送',
  importance: true,
  moreShow: true,
  moreName: '查看更多',
  moreType: '1', // 1: url/路由 2: 应用
  moreLink: '',
  moreAppName: '',
  moreAppList: {} as { id: string; name: string; webIcon?: string },
  moreIcon: [] as string[],
  list: [{ workName: {} as WorkNameItem }] as Array<{ workName: WorkNameItem }>
});

// 显示更多打开方式选项
const moreTypeOptions = [
  { label: 'url/路由', value: '1' },
  { label: '应用', value: '2' }
];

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
  message.info('工作名称选择器功能开发中');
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
        <NFormItem label="选择流程">
          <div class="input-with-button">
            <NInput
              :value="formData.processName"
              placeholder="选择流程（可多选）"
              readonly
              @click="handleSelectFlow"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 待办 -->
      <NGi>
        <NFormItem label="待办">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.doShow" />
            <NInput
              v-model:value="formData.doName"
              placeholder="待办名称"
              :disabled="!formData.doShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 已办 -->
      <NGi>
        <NFormItem label="已办">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.dealShow" />
            <NInput
              v-model:value="formData.dealName"
              placeholder="已办名称"
              :disabled="!formData.dealShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 抄送 -->
      <NGi>
        <NFormItem label="抄送">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.ccShow" />
            <NInput
              v-model:value="formData.ccName"
              placeholder="抄送名称"
              :disabled="!formData.ccShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 重要程度 -->
      <NGi>
        <NFormItem label="重要程度">
          <NSwitch v-model:value="formData.importance" />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 显示更多配置 -->
    <div class="more-section">
      <div class="section-title">
        <span>显示更多配置</span>
      </div>
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="显示更多">
            <NSwitch v-model:value="formData.moreShow" />
            <NInput
              v-model:value="formData.moreName"
              placeholder="自定义名称"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="打开方式">
            <NSelect
              v-model:value="formData.moreType"
              :options="moreTypeOptions"
              :disabled="!formData.moreShow"
              style="width: 120px"
            />
            <NInput
              v-if="formData.moreType === '2'"
              :value="formData.moreAppName"
              placeholder="选择应用"
              readonly
              @click="handleSelectMoreApp"
              style="margin-left: 8px; width: 120px"
            />
            <NInput
              v-else
              v-model:value="formData.moreLink"
              placeholder="输入url/路由"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
            />
          </NFormItem>
        </NGi>

        <NGi :span="2">
          <NFormItem label="更多图标">
            <ImageUpload
              :model-value="formData.moreIcon"
              :limit="1"
              @change="handleMoreIconChange"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </div>

    <!-- 自定义列配置 -->
    <div class="list-section">
      <div class="section-title">
        <span>自定义列配置</span>
        <NButton size="small" @click="handleAddList">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          添加
        </NButton>
      </div>

      <div v-for="(item, index) in formData.list" :key="index" class="list-item">
        <NGrid :cols="3" :x-gap="12">
          <NGi>
            <NFormItem label="工作名称">
              <NInput
                :value="item.workName?.workNameExpression"
                placeholder="点击选择工作名称"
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
    <FlowSelector
      v-model:show="showFlowSelector"
      :multiple="true"
      @confirm="handleFlowSelect"
    />

    <!-- 应用选择器 -->
    <AppSelector
      v-model:show="showAppSelector"
      :multiple="false"
      @confirm="handleAppSelect"
    />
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
  border-top: 1px dashed #f0f0f0;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: #333;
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
