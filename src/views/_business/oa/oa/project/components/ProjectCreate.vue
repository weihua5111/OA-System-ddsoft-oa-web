<script setup lang="ts">
/**
 * 创建/编辑项目组件
 * FlowEngine Reborn 前端项目
 */
import { ref, reactive, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NDatePicker,
  NInputNumber,
  NSpace,
  NButton,
  NIcon,
  NColorPicker,
  NSpin,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import type { Project, ProjectDTO, ProjectStatus } from '../types';
import { PROJECT_STATUS_OPTIONS, PROJECT_STATUS_MAP } from '../types';
import {
  fetchProjectCreate,
  fetchProjectUpdate
} from '../api';

const props = defineProps<{
  show: boolean;
  project?: Project | null;
  isEdit?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

/** 表单数据 */
const formData = reactive<ProjectDTO>({
  name: '',
  description: '',
  status: 'planning',
  priority: 3,
  color: '#1890ff',
  startDate: '',
  endDate: '',
  deadline: '',
  leaderId: undefined,
  tags: [],
  visibility: 'team'
});

/** 表单引用 */
const formRef = ref<any>(null);

/** 加载状态 */
const loading = ref(false);

/** 优先级选项 */
const priorityOptions = [
  { label: '紧急', value: 1 },
  { label: '高', value: 2 },
  { label: '中', value: 3 },
  { label: '低', value: 4 },
  { label: '最低', value: 5 }
];

/** 可见性选项 */
const visibilityOptions = [
  { label: '私有 - 仅自己可见', value: 'private' },
  { label: '团队 - 项目成员可见', value: 'team' },
  { label: '公开 - 所有人均可见', value: 'public' }
];

/** 表单验证规则 */
const rules = {
  name: {
    required: true,
    message: '请输入项目名称',
    trigger: 'blur'
  }
};

/** 监听项目数据变化 */
watch(() => props.project, (newProject) => {
  if (newProject) {
    Object.assign(formData, {
      id: newProject.id,
      name: newProject.name || newProject.title || '',
      description: newProject.description || '',
      status: newProject.status || 'planning',
      priority: newProject.priority || 3,
      color: newProject.color || '#1890ff',
      startDate: newProject.startDate || '',
      endDate: newProject.endDate || '',
      deadline: newProject.deadline || '',
      leaderId: newProject.leaderId,
      tags: newProject.tags || [],
      visibility: newProject.visibility || 'team'
    });
  } else {
    // 重置表单
    Object.assign(formData, {
      id: undefined,
      name: '',
      description: '',
      status: 'planning',
      priority: 3,
      color: '#1890ff',
      startDate: '',
      endDate: '',
      deadline: '',
      leaderId: undefined,
      tags: [],
      visibility: 'team'
    });
  }
}, { immediate: true });

/** 提交表单 */
async function handleSubmit() {
  if (!formRef.value) return;
  
  try {
    await formRef.value.validate();
  } catch {
    return;
  }
  
  loading.value = true;
  
  try {
    if (props.isEdit && props.project?.id) {
      // 更新项目
      await fetchProjectUpdate(props.project.id, formData);
      message.success('项目更新成功');
    } else {
      // 创建项目
      await fetchProjectCreate(formData);
      message.success('项目创建成功');
    }
    
    emit('success');
    handleClose();
  } catch (error) {
    message.error(props.isEdit ? '更新项目失败' : '创建项目失败');
    console.error('Submit project error:', error);
  } finally {
    loading.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:show', false);
}

/** 取消 */
function handleCancel() {
  handleClose();
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? '编辑项目' : '创建项目'"
    style="width: 600px; max-width: 90vw;"
    :mask-closable="false"
    @update:show="(val) => emit('update:show', val)"
  >
    <NSpin :show="loading">
      <NForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="100"
      >
        <!-- 项目名称 -->
        <NFormItem label="项目名称" path="name">
          <NInput
            v-model:value="formData.name"
            placeholder="请输入项目名称"
            maxlength="100"
            show-count
          />
        </NFormItem>
        
        <!-- 项目描述 -->
        <NFormItem label="项目描述" path="description">
          <NInput
            v-model:value="formData.description"
            type="textarea"
            placeholder="请输入项目描述"
            :rows="3"
            maxlength="500"
            show-count
          />
        </NFormItem>
        
        <!-- 项目状态 -->
        <NFormItem label="项目状态" path="status">
          <NSelect
            v-model:value="formData.status"
            :options="PROJECT_STATUS_OPTIONS.filter(o => o.value !== '')"
            placeholder="请选择项目状态"
          />
        </NFormItem>
        
        <!-- 项目优先级 -->
        <NFormItem label="优先级" path="priority">
          <NSelect
            v-model:value="formData.priority"
            :options="priorityOptions"
            placeholder="请选择优先级"
          />
        </NFormItem>
        
        <!-- 项目颜色 -->
        <NFormItem label="项目颜色" path="color">
          <NColorPicker
            v-model:value="formData.color"
            :swatches="[
              '#1890ff',
              '#52c41a',
              '#faad14',
              '#ff4d4f',
              '#722ed1',
              '#eb2f96',
              '#13c2c2',
              '#fa8c16'
            ]"
          />
        </NFormItem>
        
        <!-- 时间信息 -->
        <NFormItem label="开始日期" path="startDate">
          <NDatePicker
            v-model:value="formData.startDate"
            type="date"
            style="width: 100%;"
            placeholder="请选择开始日期"
            clearable
          />
        </NFormItem>
        
        <NFormItem label="结束日期" path="endDate">
          <NDatePicker
            v-model:value="formData.endDate"
            type="date"
            style="width: 100%;"
            placeholder="请选择结束日期"
            clearable
          />
        </NFormItem>
        
        <NFormItem label="截止日期" path="deadline">
          <NDatePicker
            v-model:value="formData.deadline"
            type="date"
            style="width: 100%;"
            placeholder="请选择截止日期"
            clearable
          />
        </NFormItem>
        
        <!-- 可见性 -->
        <NFormItem label="可见范围" path="visibility">
          <NSelect
            v-model:value="formData.visibility"
            :options="visibilityOptions"
            placeholder="请选择可见范围"
          />
        </NFormItem>
      </NForm>
      
      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCancel">
            取消
          </NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">
            <template #icon>
              <Icon icon="ion:-save-outline" aria-hidden="true" />
            </template>
            {{ isEdit ? '保存' : '创建' }}
          </NButton>
        </NSpace>
      </template>
    </NSpin>
  </NModal>
</template>

<style scoped>
</style>
