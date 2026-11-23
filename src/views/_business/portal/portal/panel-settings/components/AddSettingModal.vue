<script setup lang="ts">
/**
 * 添加/编辑面板设置弹窗
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import { AddOutline, CheckmarkOutline, RemoveOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';
import AppPanelConfig from './AppPanelConfig.vue';
import AppTodoPanel from './AppTodoPanel.vue';
import ColumnPanel from './ColumnPanel.vue';
import AvatarPanel from './AvatarPanel.vue';
import AtlasPanel from './AtlasPanel.vue';
import CalendarPanel from './CalendarPanel.vue';
import MessagePanel from './MessagePanel.vue';
import ComposePanel from './ComposePanel.vue';

interface Props {
  show: boolean;
  editingData?: Record<string, any> | null;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  editingData: null
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'close'): void;
  (e: 'success'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);

// 表单数据
const formData = ref({
  name: '',
  type: 'appPanel',
  nameSwitch: true,
  parameter: {} as Record<string, any>
});

// 面板类型选项
const typeOptions = computed(() => [
  { label: $t('portal.panel.type.appPanel'), value: 'appPanel' },
  { label: $t('portal.panel.type.apptodoPanel'), value: 'apptodoPanel' },
  { label: $t('portal.panel.type.columnPanel'), value: 'columnPanel' },
  { label: $t('portal.panel.type.dataPanel'), value: 'dataPanel' },
  { label: $t('portal.panel.type.avatarPanel'), value: 'avatarPanel' },
  { label: $t('portal.panel.type.atlasPanel'), value: 'atlasPanel' },
  { label: $t('portal.panel.type.calendarPanel'), value: 'calendarPanel' },
  { label: $t('portal.panel.type.messagePanel'), value: 'messagePanel' },
  { label: $t('portal.panel.type.composePanel'), value: 'composePanel' }
]);

// 动态数据配置
const trendList = ref([
  {
    name: $t('portal.panel.mock.todoTask'),
    fontSize: 14,
    color: '#333333',
    valueFontSize: 28,
    valueColor: '#0088fe',
    bsStyle: '3',
    radius: 8,
    backgroundColor: '#f0f7ff',
    backgroundImageType: 0,
    backgroundImage: '',
    icon: '',
    interface: '',
    appName: '',
    appList: { id: '', name: '', webIcon: '' },
    tip: '',
    pwStyle: '1'
  }
]);

// 计算弹窗标题
const modalTitle = computed(() => {
  return props.editingData ? $t('portal.panel.editSetting') : $t('portal.panel.createNewSetting');
});

// 监听编辑数据变化
watch(
  () => props.editingData,
  newVal => {
    if (newVal) {
      formData.value.name = newVal.name || '';
      formData.value.type = newVal.type || 'appPanel';
      formData.value.nameSwitch = Boolean(newVal.nameSwitch);
      formData.value.parameter = newVal.parameter || {};

      // 如果是动态数据面板，加载trendList
      if (formData.value.type === 'dataPanel' && newVal.parameter) {
        try {
          const param = typeof newVal.parameter === 'string' ? JSON.parse(newVal.parameter) : newVal.parameter;
          if (Array.isArray(param) && param.length > 0) {
            trendList.value = param;
          }
        } catch (e) {
          console.error('解析动态数据配置失败', e);
        }
      }
    } else {
      formData.value = {
        name: '',
        type: 'appPanel',
        nameSwitch: true,
        parameter: {}
      };
      // 重置动态数据配置
      trendList.value = [
        {
          name: $t('portal.panel.mock.todoTask'),
          fontSize: 14,
          color: '#333333',
          valueFontSize: 28,
          valueColor: '#0088fe',
          bsStyle: '3',
          radius: 8,
          backgroundColor: '#f0f7ff',
          backgroundImageType: 0,
          backgroundImage: '',
          icon: '',
          interface: '',
          appName: '',
          appList: { id: '', name: '', webIcon: '' },
          tip: '',
          pwStyle: '1'
        }
      ];
    }
  },
  { immediate: true }
);

// 方法
function handleClose() {
  emit('update:show', false);
  emit('close');
}

function handleSubmit() {
  if (!formData.value.name) {
    message.warning($t('portal.panel.nameRequired'));
    return;
  }

  loading.value = true;

  // 准备提交数据
  const submitData = {
    ...formData.value,
    parameter: formData.value.type === 'dataPanel' ? JSON.stringify(trendList.value) : formData.value.parameter
  };

  // 模拟提交
  setTimeout(() => {
    loading.value = false;
    message.success(props.editingData ? $t('common.modifySuccess') : $t('common.addSuccess'));
    emit('success');
    handleClose();
  }, 500);
}

function handleAddTrend() {
  trendList.value.push({
    name: '',
    fontSize: 14,
    color: '#333333',
    valueFontSize: 28,
    valueColor: '#0088fe',
    bsStyle: '3',
    radius: 8,
    backgroundColor: '#fafafa',
    backgroundImageType: 0,
    backgroundImage: '',
    icon: '',
    interface: '',
    appName: '',
    appList: { id: '', name: '', webIcon: '' },
    tip: '',
    pwStyle: '1'
  });
}

function handleRemoveTrend(index: number) {
  if (trendList.value.length > 1) {
    trendList.value.splice(index, 1);
  }
}

function handleParameterUpdate(key: string, value: any) {
  formData.value.parameter[key] = value;
}

// 获取面板类型名称
function getTypeName(type: string): string {
  const typeMap: Record<string, string> = {
    appPanel: $t('portal.panel.type.appPanel'),
    apptodoPanel: $t('portal.panel.type.apptodoPanel'),
    columnPanel: $t('portal.panel.type.columnPanel'),
    dataPanel: $t('portal.panel.type.dataPanel'),
    avatarPanel: $t('portal.panel.type.avatarPanel'),
    atlasPanel: $t('portal.panel.type.atlasPanel'),
    calendarPanel: $t('portal.panel.type.calendarPanel'),
    messagePanel: $t('portal.panel.type.messagePanel'),
    composePanel: $t('portal.panel.type.composePanel')
  };
  return typeMap[type] || type;
}
</script>

<template>
  <NModal
    :show="show"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    style="width: 900px; max-height: 85vh"
    :bordered="false"
    size="huge"
    :segmented="{ content: true, footer: 'soft' }"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <div class="modal-content">
      <NForm label-placement="top">
        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem :label="$t('portal.panel.selectType')">
              <NSelect
                v-model:value="formData.type"
                :options="typeOptions"
                :placeholder="$t('portal.panel.selectTypePlaceholder')"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('portal.panel.panelName')">
              <div class="name-input-wrapper">
                <NSwitch v-model:value="formData.nameSwitch" />
                <NInput
                  v-model:value="formData.name"
                  :placeholder="$t('portal.panel.panelNamePlaceholder')"
                  :disabled="!formData.nameSwitch"
                />
              </div>
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 应用面板 -->
        <div v-if="formData.type === 'appPanel'" class="config-section">
          <AppPanelConfig v-model="formData.parameter" />
        </div>

        <!-- 应用待办面板 -->
        <div v-if="formData.type === 'apptodoPanel'" class="config-section">
          <AppTodoPanel v-model="formData.parameter" />
        </div>

        <!-- 栏目面板 -->
        <div v-if="formData.type === 'columnPanel'" class="config-section">
          <ColumnPanel v-model="formData.parameter" />
        </div>

        <!-- 动态数据面板 -->
        <div v-if="formData.type === 'dataPanel'" class="config-section">
          <div class="section-header">
            <span>{{ $t('portal.panel.dynamicDataConfig') }}</span>
            <NButton size="small" @click="handleAddTrend">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              {{ $t('portal.panel.addDataItem') }}
            </NButton>
          </div>

          <div v-for="(item, index) in trendList" :key="index" class="trend-item">
            <NCard size="small" :bordered="false" hoverable>
              <NGrid :cols="4" :x-gap="12" :y-gap="8">
                <NGi>
                  <NFormItem :label="$t('portal.panel.nameLabel')">
                    <NInput v-model:value="item.name" :placeholder="$t('portal.panel.namePlaceholder')" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.nameFontSize')">
                    <NInputNumber v-model:value="item.fontSize" :min="10" :max="72" placeholder="14" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.nameColor')">
                    <NColorPicker v-model:value="item.color" :show-alpha="true" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.valueFontSize')">
                    <NInputNumber v-model:value="item.valueFontSize" :min="10" :max="100" placeholder="28" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.valueColor')">
                    <NColorPicker v-model:value="item.valueColor" :show-alpha="true" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.pwStyle')">
                    <NSelect
                      v-model:value="item.pwStyle"
                      :options="[
                        { label: $t('portal.panel.layout.leftRight'), value: '1' },
                        { label: $t('portal.panel.layout.rightLeft'), value: '2' }
                      ]"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.titleAndData')">
                    <NSelect
                      v-model:value="item.bsStyle"
                      :options="[
                        { label: $t('portal.panel.layout.leftRight'), value: '1' },
                        { label: $t('portal.panel.layout.rightLeft'), value: '2' },
                        { label: $t('portal.panel.layout.topBottom'), value: '3' },
                        { label: $t('portal.panel.layout.bottomTop'), value: '4' }
                      ]"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.radius')">
                    <NInputNumber v-model:value="item.radius" :min="0" :max="50" placeholder="8" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.backgroundType')">
                    <NSelect
                      v-model:value="item.backgroundImageType"
                      :options="[
                        { label: $t('portal.panel.backgroundColorType'), value: 0 },
                        { label: $t('portal.panel.backgroundImageType'), value: 1 }
                      ]"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.backgroundColor')">
                    <NColorPicker v-model:value="item.backgroundColor" :show-alpha="true" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem :label="$t('portal.panel.tipText')">
                    <NInput v-model:value="item.tip" :placeholder="$t('portal.panel.tipPlaceholder')" />
                  </NFormItem>
                </NGi>
              </NGrid>

              <div v-if="trendList.length > 1" class="trend-remove">
                <NButton size="small" type="error" ghost @click="handleRemoveTrend(index)">
                  <template #icon>
                    <NIcon :component="RemoveOutline" aria-hidden="true" />
                  </template>
                </NButton>
              </div>
            </NCard>
          </div>
        </div>

        <!-- 头像面板 -->
        <div v-if="formData.type === 'avatarPanel'" class="config-section">
          <AvatarPanel v-model="formData.parameter" />
        </div>

        <!-- 图册面板 -->
        <div v-if="formData.type === 'atlasPanel'" class="config-section">
          <AtlasPanel v-model="formData.parameter" />
        </div>

        <!-- 日历面板 -->
        <div v-if="formData.type === 'calendarPanel'" class="config-section">
          <CalendarPanel v-model="formData.parameter" />
        </div>

        <!-- 消息面板 -->
        <div v-if="formData.type === 'messagePanel'" class="config-section">
          <MessagePanel v-model="formData.parameter" />
        </div>

        <!-- 组合面板 -->
        <div v-if="formData.type === 'composePanel'" class="config-section">
          <ComposePanel v-model="formData.parameter" />
        </div>
      </NForm>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="loading" @click="handleSubmit">
          <template #icon>
            <NIcon :component="CheckmarkOutline" aria-hidden="true" />
          </template>
          {{ $t('portal.common.ok') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.modal-content {
  max-height: 65vh;
  overflow-y: auto;
}

.name-input-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name-input-wrapper :deep(.n-input) {
  flex: 1;
}

.config-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--line-color);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.trend-item {
  position: relative;
  margin-bottom: 12px;
}

.trend-remove {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>
