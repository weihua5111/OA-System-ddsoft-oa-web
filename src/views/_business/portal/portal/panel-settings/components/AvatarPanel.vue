<script setup lang="ts">
/**
 * 头像面板配置组件
 * 用户头像+待办消息面板
 */
import { ref, onMounted } from 'vue';
import { NFormItem, NInput, NSelect, NSwitch, NGrid, NGi, NButton, NSpace, NIcon, NCard, useMessage } from 'naive-ui';
;
import AppSelector from './AppSelector.vue';

interface CustomItem {
  name: string;
  interface: string;
  appName: string;
  appList: { id: string; name: string; webIcon?: string };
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
  doShow: true,
  doName: '待办',
  dealShow: true,
  dealName: '已办',
  ccShow: true,
  ccName: '抄送',
  messageShow: true,
  messageName: '消息',
  list: [{ name: '', interface: '', appName: '', appList: { id: '', name: '', webIcon: '' } }] as CustomItem[]
});

// 应用选择器状态
const showAppSelector = ref(false);
const currentAppIndex = ref(0);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function handleAddList() {
  formData.value.list.push({ name: '', interface: '', appName: '', appList: { id: '', name: '', webIcon: '' } });
  updateValue();
}

function handleRemoveList(index: number) {
  if (formData.value.list.length > 1) {
    formData.value.list.splice(index, 1);
    updateValue();
  }
}

function handleSelectApp(index: number) {
  currentAppIndex.value = index;
  showAppSelector.value = true;
}

function handleAppSelect(apps: Array<{ id: string; appName: string; webIcon?: string }>) {
  if (apps.length > 0) {
    formData.value.list[currentAppIndex.value].appName = apps[0].appName;
    formData.value.list[currentAppIndex.value].appList = apps[0];
    updateValue();
  }
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
    if (!formData.value.list || formData.value.list.length === 0) {
      formData.value.list = [{ name: '', interface: '', appName: '', appList: { id: '', name: '', webIcon: '' } }];
    }
  }
});
</script>

<template>
  <div class="avatar-panel-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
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

      <!-- 消息 -->
      <NGi>
        <NFormItem label="消息">
          <div class="input-with-switch">
            <NSwitch v-model:value="formData.messageShow" />
            <NInput
              v-model:value="formData.messageName"
              placeholder="消息名称"
              :disabled="!formData.messageShow"
              style="margin-left: 8px"
            />
          </div>
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 自定义配置 -->
    <div class="custom-section">
      <div class="section-title">
        <span>自定义配置</span>
        <NButton size="small" @click="handleAddList">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          添加
        </NButton>
      </div>

      <div v-for="(item, index) in formData.list" :key="index" class="custom-item">
        <NCard size="small" :bordered="false" hoverable>
          <NGrid :cols="3" :x-gap="12">
            <NGi>
              <NFormItem label="名称">
                <NInput v-model:value="item.name" placeholder="请输入名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="数据接口">
                <NInput v-model:value="item.interface" placeholder="输入接口" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="打开应用">
                <NInput
                  :value="item.appName"
                  placeholder="选择应用"
                  readonly
                  @click="handleSelectApp(index)"
                />
              </NFormItem>
            </NGi>
          </NGrid>
        </NCard>
        <div v-if="formData.list.length > 1" class="item-remove">
          <NButton size="small" type="error" ghost @click="handleRemoveList(index)">
            <template #icon>
              <NIcon :component="RemoveOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </div>
    </div>

    <!-- 应用选择器 -->
    <AppSelector
      v-model:show="showAppSelector"
      :multiple="false"
      @confirm="handleAppSelect"
    />
  </div>
</template>

<style scoped>
.avatar-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.input-with-switch {
  display: flex;
  align-items: center;
}

.custom-section {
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

.custom-item {
  position: relative;
  margin-bottom: 8px;
}

.item-remove {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>
