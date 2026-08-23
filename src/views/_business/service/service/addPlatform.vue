<script setup lang="ts">
/**
 * 新增/编辑工作专题(平台)页面 - AddPlatform.vue
 * @author chenweihua
 */
import { ref, onMounted } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NInput,
  NSelect,
  NSpace,
  NSwitch,
  NTabs,
  NTabPane,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import {
  saveWorkSpecial,
  updateWorkSpecial,
  fetchWorkSpecialById,
  fetchColumnList,
  fetchClassifyList
} from '@/service/api/modules/service';
import type {
  WorkSpecialDTO,
  WorkSpecialSaveParams,
  ColumnDTO,
  ClassifyDTO,
  HeadSettingItem,
  TabSettingItem,
  RightSettingItem
} from './types';

defineOptions({
  name: 'AddPlatform'
});

interface Props {
  id?: string | number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
  success: [];
}>();

const message = useMessage();
const loading = ref(false);
const submitting = ref(false);

// 表单数据
const formData = ref<Partial<WorkSpecialSaveParams>>({
  columnName: '',
  columnId: '',
  type: '',
  showRight: '0',
  headTitle: '',
  headColor: '#ffffff',
  headWidth: '',
  headHeight: '',
  headContent: '',
  headType: '[]',
  tabType: '[]',
  rightType: '[]',
  backgroundType: '0',
  gradient: '',
  headBackgroundType: '0',
  headGradient: '',
  roleButton: '[]'
});

// 栏目列表
const columnList = ref<ColumnDTO[]>([]);
// 分类列表
const classifyList = ref<ClassifyDTO[]>([]);

// JSON 配置
const headTypeList = ref<HeadSettingItem[]>([]);
const tabTypeList = ref<TabSettingItem[]>([]);
const rightTypeList = ref<RightSettingItem[]>([]);
const roleButtonList = ref<HeadSettingItem[]>([]);

// 颜色预设
const colorPresets = [
  '#ff4500', '#ff8c00', '#ffd700', '#90ee90', '#1e90ff', '#c71585',
  'rgba(255,69,0,0.68)', 'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui
  '#e5c100', 'rgba(120,180,100,0.5)',
  '#008b8b', 'rgba(80,130,220,0.73)'
];

// 位置选项
const positionOptions = [
  { label: '左上角', value: 'leftTop' },
  { label: '顶部中', value: 'topCenter' },
  { label: '右上角', value: 'rightTop' },
  { label: '左下角', value: 'leftBottom' },
  { label: '底部中', value: 'bottomCenter' },
  { label: '右下角', value: 'rightBottom' }
];

// 应用类型选项
const appTypeOptions = [
  { label: '按钮', value: '1' },
  { label: '应用', value: '2' }
];

async function loadColumnList() {
  try {
    const res = await fetchColumnList(13);
    if (res.data) {
      columnList.value = res.data;
    }
  } catch (error) {
    console.error('Failed to load column list', error);
  }
}

async function loadClassifyList(columnId: string) {
  try {
    const res = await fetchClassifyList(columnId);
    if (res.data) {
      classifyList.value = res.data;
    }
  } catch (error) {
    console.error('Failed to load classify list', error);
  }
}

async function loadDetail() {
  if (!props.id) return;

  loading.value = true;
  try {
    const res = await fetchWorkSpecialById(props.id);
    if (res.data) {
      const data = res.data;
      formData.value = {
        ...data,
        headType: data.headType || '[]',
        tabType: data.tabType || '[]',
        rightType: data.rightType || '[]',
        roleButton: data.roleButton || '[]'
      };

      // 解析 JSON 配置
      try {
        headTypeList.value = JSON.parse(data.headType || '[]');
      } catch {
        headTypeList.value = [];
      }

      try {
        tabTypeList.value = JSON.parse(data.tabType || '[]');
      } catch {
        tabTypeList.value = [];
      }

      try {
        rightTypeList.value = JSON.parse(data.rightType || '[]');
      } catch {
        rightTypeList.value = [];
      }

      try {
        roleButtonList.value = JSON.parse(data.roleButton || '[]');
      } catch {
        roleButtonList.value = [];
      }

      // 加载分类列表
      if (data.columnId) {
        loadClassifyList(data.columnId);
      }
    }
  } catch (error) {
    message.error('加载详情失败');
  } finally {
    loading.value = false;
  }
}

