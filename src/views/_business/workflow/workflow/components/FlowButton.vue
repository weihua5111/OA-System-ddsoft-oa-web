/**
 * FlowButton - 流程按钮配置组件
 * @description 工作流按钮配置组件，用于配置流程应用的按钮设置
 */
<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NButton,
  NSpace,
  NCheckbox,
  NGrid,
  NGridItem,
  NIcon,
  NPopover,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';

defineOptions({ name: 'FlowButton' });

/** 常规按钮配置 */
export interface ActionButton {
  key: string;
  label: string;
  value: boolean;
  placeholder?: string;
}

/** 自定义按钮配置 */
export interface CustomButton {
  label: string;
  value: boolean;
  scene: string;
  type: string;
  url?: string;
  appId?: string;
  appName?: string;
  default?: boolean;
}

/** 按钮配置数据 */
export interface ButtonConfig {
  /** 启动流程应用按钮 */
  startFlowAppButton: boolean;
  /** 本流程不在公共待办已办抄送中显示 */
  isDisplay: boolean;
  /** 常规按钮配置 */
  actionList: ActionButton[];
  /** 自定义按钮配置 */
  customButton: CustomButton[];
  /** 头部位置 */
  headPosition: 'center' | 'left';
  /** 页面上下间距 */
  upAndDownSpacing: string;
  /** 圆角度 */
  originalAngle: string;
}

const props = defineProps<{
  /** 流程ID */
  procId?: string;
  /** 初始配置数据 */
  config?: ButtonConfig;
}>();

const emit = defineEmits<{
  (e: 'save', config: ButtonConfig): void;
  (e: 'update:config', config: ButtonConfig): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);

// 应用选择器引用
const appSelectorRef = ref();

// 选择的应用索引
const selectedAppIndex = ref(-1);

// 常规按钮列表
const actionList = ref<ActionButton[]>([
  { key: 'handle', label: '办理', value: true, placeholder: '办理名称' },
  { key: 'transfer', label: '加签', value: true, placeholder: '加签名称' },
  { key: 'entrust', label: '委托', value: true, placeholder: '委托名称' },
  { key: 'recover', label: '收回', value: true, placeholder: '收回名称' },
  { key: 'allView', label: '查看(全部)', value: true, placeholder: '查看名称' },
  { key: 'view', label: '查看(已完成)', value: true, placeholder: '查看名称' }
]);

// 自定义按钮列表
const customButton = ref<CustomButton[]>([
  { label: '', value: false, scene: '0', type: '0', default: true }
]);

// 基础配置
const startFlowAppButton = ref(false);
const isDisplay = ref(false);
const headPosition = ref<'center' | 'left'>('center');
const upAndDownSpacing = ref('');
const originalAngle = ref('');

// 场景选项
const sceneOptions = [
  { label: '全部', value: '0' },
  { label: '已完成', value: '1' },
  { label: '申请', value: '2' }
];

// 按钮类型选项
const buttonTypeOptions = [
  { label: '选择应用', value: '0' },
  { label: 'URL类型', value: '1' }
];

// 监听props变化
watch(() => props.config, (val) => {
  if (val) {
    applyConfig(val);
  }
}, { immediate: true, deep: true });

// 应用配置
function applyConfig(config: ButtonConfig) {
  startFlowAppButton.value = config.startFlowAppButton;
  isDisplay.value = config.isDisplay;
  headPosition.value = config.headPosition || 'center';
  upAndDownSpacing.value = config.upAndDownSpacing || '';
  originalAngle.value = config.originalAngle || '';
  
  if (config.actionList?.length) {
    actionList.value = config.actionList;
  }
  
  if (config.customButton?.length) {
    customButton.value = config.customButton;
  }
}

// 获取配置数据
function getConfig(): ButtonConfig {
  return {
    startFlowAppButton: startFlowAppButton.value,
    isDisplay: isDisplay.value,
    actionList: actionList.value,
    customButton: customButton.value.filter(btn => btn.label || btn.appName),
    headPosition: headPosition.value,
    upAndDownSpacing: upAndDownSpacing.value,
    originalAngle: originalAngle.value
  };
}

// 添加自定义按钮
function addCustomButton() {
  customButton.value.push({
    label: '',
    value: false,
    scene: '0',
    type: '0'
  });
}

// 删除自定义按钮
function deleteCustomButton(index: number) {
  if (customButton.value[index].default) {
    message.warning('默认按钮不能删除');
    return;
  }
  customButton.value.splice(index, 1);
}

// 选择应用
function handleSelectApp(index: number) {
  selectedAppIndex.value = index;
  appSelectorRef.value?.show();
}

// 应用选择回调
function handleAppSelected(apps: Array<{ id: string; appName: string }>) {
  if (selectedAppIndex.value >= 0 && apps.length > 0) {
    customButton.value[selectedAppIndex.value].appId = apps[0].id;
    customButton.value[selectedAppIndex.value].appName = apps[0].appName;
  }
}

