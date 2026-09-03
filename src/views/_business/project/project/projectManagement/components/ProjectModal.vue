<script setup lang="ts">
/**
 * 项目编辑弹窗组件
 * 
 * 功能说明：
 * 1. 新建/编辑项目
 * 2. 项目信息填写
 * 3. 成员选择
 * 4. 目标设置
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NDatePicker,
  NButton,
  NSpace,
  NUpload,
  NSwitch,
  NSpin,
  NColorPicker,
  NRate,
  NIcon,
  useMessage,
  NAvatar,
  NTag
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
;
import type { ProjectFormData, UserSelectorResult, ProjectTarget, DictItem } from '../types';
import {
  saveProjectManagement,
  fetchDictData,
  fetchCustomerCategoryList,
  fetchTaskSerial,
  uploadProjectFile
} from '../api';

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 弹窗标题 */
  title?: string;
  /** 编辑的项目数据 */
  projectData?: ProjectFormData | null;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  title: '新建项目',
  projectData: null
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

/** 表单数据 */
const formData = ref<ProjectFormData>({
  title: '',
  color: '#0088fe',
  type: [],
  emergency: '1',
  priority: 0,
  openComment: true,
  date: undefined,
  label: [],
  directors: [],
  monitors: [],
  copyUsers: [],
  members: []
});

/** 提交状态 */
const submitting = ref(false);

/** 项目类型选项 */
const projectTypeOptions = ref<DictItem[]>([]);

/** 紧急程度选项 */
const emergencyOptions = [
  { label: '一般', value: '1' },
  { label: '紧急', value: '2' },
  { label: '紧急重要', value: '3' }
];

/** 标签选项 */
const labelOptions = ref<DictItem[]>([]);

/** 客户类型选项 */
const customerTypeOptions = ref<DictItem[]>([]);

/** 目标列表 */
const targetList = ref<ProjectTarget[]>([
  {
    target: '',
    stageName: '',
    oaProjectTargetResultList: [{ value: '' }]
  }
]);

/** 上传文件列表 */
const fileList = ref<UploadFileInfo[]>([]);

/** 封面预览 */
const coverPreview = ref<string>('');

/** 预定义颜色 */
const predefineColors = [
  '#0088fe', '#67c23a', '#e6a23c', '#f56c6c', '#909399',
  '#19a058', '#d03050', '#0a48b8', '#7c4dff', '#00bcd4'
];

/** 计算总时长 */
const totalTime = computed(() => {
  if (!formData.value.date || formData.value.date.length !== 2) {
    return '';
  }
  const [start, end] = formData.value.date;
  if (!start || !end) return '';
  
  const diff = end - start;
  const days = Math.floor(diff / (24 * 60 * 60 * 1000));
  const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
  
  return `${days}天 ${hours}小时 ${minutes}分钟`;
});

/** 加载字典数据 */
async function loadDictData() {
  try {
    const [typeRes, labelRes, customerRes] = await Promise.all([
      fetchDictData('addProject'),
      fetchDictData('project_label'),
      fetchCustomerCategoryList()
    ]);
    
    if (typeRes?.code === '0') {
      projectTypeOptions.value = typeRes.data || [];
    }
    if (labelRes?.code === '0') {
      labelOptions.value = labelRes.data || [];
    }
    if (customerRes?.code === '0') {
      customerTypeOptions.value = customerRes.data || [];
    }
  } catch (error) {
    console.error('加载字典数据失败:', error);
  }
}

/** 获取流水号 */
async function loadSerialNumber() {
  try {
    const res = await fetchTaskSerial();
    if (res?.code === '0') {
      formData.value.serialNo = res.data;
    }
  } catch (error) {
    console.error('获取流水号失败:', error);
  }
}