async function handleSubmit() {
  if (!formData.value.columnName) {
    message.error('请输入专题名称');
    return;
  }

  submitting.value = true;
  try {
    // 序列化 JSON 配置
    const submitData: WorkSpecialSaveParams = {
      ...formData.value,
      headType: JSON.stringify(headTypeList.value),
      tabType: JSON.stringify(tabTypeList.value),
      rightType: JSON.stringify(rightTypeList.value),
      roleButton: JSON.stringify(roleButtonList.value)
    } as WorkSpecialSaveParams;

    if (props.id) {
      await updateWorkSpecial({ ...submitData, id: props.id as string });
      message.success('更新成功');
    } else {
      await saveWorkSpecial(submitData);
      message.success('创建成功');
    }

    emit('success');
    emit('close');
  } catch (error) {
    message.error(props.id ? '更新失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
}

function handleColumnChange(value: string) {
  formData.value.columnId = value;
  loadClassifyList(value);
}

function addHeadItem() {
  headTypeList.value.push({
    type: '1',
    title: '',
    icon: '',
    position: ''
  });
}

function removeHeadItem(index: number) {
  headTypeList.value.splice(index, 1);
}

function addTabItem() {
  tabTypeList.value.push({
    tabName: '',
    tabList: [{
      title: '',
      appList: []
    }]
  });
}

function removeTabItem(index: number) {
  tabTypeList.value.splice(index, 1);
}

function addRightItem() {
  rightTypeList.value.push({
    title: '',
    btnList: []
  });
}

function removeRightItem(index: number) {
  rightTypeList.value.splice(index, 1);
}

function addRoleButtonItem() {
  roleButtonList.value.push({
    type: '1',
    title: '',
    icon: '',
    position: ''
  });
}

function removeRoleButtonItem(index: number) {
  roleButtonList.value.splice(index, 1);
}

onMounted(() => {
  loadColumnList();
  loadDetail();
});
</script>

<template>
  <div class="add-platform">
    <NForm
      :model="formData"
      label-placement="top"
      require-mark-placement="right-hanging"
    >
      <NTabs type="line" animated>
        <!-- 综合设置 -->
        <NTabPane name="basic" tab="综合设置">
          <NCard :bordered="false">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="专题名称">
                  <NInput
                    v-model:value="formData.columnName"
                    placeholder="请输入专题名称"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="栏目">
                  <NSelect
                    v-model:value="formData.columnId"
                    :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                    placeholder="请选择栏目"
                    clearable
                    @update:value="handleColumnChange"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="类型">
                  <NSelect
                    v-model:value="formData.type"
                    :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
                    placeholder="请选择类型"
                    clearable
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="是否显示右侧区域">
                  <NSwitch v-model:value="formData.showRight" />
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="背景类型">
                  <NSpace>
                    <NSelect
                      v-model:value="formData.backgroundType"
                      :options="[
                        { label: '颜色', value: '0' },
                        { label: '图片', value: '1' }
                      ]"
                      style="width: 120px"
                    />
                    <template v-if="formData.backgroundType === '0'">
                      <NColorPicker
                        v-model:value="formData.gradient"
                        :presets="colorPresets.map(c => ({ label: c, value: c }))"
                        :swatches="colorPresets"
                        show-alpha
                      />
                    </template>
                    <template v-else>
                      <NUpload
                        action="/api/fe/FileUploadServer/uploadFile"
                        :data="{ direName: 'platform' }"
                        :max="1"
                        accept="image/*"
                      >
                        <NButton>上传图片</NButton>
                      </NUpload>
                    </template>
                  </NSpace>
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="路由URL">
                  <NText depth="3">
                    {{ formData.id ? `${$window.location.host}/platformDetail?id=${formData.id}` : '保存后自动生成' }}
                  </NText>
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 头部设置 -->
        <NTabPane name="header" tab="头部设置">
          <NCard :bordered="false">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="头部标题">
                  <NInput
                    v-model:value="formData.headTitle"
                    placeholder="请输入头部标题"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="标题颜色">
                  <NColorPicker
                    v-model:value="formData.headColor"
                    :presets="colorPresets.map(c => ({ label: c, value: c }))"
                    :swatches="colorPresets"
                    show-alpha
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="应用详情宽度(%)">
                  <NInput
                    v-model:value="formData.headWidth"
                    placeholder="如: 80"
                  />
                </NFormItem>
              </NGi>

              <NGi>
                <NFormItem label="应用详情高度(px)">
                  <NInput
                    v-model:value="formData.headHeight"
                    placeholder="如: 400"
                  />
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="头部内容">
                  <NInput
                    v-model:value="formData.headContent"
                    type="textarea"
                    placeholder="请输入头部内容"
                    :rows="3"
                  />
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="头部背景类型">
                  <NSpace>
                    <NSelect
                      v-model:value="formData.headBackgroundType"
                      :options="[
                        { label: '颜色', value: '0' },
                        { label: '图片', value: '1' }
                      ]"
                      style="width: 120px"
                    />
                    <template v-if="formData.headBackgroundType === '0'">
                      <NColorPicker
                        v-model:value="formData.headGradient"
                        :presets="colorPresets.map(c => ({ label: c, value: c }))"
                        :swatches="colorPresets"
                        show-alpha
                      />
                    </template>
                    <template v-else>
                      <NUpload
                        action="/api/fe/FileUploadServer/uploadFile"
                        :data="{ direName: 'platform' }"
                        :max="1"
                        accept="image/*"
                      >
                        <NButton>上传图片</NButton>
                      </NUpload>
                    </template>
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>

            <!-- 头部设置项 -->
            <NCard title="头部按钮/应用" :bordered="false" size="small">
              <div v-for="(item, index) in headTypeList" :key="index" class="setting-item">
                <NGrid :cols="4" :x-gap="12">
                  <NGi>
                    <NSelect
                      v-model:value="item.type"
                      :options="appTypeOptions"
                      placeholder="类型"
                    />
                  </NGi>
                  <NGi>
                    <NInput v-model:value="item.title" placeholder="标题" />
                  </NGi>
                  <NGi>
                    <NSelect
                      v-model:value="item.position"
                      :options="positionOptions"
                      placeholder="位置"
                      clearable
                    />
                  </NGi>
                  <NGi>
                    <NButton type="error" size="small" @click="removeHeadItem(index)">删除</NButton>
                  </NGi>
                </NGrid>
              </div>
              <NButton type="primary" size="small" @click="addHeadItem">添加头部项</NButton>
            </NCard>
          </NCard>
        </NTabPane>

        <!-- 中间Tab设置 -->
        <NTabPane name="tab" tab="中间Tab设置">
          <NCard :bordered="false">
            <div v-for="(tab, tabIndex) in tabTypeList" :key="tabIndex" class="setting-block">
              <NGrid :cols="2" :x-gap="12">
                <NGi>
                  <NFormItem label="Tab名称">
                    <NInput v-model:value="tab.tabName" placeholder="Tab名称" />
                  </NFormItem>
                </NGi>
                <NGi style="display: flex; align-items: flex-end; padding-bottom: 12px">
                  <NButton type="error" size="small" @click="removeTabItem(tabIndex)">删除Tab</NButton>
                </NGi>
              </NGrid>
            </div>
            <NButton type="primary" @click="addTabItem">添加Tab</NButton>
          </NCard>
        </NTabPane>

        <!-- 右区设置 -->
        <NTabPane name="right" tab="右区设置">
          <NCard :bordered="false">
            <div v-for="(item, index) in rightTypeList" :key="index" class="setting-item">
              <NGrid :cols="3" :x-gap="12">
                <NGi>
                  <NFormItem label="标题">
                    <NInput v-model:value="item.title" placeholder="标题" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="字号">
                    <NInput v-model:value="item.fontSize" placeholder="如: 20" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NButton type="error" size="small" @click="removeRightItem(index)">删除</NButton>
                </NGi>
              </NGrid>
            </div>
            <NButton type="primary" @click="addRightItem">添加右区</NButton>
          </NCard>
        </NTabPane>

        <!-- 角色按钮设置 -->
        <NTabPane name="role" tab="角色按钮设置">
          <NCard :bordered="false">
            <div v-for="(item, index) in roleButtonList" :key="index" class="setting-item">
              <NGrid :cols="4" :x-gap="12">
                <NGi>
                  <NSelect
                    v-model:value="item.type"
                    :options="appTypeOptions"
                    placeholder="类型"
                  />
                </NGi>
                <NGi>
                  <NInput v-model:value="item.title" placeholder="标题" />
                </NGi>
                <NGi>
                  <NInput v-model:value="item.position" placeholder="位置" />
                </NGi>
                <NGi>
                  <NButton type="error" size="small" @click="removeRoleButtonItem(index)">删除</NButton>
                </NGi>
              </NGrid>
            </div>
            <NButton type="primary" @click="addRoleButtonItem">添加角色按钮</NButton>
          </NCard>
        </NTabPane>
      </NTabs>

      <!-- 提交按钮 -->
      <div class="form-actions">
        <NSpace justify="end">
          <NButton @click="emit('close')">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">
            {{ props.id ? '更新' : '创建' }}
          </NButton>
        </NSpace>
      </div>
    </NForm>
  </div>
</template>

<style scoped lang="scss">
.add-platform {
  padding: 16px;
}

.setting-item {
  margin-bottom: 16px;
  padding: 16px;
  border: 1px solid #eee;
  border-radius: 8px;
}

.setting-block {
  margin-bottom: 16px;
  padding: 16px;
  border: 1px solid #eee;
  border-radius: 8px;
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #eee;
}
</style>