// 保存配置
async function handleSave() {
  loading.value = true;
  try {
    const config = getConfig();
    emit('save', config);
    emit('update:config', config);
    message.success('保存成功');
  } catch (error) {
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

// 监听输入变化
function handleInputChange() {
  emit('update:config', getConfig());
}
</script>

<template>
  <NCard title="按钮配置" :bordered="false" class="flow-button-config">
    <NForm label-placement="left" label-width="120">
      <!-- 基础配置 -->
      <NFormItem label="启动流程应用按钮">
        <NSwitch
          v-model:value="startFlowAppButton"
          @update:value="handleInputChange"
        />
      </NFormItem>

      <NFormItem label="不在公共待办中显示">
        <NSwitch
          v-model:value="isDisplay"
          @update:value="handleInputChange"
        />
      </NFormItem>

      <!-- 常规按钮配置 -->
      <div class="section-title">常规按钮配置</div>
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGridItem v-for="(btn, index) in actionList" :key="btn.key">
          <div class="action-button-item">
            <NSwitch
              v-model:value="btn.value"
              @update:value="handleInputChange"
            />
            <span class="button-label">{{ btn.label }}</span>
            <NInput
              v-model:value="btn.label"
              :placeholder="btn.placeholder"
              style="width: 150px; margin-left: 8px"
              @update:value="handleInputChange"
            />
          </div>
        </NGridItem>
      </NGrid>

      <!-- 自定义按钮配置 -->
      <div class="section-title">自定义按钮配置</div>
      <div
        v-for="(btn, index) in customButton"
        :key="index"
        class="custom-button-item"
      >
        <NGrid :cols="4" :x-gap="12" :y-gap="12">
          <NGridItem>
            <NSwitch
              v-model:value="btn.value"
              @update:value="handleInputChange"
            />
          </NGridItem>
          <NGridItem>
            <NInput
              v-model:value="btn.label"
              placeholder="按钮文案"
              @update:value="handleInputChange"
            />
          </NGridItem>
          <NGridItem>
            <NSelect
              v-model:value="btn.scene"
              :options="sceneOptions"
              placeholder="选择场景"
              @update:value="handleInputChange"
            />
          </NGridItem>
          <NGridItem>
            <NSelect
              v-model:value="btn.type"
              :options="buttonTypeOptions"
              placeholder="选择类型"
              @update:value="handleInputChange"
            />
          </NGridItem>
          <NGridItem v-if="btn.type === '0'">
            <NInput
              v-model:value="btn.appName"
              placeholder="选择应用"
              readonly
              @click="handleSelectApp(index)"
            />
          </NGridItem>
          <NGridItem v-if="btn.type === '1'">
            <NInput
              v-model:value="btn.url"
              placeholder="输入URL"
              @update:value="handleInputChange"
            />
          </NGridItem>
          <NGridItem>
            <NSpace>
              <NButton
                size="small"
                type="primary"
                ghost
                @click="addCustomButton"
              >
                <template #icon>
                  <Icon icon="ion:-plus-outlined" aria-hidden="true" />
                </template>
              </NButton>
              <NButton
                v-if="!btn.default"
                size="small"
                type="error"
                ghost
                @click="deleteCustomButton(index)"
              >
                <template #icon>
                  <NIcon aria-hidden="true"><MinusOutlined /></NIcon>
                </template>
              </NButton>
            </NSpace>
          </NGridItem>
        </NGrid>
      </div>

      <!-- 样式配置 -->
      <div class="section-title">样式配置</div>
      <NGrid :cols="3" :x-gap="16">
        <NGridItem>
          <NFormItem label="头部位置">
            <NSelect
              v-model:value="headPosition"
              :options="[
                { label: '居中', value: 'center' },
                { label: '居左', value: 'left' }
              ]"
              @update:value="handleInputChange"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="页面上下间距">
            <NInput
              v-model:value="upAndDownSpacing"
              placeholder="如: 20px"
              @update:value="handleInputChange"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="圆角度">
            <NInput
              v-model:value="originalAngle"
              placeholder="如: 8px"
              @update:value="handleInputChange"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <!-- 保存按钮 -->
      <div class="form-actions">
        <NButton type="primary" :loading="loading" @click="handleSave">
          保存配置
        </NButton>
      </div>
    </NForm>

    <!-- 应用选择器 -->
    <AppSelector
      ref="appSelectorRef"
      :limit="1"
      @ok="handleAppSelected"
    />
  </NCard>
</template>

<style scoped>
.flow-button-config {
  background: rgb(var(--container-bg-color));
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 20px 0 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.section-title::before {
  content: '';
  display: inline-block;
  width: 4px;
  height: 14px;
  background: #1890ff;
  margin-right: 8px;
  vertical-align: middle;
}

.action-button-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.button-label {
  min-width: 60px;
  font-size: 13px;
  color: #666;
}

.custom-button-item {
  padding: 12px;
  margin-bottom: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.form-actions {
  margin-top: 24px;
  text-align: center;
}
</style>