/** 初始化表单 */
async function initForm() {
  await loadDictData();
  
  if (props.projectData) {
    // 编辑模式 - 填充数据
    formData.value = { ...props.projectData };
    if (props.projectData.date) {
      formData.value.date = props.projectData.date;
    }
    if (props.projectData.directors) {
      formData.value.directors = props.projectData.directors;
    }
    if (props.projectData.targetList) {
      targetList.value = props.projectData.targetList;
    }
    if (props.projectData.cover) {
      coverPreview.value = props.projectData.cover;
    }
  } else {
    // 新建模式
    formData.value = {
      title: '',
      color: '#0088fe',
      type: [],
      emergency: '1',
      priority: 0,
      openComment: true,
      date: undefined,
      label: [],
      directors: [],
      monitors: [],
      copyUsers: [],
      members: []
    };
    targetList.value = [
      {
        target: '',
        stageName: '',
        oaProjectTargetResultList: [{ value: '' }]
      }
    ];
    fileList.value = [];
    coverPreview.value = '';
    await loadSerialNumber();
  }
}

/** 验证表单 */
function validateForm(): boolean {
  if (!formData.value.title?.trim()) {
    message.error('请输入项目标题');
    return false;
  }
  if (!formData.value.type || formData.value.type.length === 0) {
    message.error('请选择项目类型');
    return false;
  }
  if (!formData.value.date || formData.value.date.length !== 2) {
    message.error('请选择项目时间');
    return false;
  }
  if (!formData.value.directors || formData.value.directors.length === 0) {
    message.error('请选择项目负责人');
    return false;
  }
  return true;
}

