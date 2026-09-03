<script setup lang="ts">
/**
 * 新增/编辑面板设置弹窗
 * j前端参考: 旧tr/src/views/panelSettings/addSetting.vue
 */
import { ref, reactive, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSwitch,
  NSpace,
  NButton,
  NIcon,
  NGrid,
  NGi,
  NInputNumber,
  NColorPicker,
  useMessage
} from 'naive-ui';
import {
  AddCircleOutline,
  RemoveCircleOutline
} from '@vicons/ionicons5';;;
import {
  saveSetting,
  type PanelSetting,
  PANEL_TYPE_OPTIONS,
  type PanelType
} from '@/service/api/panelSettings';

const props = defineProps<{
  show: boolean;
  record: PanelSetting | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const loading = ref(false);
const isEdit = computed(() => !!props.record);

const formData = reactive({
  name: '',
  type: 'appPanel' as PanelType,
  nameSwitch: true,
  parameter: ''
});

const appFormData = reactive({
  appName: '',
  appList: [] as PanelAppItem[],
  style: '1',
  isShowClassify: true,
  layout: '1',
  isAdd: false
});

/** 面板应用项 */
interface PanelAppItem {
  id?: string | number;
  appId?: string | number;
  appName?: string;
  icon?: string;
  url?: string;
  [key: string]: unknown;
}

const dataPanelFormData = reactive({
  trendList: [
    {
      name: '',
      fontSize: 14,
      color: '#000000',
      valueFontSize: 24,
      valueColor: '#1890ff',
      interface: '',
      appName: '',
      appList: {} as any,
      pwStyle: '1',
      bsStyle: '1',
      radius: 8,
      backgroundImageType: 0,
      backgroundColor: '#ffffff',
      tip: ''
    }
  ]
});

watch(() => props.show, (val) => {
  if (val) {
    if (props.record) {
      formData.name = props.record.name;
      formData.type = props.record.type as PanelType;
      formData.nameSwitch = props.record.nameSwitch === 1;
      if (formData.type === 'dataPanel' && props.record.parameter) {
        try {
          const parsed = JSON.parse(props.record.parameter);
          if (Array.isArray(parsed)) {
            dataPanelFormData.trendList = parsed;
          }
        } catch (e) {
          console.error('Parse parameter error:', e);
        }
      }
    } else {
      resetForm();
    }
  }
});

function resetForm() {
  formData.name = '';
  formData.type = 'appPanel';
  formData.nameSwitch = true;
  formData.parameter = '';
  appFormData.appName = '';
  appFormData.appList = [];
  appFormData.style = '1';
  appFormData.isShowClassify = true;
  appFormData.layout = '1';
  appFormData.isAdd = false;
  dataPanelFormData.trendList = [
    {
      name: '',
      fontSize: 14,
      color: '#000000',
      valueFontSize: 24,
      valueColor: '#1890ff',
      interface: '',
      appName: '',
      appList: {},
      pwStyle: '1',
      bsStyle: '1',
      radius: 8,
      backgroundImageType: 0,
      backgroundColor: '#ffffff',
      tip: ''
    }
  ];
}

function handleClose() {
  emit('update:show', false);
}

async function handleSubmit() {
  if (!formData.name) {
    message.warning('请输入面板名称');
    return;
  }

  loading.value = true;
  try {
    let parameter = {};
    
    if (formData.type === 'dataPanel') {
      parameter = dataPanelFormData.trendList;
    } else if (formData.type === 'appPanel') {
      parameter = appFormData;
    }

    const data: Partial<PanelSetting> = {
      name: formData.name,
      type: formData.type,
      nameSwitch: formData.nameSwitch ? 1 : 0,
      parameter: JSON.stringify(parameter)
    };

    if (props.record?.id) {
      data.id = props.record.id;
    }

    const res = await saveSetting(data);
    if (res.code === 0) {
      emit('success');
    } else {
      message.error(res.msg || '保存失败');
    }
  } catch (error) {
    console.error('Save setting error:', error);
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

function addTrendItem() {
  dataPanelFormData.trendList.push({
    name: '',
    fontSize: 14,
    color: '#000000',
    valueFontSize: 24,
    valueColor: '#1890ff',
    interface: '',
    appName: '',
    appList: {},
    pwStyle: '1',
    bsStyle: '1',
    radius: 8,
    backgroundImageType: 0,
    backgroundColor: '#ffffff',
    tip: ''
  });
}

function removeTrendItem(index: number) {
  if (dataPanelFormData.trendList.length > 1) {
    dataPanelFormData.trendList.splice(index, 1);
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? '编辑面板' : '新建面板'"
    :style="{ width: '800px' }"
    :mask-closable="false"
    @close="handleClose"
  >
    <NGrid :cols="2" :x-gap="16" :y-gap="16">
      <NGi>
        <NFormItem label="面板类型">
          <NSelect
            v-model:value="formData.type"
            :options="PANEL_TYPE_OPTIONS"
            placeholder="请选择类型"
          />
        </NFormItem>
      </NGi>
      <NGi>
        <NFormItem label="面板名称">
          <NSpace vertical>
            <NSwitch v-model:value="formData.nameSwitch" />
            <NInput
              v-model:value="formData.name"
              placeholder="输入面板名称"
              :disabled="!formData.nameSwitch"
            />
          </NSpace>
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 应用面板配置 -->
    <template v-if="formData.type === 'appPanel'">
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGi>
          <NFormItem label="选择应用">
            <NInput v-model:value="appFormData.appName" placeholder="选择应用（可多选）" readonly />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="选择样式">
            <NSelect
              v-model:value="appFormData.style"
              :options="[
                { label: '样式1', value: '1' },
                { label: '样式2', value: '2' },
                { label: '样式3', value: '3' }
              ]"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="显示分类">
            <NSwitch v-model:value="appFormData.isShowClassify" />
          </NFormItem>
        </NGi>
        <NGi v-if="appFormData.isShowClassify">
          <NFormItem label="分类布局">
            <NSelect
              v-model:value="appFormData.layout"
              :options="[
                { label: '左右', value: '1' },
                { label: '上下', value: '2' }
              ]"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </template>

    <!-- 动态数据面板配置 -->
    <template v-if="formData.type === 'dataPanel'">
      <div class="data-panel-config">
        <div v-for="(item, index) in dataPanelFormData.trendList" :key="index" class="trend-item">
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="动态数据">
                <NSpace vertical>
                  <NInput v-model:value="item.name" placeholder="请输入名称" />
                  <NInputNumber v-model:value="item.fontSize" placeholder="字号" />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="数据接口">
                <NSpace vertical>
                  <NInput v-model:value="item.interface" placeholder="输入接口" />
                  <NInputNumber v-model:value="item.valueFontSize" placeholder="数值字号" />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="提示文字">
                <NInput v-model:value="item.tip" placeholder="请输入" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="操作">
                <NSpace>
                  <NButton
                    v-if="dataPanelFormData.trendList.length > 1"
                    type="error"
                    size="small"
                    @click="removeTrendItem(index)"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                    </template>
                  </NButton>
                  <NButton type="primary" size="small" @click="addTrendItem">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </template>
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </div>
      </div>
    </template>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.data-panel-config {
  margin-top: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.trend-item {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 12px;
}

.trend-item:last-child {
  margin-bottom: 0;
}
</style>
