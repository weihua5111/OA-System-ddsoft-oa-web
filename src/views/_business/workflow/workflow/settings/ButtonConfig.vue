<script setup lang="ts">
/**
 * ButtonConfig - 其他配置（按钮配置）组件
 *
 * 功能（与j前端 100% 对齐）：
 * 1. 启动流程应用按钮开关
 * 2. 不在公共待办显示开关
 * 3. 常规按钮列表配置
 * 4. 自定义按钮列表（带场景、类型、选择应用/URL配置）
 * 5. 复制/删除按钮
 * 6. 应用选择器弹窗集成
 */
import { defineOptions } from 'vue';
import { ref, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NSwitch,
  NSelect,
  useMessage,
  NGrid,
  NGi,
  NDivider
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';
import { request } from '@/service/request';

defineOptions({ name: 'ButtonConfig' });

// ==================== 类型定义 ====================

/** 常规按钮配置 - 对应j前端 actionList */
interface ActionButton {
  key: string;
  label: string;
  value: boolean;
  placeholder: string;
}

/** 自定义按钮配置 - 对应j前端 buttonList */
interface CustomButton {
  /** 是否启用 */
  value: boolean;
  /** 按钮文案 */
  label: string;
  /** 场景：0-全部，1-已完成，2-申请 */
  scene: string;
  /** 类型：0-选择应用，1-URL类型 */
  type: string;
  /** 应用ID */
  appId?: string;
  /** 应用名称 */
  appName?: string;
  /** URL */
  url?: string;
  /** 是否默认按钮（不可删除） */
  default?: boolean;
  /** 唯一标识 */
  id?: string;
}

interface FlowDefinition {
  /** 流程定义ID */
  id: string;
  /** 流程实例ID */
  procId?: string;
  /** 其他配置字段 */
  startFlowAppButton?: number;
  isDisplay?: number;
  flowAppButton?: string;
  customButton?: string;
  headPosition?: string;
  upAndDownSpacing?: string;
  originalAngle?: string;
}

interface AppItem {
  id?: number | string;
  appName?: string;
  name?: string;
  webIcon?: string;
  appNoun?: string;
  num?: number;
  label?: string;
  appCode?: string;
}

// ==================== Props ====================

interface Props {
  /** 流程定义ID */
  flowId: string;
  /** 流程实例ID */
  procId?: string;
  /** 流程数据 */
  flowData?: FlowDefinition;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 加载状态 */
const loading = ref(false);

/** 保存加载状态 */
const saveLoading = ref(false);

/** 启动流程应用按钮 - 对应j前端 startFlowAppButton */
const startFlowAppButton = ref(false);

/** 不在公共待办显示 - 对应j前端 isDisplay */
const isDisplay = ref(false);

/** 常规按钮列表 - 对应j前端 actionList */
const actionList = ref<ActionButton[]>([
  { key: 'handle', label: '办理', value: true, placeholder: '办理名称' },
  { key: 'transfer', label: '加签', value: true, placeholder: '加签名称' },
  { key: 'entrust', label: '委托', value: true, placeholder: '委托名称' },
  { key: 'recover', label: '收回', value: true, placeholder: '收回名称' },
  { key: 'allView', label: '查看', value: true, placeholder: '查看名称' },
  { key: 'view', label: '查看', value: true, placeholder: '查看名称' }
]);

/** 自定义按钮列表 - 对应j前端 buttonList */
const buttonList = ref<CustomButton[]>([
  { value: false, label: '', scene: '0', type: '0', default: true }
]);

/** 头部位置 - 对应j前端 headPosition */
const headPosition = ref('center');

/** 页面上下间距 - 对应j前端 upAndDownSpacing */
const upAndDownSpacing = ref('');

/** 圆角度 - 对应j前端 originalAngle */
const originalAngle = ref('');

/** 应用选择器弹窗显示状态 - 对应j前端 this.$refs.appselector.show() */
const appSelectorVisible = ref(false);

/** 当前选择应用的按钮索引 - 对应j前端 selectIndex */
const appSelectorIndex = ref(0);

// ==================== 选项 ====================

/** 场景选项 - 对应j前端 */
const sceneOptions = [
  { label: '全部', value: '0' },
  { label: '已完成', value: '1' },
  { label: '申请', value: '2' }
];

/** 类型选项 - 对应j前端 */
const typeOptions = [
  { label: '选择应用', value: '0' },
  { label: 'URL类型', value: '1' }
];

/** 头部位置选项 - 对应j前端 */
const headPositionOptions = [
  { label: '居中', value: 'center' },
  { label: '居左', value: 'left' }
];

// ==================== 方法 ====================

/**
 * 加载配置
 * 对应j前端 getConfig 方法
 */
async function getConfig() {
  if (!props.procId && !props.flowData?.procId) {
    return;
  }

  const instanceId = props.procId || props.flowData?.procId;

  loading.value = true;
  try {
    const res = await request<FlowDefinition>({
      url: '/workflow/instance/' + instanceId,
      method: 'get'
    });

    if (res.data) {
      const data = res.data;

      // 解析常规按钮 - 对应j前端 flowAppButton
      if (data.flowAppButton) {
        try {
          const parsed = JSON.parse(data.flowAppButton);
          if (Array.isArray(parsed) && parsed.length > 0) {
            actionList.value = parsed;
          }
        } catch {
          console.error('解析常规按钮配置失败');
        }
      }

      // 解析自定义按钮 - 对应j前端 customButton
      if (data.customButton) {
        try {
          const parsed = JSON.parse(data.customButton);
          if (Array.isArray(parsed) && parsed.length > 0) {
            buttonList.value = parsed.map((btn: any, index: number) => ({
              ...btn,
              id: btn.id || `btn_${Date.now()}_${index}`,
              default: btn.default || false
            }));
          }
        } catch {
          console.error('解析自定义按钮配置失败');
        }
      }

      // 解析开关配置 - 对应j前端
      startFlowAppButton.value = data.startFlowAppButton === 1;
      isDisplay.value = data.isDisplay === 1;
      headPosition.value = data.headPosition || 'center';
      upAndDownSpacing.value = data.upAndDownSpacing || '';
      originalAngle.value = data.originalAngle || '';
    }
  } catch {
    message.error('加载配置失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 添加自定义按钮
 * 对应j前端 copybtnList 方法
 */
function addCustomButton() {
  buttonList.value.push({
    value: false,
    label: '',
    scene: '0',
    type: '0',
    id: `btn_${Date.now()}`
  });
}

/**
 * 复制按钮
 * 对应j前端 copybtnList(index) 方法
 */
function copyCustomButton(index: number) {
  const source = buttonList.value[index];
  const newBtn: CustomButton = {
    value: source.value,
    label: source.label,
    scene: source.scene,
    type: source.type,
    appId: source.appId,
    appName: source.appName,
    url: source.url,
    id: `btn_${Date.now()}`
  };
  buttonList.value.push(newBtn);
}

/**
 * 删除自定义按钮
 * 对应j前端 removebtnList(idx) 方法
 */
function removeCustomButton(index: number) {
  const item = buttonList.value[index];
  if (item.default) {
    message.warning('默认按钮不能删除');
    return;
  }
  buttonList.value.splice(index, 1);
}

/**
 * 点击选择应用
 * 对应j前端 getUserApp(index) 方法
 * 打开应用选择器弹窗
 */
function handleSelectApp(index: number) {
  appSelectorIndex.value = index;
  appSelectorVisible.value = true;
}

/**
 * 应用选择器确认回调
 * 对应j前端 apptusr(apps) 方法
 */
function handleAppSelected(apps: AppItem[]) {
  if (apps && apps.length > 0) {
    const selectedApp = apps[0];
    buttonList.value[appSelectorIndex.value].appName = selectedApp.appName || selectedApp.name || '';
    buttonList.value[appSelectorIndex.value].appId = String(selectedApp.id || '');
  }
}

/**
 * 保存配置
 * 对应j前端 onSave 方法
 */
async function onSave() {
  if (!props.procId && !props.flowData?.procId) {
    message.warning('缺少流程实例ID');
    return;
  }

  const instanceId = props.procId || props.flowData?.procId;

  saveLoading.value = true;
  try {
    const params = {
      procid: instanceId,
      startFlowAppButton: startFlowAppButton.value ? 1 : 0,
      isDisplay: isDisplay.value ? 1 : 0,
      flowAppButton: JSON.stringify(actionList.value),
      customButton: JSON.stringify(buttonList.value),
      headPosition: headPosition.value,
      upAndDownSpacing: upAndDownSpacing.value,
      originalAngle: originalAngle.value
    };

    await request({
      url: '/workflow/instance/config',
      method: 'put',
      data: params
    });

    message.success('保存成功');
    emit('success');
    getConfig(); // 刷新配置
  } catch {
    message.error('保存失败');
  } finally {
    saveLoading.value = false;
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  getConfig();
});
</script>

<template>
  <div class="button-config">
    <!-- 开关配置 - 对应j前端布局 -->
    <div style="margin-bottom: 10px">
      <NSwitch v-model:value="startFlowAppButton" />
      <span style="margin-left: 8px">启动流程应用按钮设置</span>
    </div>
    <div style="margin-bottom: 20px">
      <NSwitch v-model:value="isDisplay" />
      <span style="margin-left: 8px">本流程不在公共待办已办抄送中显示</span>
    </div>

    <!-- 常规按钮配置 - 对应j前端 actionList -->
    <div style="margin-bottom: 20px">
      <div
        v-for="(item, index) in actionList"
        :key="'action-' + index"
        style="display: flex; align-items: center; margin-bottom: 12px"
      >
        <NSwitch v-model:value="item.value" style="margin-right: 10px" />
        <span style="min-width: 60px; margin-right: 10px">
          {{ item.key === 'allView' ? '全部' : item.key === 'view' ? '已完成' : '' }}
        </span>
        <NInput
          v-model:value="item.label"
          :placeholder="item.placeholder"
          style="width: 200px"
        />
      </div>
    </div>

    <!-- 自定义按钮配置 - 对应j前端 buttonList -->
    <div style="margin-bottom: 20px">
      <div
        v-for="(item, index) in buttonList"
        :key="'button-' + index"
        style="margin-bottom: 16px; padding: 12px; border: 1px solid #e8e8e8; border-radius: 4px"
      >
        <div style="display: flex; align-items: center; margin-bottom: 12px">
          <NSwitch v-model:value="item.value" style="margin-right: 10px" />
          <span style="font-weight: 500; margin-right: 10px">按钮{{ index + 1 }}</span>
          <NButton
            v-if="index === 0"
            text
            type="primary"
            @click="copyCustomButton(index)"
          >
            <Icon icon="material-symbols:content-copy" aria-hidden="true" />
            复制
          </NButton>
          <NButton
            v-if="buttonList.length > 1 && !item.default"
            text
            type="error"
            style="margin-left: 8px"
            @click="removeCustomButton(index)"
          >
            <Icon icon="material-symbols:delete" aria-hidden="true" />
            删除
          </NButton>
        </div>

        <NGrid :cols="4" :x-gap="12" :y-gap="12">
          <NGi>
            <NFormItem label="按钮文案" label-placement="top">
              <NInput
                v-model:value="item.label"
                placeholder="请输入按钮文案"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="选择场景" label-placement="top">
              <NSelect
                v-model:value="item.scene"
                :options="sceneOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="类型" label-placement="top">
              <NSelect
                v-model:value="item.type"
                :options="typeOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              v-if="item.type === '0'"
              label="选择应用"
              label-placement="top"
            >
              <NInput
                v-model:value="item.appName"
                placeholder="点击选择应用"
                readonly
                style="cursor: pointer"
                @click="handleSelectApp(index)"
              />
            </NFormItem>
            <NFormItem
              v-else-if="item.type === '1'"
              label="URL地址"
              label-placement="top"
            >
              <NInput
                v-model:value="item.url"
                placeholder="请输入URL地址"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </div>

      <!-- 添加按钮 -->
      <NButton type="primary" dashed @click="addCustomButton" style="margin-top: 12px">
        <template #icon>
          <Icon icon="material-symbols:add" aria-hidden="true" />
        </template>
        添加自定义按钮
      </NButton>
    </div>

    <!-- 样式配置 - 对应j前端 -->
    <div style="margin-bottom: 20px">
      <NGrid :cols="3" :x-gap="12">
        <NGi>
          <NFormItem label="头部位置" label-placement="top">
            <NSelect
              v-model:value="headPosition"
              :options="headPositionOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="页面上下间距" label-placement="top">
            <NInput
              v-model:value="upAndDownSpacing"
              placeholder="如: 10px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="圆角度" label-placement="top">
            <NInput
              v-model:value="originalAngle"
              placeholder="如: 8px"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </div>

    <!-- 保存按钮 - 对应j前端 -->
    <NButton
      type="primary"
      size="large"
      :loading="saveLoading"
      @click="onSave"
    >
      <template #icon>
        <Icon icon="material-symbols:save" aria-hidden="true" />
      </template>
      保存
    </NButton>

    <!-- 应用选择器弹窗 - 对应j前端 <app-selector ref="appselector" @ok="apptusr" :limit="1" /> -->
    <AppSelector
      :visible="appSelectorVisible"
      :limit="1"
      @update:visible="(val: boolean) => appSelectorVisible = val"
      @confirm="handleAppSelected"
    />
  </div>
</template>

<style scoped>
.button-config {
  padding: 16px;
}

.button-config :deep(.n-form-item) {
  margin-bottom: 0;
}
</style>