/** 提交表单 */
async function handleSubmit() {
  if (!validateForm()) return;
  
  submitting.value = true;
  
  try {
    const [beginDate, endDate] = formData.value.date || [null, null];
    
    // 处理标签
    const labelStr = formData.value.label?.join('|') || '';
    
    // 处理成员
    const memberList = [
      ...(formData.value.directors?.map(d => ({ userId: d.id, type: '2' })) || []),
      ...(formData.value.members?.map(m => ({ userId: m.id, type: '3' })) || []),
      ...(formData.value.monitors?.map(m => ({ userId: m.id, type: '5' })) || []),
      ...(formData.value.copyUsers?.map(c => ({ userId: c.id, type: '10' })) || [])
    ];
    
    const submitData = {
      id: formData.value.id,
      serialNo: formData.value.serialNo,
      name: formData.value.title,
      title: formData.value.title,
      comment: formData.value.content || '',
      color: formData.value.color,
      type: Array.isArray(formData.value.type) ? formData.value.type[0] : formData.value.type,
      emergency: formData.value.emergency,
      priority: formData.value.priority,
      status: '1',
      beginDate: beginDate ? new Date(beginDate).toISOString() : undefined,
      endDate: endDate ? new Date(endDate).toISOString() : undefined,
      label: labelStr,
      remarks: formData.value.remarks || '',
      client: formData.value.client || '',
      clientType: formData.value.clientType || '',
      cover: coverPreview.value,
      commentFlag: formData.value.openComment ? '1' : '0',
      totalTime: totalTime.value,
      oaProjectMemberList: memberList,
      oaProjectTargetList: targetList.value,
      dataFileList: fileList.value.map(f => ({
        fileName: f.name,
        filePath: (f.response as { relativeUrl?: string })?.relativeUrl || ''
      })),
      isNewRecord: !props.projectData
    };
    
    await saveProjectManagement(submitData);
    message.success(props.projectData ? '更新成功' : '创建成功');
    emit('success');
    handleClose();
  } catch (error) {
    console.error('保存项目失败:', error);
    message.error('保存项目失败');
  } finally {
    submitting.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 封面上传 */
function handleCoverUpload(options: { file: UploadFileInfo }) {
  const file = options.file.file;
  if (!file) return;
  
  uploadProjectFile(file as File).then(res => {
    if (res?.code === '0') {
      coverPreview.value = res.data?.relativeUrl || '';
      message.success('封面上传成功');
    }
  }).catch(() => {
    message.error('封面上传失败');
  });
}

/** 文件上传 */
function handleFileUpload(options: { file: UploadFileInfo }) {
  const file = options.file.file;
  if (!file) return;
  
  uploadProjectFile(file as File).then(res => {
    if (res?.code === '0') {
      fileList.value.push({
        ...options.file,
        url: res.data?.url || '',
        status: 'done'
      });
    }
  }).catch(() => {
    message.error('文件上传失败');
  });
}

/** 删除文件 */
function handleFileRemove(options: { file: UploadFileInfo }) {
  fileList.value = fileList.value.filter(f => f.name !== options.file.name);
}

/** 添加目标 */
function addTarget() {
  targetList.value.push({
    target: '',
    stageName: '',
    oaProjectTargetResultList: [{ value: '' }]
  });
}

/** 删除目标 */
function removeTarget(index: number) {
  targetList.value.splice(index, 1);
}

/** 添加子目标 */
function addSubTarget(targetIndex: number) {
  if (!targetList.value[targetIndex].oaProjectTargetResultList) {
    targetList.value[targetIndex].oaProjectTargetResultList = [];
  }
  targetList.value[targetIndex].oaProjectTargetResultList!.push({ value: '' });
}

/** 删除子目标 */
function removeSubTarget(targetIndex: number, subIndex: number) {
  targetList.value[targetIndex].oaProjectTargetResultList?.splice(subIndex, 1);
}

/** 选择用户（负责人） */
function selectDirectors() {
  // TODO: 集成用户选择器
  message.info('用户选择器功能开发中');
}

/** 监听 visible 变化 */
watch(() => props.visible, (val) => {
  if (val) {
    initForm();
  }
}, { immediate: true });
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    :title="title"
    style="width: 1200px; max-height: 90vh;"
    positive-text="确定"
    negative-text="取消"
    :loading="submitting"
    :mask-closable="false"
    @update:show="(val) => emit('update:visible', val)"
    @positive-click="handleSubmit"
    @negative-click="handleClose"
  >
    <div class="project-modal-content">
      <NSpin :show="submitting">
        <NForm
          :model="formData"
          label-placement="left"
          label-width="100"
          require-mark-placement="right-hanging"
        >
          <!-- 左侧表单 -->
          <div class="form-left">
            <!-- 标题 -->
            <NFormItem label="项目标题" required>
              <div class="title-input-wrapper">
                <NInput
                  v-model:value="formData.title"
                  placeholder="请输入项目标题"
                  :style="{ color: formData.color }"
                />
                <NColorPicker
                  v-model:value="formData.color"
                  :swatches="predefineColors"
                  show-alpha
                  size="small"
                  style="width: 60px; margin-left: 8px;"
                />
              </div>
            </NFormItem>

            <!-- 项目类型 -->
            <NFormItem label="项目类型" required>
              <NSelect
                v-model:value="formData.type"
                :options="projectTypeOptions.map(t => ({ label: t.label, value: t.name || t.value }))"
                placeholder="请选择项目类型"
                multiple
              />
            </NFormItem>

            <!-- 项目时间 -->
            <NFormItem label="项目时间" required>
              <NDatePicker
                v-model:value="formData.date"
                type="daterange"
                clearable
                style="width: 100%;"
                @update:value="() => {}"
              />
            </NFormItem>

            <!-- 总时长 -->
            <NFormItem label="总时长">
              <NInput :value="totalTime" readonly placeholder="自动计算" />
            </NFormItem>

            <!-- 项目内容 -->
            <NFormItem label="项目内容">
              <NInput
                v-model:value="formData.content"
                type="textarea"
                :rows="4"
                placeholder="请输入项目内容"
              />
            </NFormItem>

            <!-- 备注 -->
            <NFormItem label="备注">
              <NInput
                v-model:value="formData.remarks"
                type="textarea"
                :rows="2"
                placeholder="请输入备注"
              />
            </NFormItem>

            <!-- 负责人 -->
            <NFormItem label="负责人" required>
              <div class="user-list">
                <div v-for="user in formData.directors" :key="user.id" class="user-tag">
                  <NAvatar :size="24" round :src="user.photo || '/image/touxiang.svg'" />
                  <span>{{ user.name }}</span>
                  <NIcon
                    :component="CloseOutline"
                    class="remove-icon"
                    @click="formData.directors = formData.directors?.filter(u = aria-hidden="true"> u.id !== user.id)"
                  />
                </div>
                <NButton size="small" quaternary @click="selectDirectors">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  添加
                </NButton>
              </div>
            </NFormItem>

            <!-- 监控人 -->
            <NFormItem label="监控人">
              <div class="user-list">
                <div v-for="user in formData.monitors" :key="user.id" class="user-tag">
                  <NAvatar :size="24" round :src="user.photo || '/image/touxiang.svg'" />
                  <span>{{ user.name }}</span>
                  <NIcon
                    :component="CloseOutline"
                    class="remove-icon"
                    @click="formData.monitors = formData.monitors?.filter(u = aria-hidden="true"> u.id !== user.id)"
                  />
                </div>
                <NButton size="small" quaternary @click="selectDirectors">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  添加
                </NButton>
              </div>
            </NFormItem>

            <!-- 抄送人 -->
            <NFormItem label="抄送人">
              <div class="user-list">
                <div v-for="user in formData.copyUsers" :key="user.id" class="user-tag">
                  <NAvatar :size="24" round :src="user.photo || '/image/touxiang.svg'" />
                  <span>{{ user.name }}</span>
                  <NIcon
                    :component="CloseOutline"
                    class="remove-icon"
                    @click="formData.copyUsers = formData.copyUsers?.filter(u = aria-hidden="true"> u.id !== user.id)"
                  />
                </div>
                <NButton size="small" quaternary @click="selectDirectors">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  添加
                </NButton>
              </div>
            </NFormItem>

            <!-- 项目成员 -->
            <NFormItem label="项目成员">
              <div class="user-list">
                <div v-for="user in formData.members" :key="user.id" class="user-tag">
                  <NAvatar :size="24" round :src="user.photo || '/image/touxiang.svg'" />
                  <span>{{ user.name }}</span>
                  <NIcon
                    :component="CloseOutline"
                    class="remove-icon"
                    @click="formData.members = formData.members?.filter(u = aria-hidden="true"> u.id !== user.id)"
                  />
                </div>
                <NButton size="small" quaternary @click="selectDirectors">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  添加
                </NButton>
              </div>
            </NFormItem>

            <!-- 项目目标 -->
            <NFormItem label="项目目标">
              <div class="target-list">
                <div v-for="(target, index) in targetList" :key="index" class="target-item">
                  <div class="target-row">
                    <NInput
                      v-model:value="target.target"
                      placeholder="请输入目标"
                      class="target-input"
                    />
                    <NButton
                      v-if="index === targetList.length - 1"
                      size="small"
                      quaternary
                      @click="addTarget"
                    >
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                    <NButton
                      v-else
                      size="small"
                      quaternary
                      type="error"
                      @click="removeTarget(index)"
                    >
                      <template #icon>
                        <NIcon :component="CloseOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                  <!-- 子目标 -->
                  <div class="sub-targets">
                    <div
                      v-for="(subTarget, subIndex) in target.oaProjectTargetResultList"
                      :key="subIndex"
                      class="sub-target-row"
                    >
                      <NInput
                        v-model:value="subTarget.value"
                        placeholder="请输入工作项"
                        size="small"
                      />
                      <NButton
                        v-if="subIndex === target.oaProjectTargetResultList!.length - 1"
                        size="tiny"
                        quaternary
                        @click="addSubTarget(index)"
                      >
                        <template #icon>
                          <NIcon :component="AddOutline" aria-hidden="true" />
                        </template>
                      </NButton>
                      <NButton
                        v-else
                        size="tiny"
                        quaternary
                        type="error"
                        @click="removeSubTarget(index, subIndex)"
                      >
                        <template #icon>
                          <NIcon :component="CloseOutline" aria-hidden="true" />
                        </template>
                      </NButton>
                    </div>
                  </div>
                </div>
              </div>
            </NFormItem>
          </div>

          <!-- 右侧配置 -->
          <div class="form-right">
            <!-- 紧急程度 -->
            <NFormItem label="紧急程度">
              <NSelect
                v-model:value="formData.emergency"
                :options="emergencyOptions"
                placeholder="请选择紧急程度"
              />
            </NFormItem>

            <!-- 优先级 -->
            <NFormItem label="优先级">
              <NRate v-model:value="formData.priority" />
            </NFormItem>

            <!-- 客户名称 -->
            <NFormItem label="客户名称">
              <NInput v-model:value="formData.client" placeholder="请输入客户名称" />
            </NFormItem>

            <!-- 客户类型 -->
            <NFormItem label="客户类型">
              <NSelect
                v-model:value="formData.clientType"
                :options="customerTypeOptions.map(c => ({ label: c.name, value: c.value }))"
                placeholder="请选择客户类型"
                clearable
              />
            </NFormItem>

            <!-- 标签 -->
            <NFormItem label="标签">
              <NSelect
                v-model:value="formData.label"
                :options="labelOptions.map(l => ({ label: l.label, value: l.name || l.value }))"
                placeholder="请选择标签"
                multiple
                tag
              />
            </NFormItem>

            <!-- 封面图 -->
            <NFormItem label="封面图">
              <div class="cover-upload">
                <NUpload
                  :file-list="coverPreview ? [{ name: 'cover', url: coverPreview, status: 'done' }] : []"
                  :max="1"
                  accept="image/*"
                  @update:file-list="(list) => { if (list.length > 0) handleCoverUpload({ file: list[0] }); else coverPreview = ''; }"
                >
                  <NButton size="small">
                    <template #icon>
                      <NIcon :component="ImageOutline" aria-hidden="true" />
                    </template>
                    上传封面
                  </NButton>
                </NUpload>
                <img v-if="coverPreview" :src="coverPreview" class="cover-preview" alt="封面预览" />
              </div>
            </NFormItem>

            <!-- 附件 -->
            <NFormItem label="附件">
              <NUpload
                v-model:file-list="fileList"
                multiple
                @update:file-list="handleFileUpload"
              >
                <NButton size="small">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  上传附件
                </NButton>
              </NUpload>
            </NFormItem>

            <!-- 开启评论 -->
            <NFormItem label="开启评论">
              <NSwitch v-model:value="formData.openComment" />
            </NFormItem>
          </div>
        </NForm>
      </NSpin>
    </div>
  </NModal>
</template>

<style scoped>
.project-modal-content {
  max-height: 70vh;
  overflow-y: auto;
  padding: 16px;
}

.project-modal-content :deep(.n-form) {
  display: flex;
  gap: 24px;
}

.project-modal-content :deep(.n-form-item) {
  margin-bottom: 16px;
}

.form-left {
  flex: 2;
}

.form-right {
  flex: 1;
  min-width: 280px;
  background: var(--hover-bg-color);
  padding: 16px;
  border-radius: 8px;
}

.title-input-wrapper {
  display: flex;
  align-items: center;
  width: 100%;
}

.title-input-wrapper :deep(.n-input) {
  flex: 1;
}

.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.user-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: var(--hover-bg-color);
  border-radius: 16px;
  font-size: 13px;
}

.user-tag .remove-icon {
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.2s;
}

.user-tag .remove-icon:hover {
  opacity: 1;
}

.target-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.target-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.target-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.target-input {
  flex: 1;
}

.sub-targets {
  margin-top: 8px;
  padding-left: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sub-target-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sub-target-row :deep(.n-input) {
  flex: 1;
}

.cover-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cover-preview {
  width: 120px;
  height: 80px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e8e8e8;
}
</style>
