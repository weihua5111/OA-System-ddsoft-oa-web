<script setup lang="ts">
/**
 * 项目编辑弹窗
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { ref, watch, computed, h } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NDatePicker,
  NButton,
  NSpace,
  NIcon,
  NUpload,
  NAvatar,
  NPopover,
  NRadio,
  NColorPicker,
  NSpin,
  useMessage,
  NScrollbar
} from 'naive-ui';
import type { UploadFileInfo, FormRules } from 'naive-ui';
;
import { useAuthStore } from '@/store/modules/auth';
import {
  fetchProjectTypeDict,
  fetchProjectLabelDict,
  fetchSerialNo,
  saveProject,
  uploadFile,
  fetchCustomerCategory
} from './api';
import type { Project, ProjectMember, ProjectTarget, FileInfo } from './types';

const props = defineProps<{
  show: boolean;
  title: string;
  project?: Project | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();

const message = useMessage();
const authStore = useAuthStore();

// 弹窗状态
const visible = computed({
  get: () => props.show,
  set: (val) => emit('update:show', val)
});

// 表单数据
const formData = ref({
  id: '',
  serialNo: '',
  title: '',
  color: '#595959',
  type: [] as string[],
  emergency: undefined as string | undefined,
  priority: 0,
  label: [] as string[],
  date: [] as [number, number] | null,
  beginDate: '',
  endDate: '',
  interval: '',
  content: '',
  remarks: '',
  nodeName: '',
  nodeId: '',
  client: '',
  clientType: undefined as string | undefined,
  openComment: true,
  cover: ''
});

// 成员数据
const directorList = ref<{ id: string; name: string; photo: string }[]>([]);
const monitorList = ref<{ id: string; name: string; photo: string }[]>([]);
const copyList = ref<{ id: string; name: string; photo: string }[]>([]);
const memberList = ref<{ id: string; name: string; photo: string }[]>([]);

// 目标数据
const targetList = ref<ProjectTarget[]>([
  {
    target: '',
    stageName: '',
    oaProjectTargetResultList: [{ value: '' }]
  }
]);

// 附件列表
const fileList = ref<UploadFileInfo[]>([]);
const coverUrl = ref('');

// 字典选项
const projectTypeOptions = ref<{ label: string; value: string }[]>([]);
const projectLabelOptions = ref<{ label: string; value: string }[]>([]);
const customerTypeOptions = ref<{ label: string; name: string; value: string }[]>([]);

// 紧急程度选项
const emergencyOptions = [
  { label: '一般', value: '1' },
  { label: '紧急', value: '2' },
  { label: '紧急重要', value: '3' }
];

// 预定义颜色
const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#00ced1',
  '#1890ff',
  '#6cb834',
  '#595959'
];

// 表单验证规则
const rules: FormRules = {
  title: { required: true, message: '请输入项目标题', trigger: 'blur' },
  type: { required: true, message: '请选择项目类型', trigger: 'change', type: 'array' },
  emergency: { required: true, message: '请选择紧急程度', trigger: 'change' }
};

// 提交状态
const submitting = ref(false);
const loading = ref(false);

// 当前用户信息
const currentUser = computed(() => authStore.userInfo);

// 计算时长
function calculateDuration() {
  if (formData.value.date && formData.value.date.length === 2) {
    const [start, end] = formData.value.date;
    const diff = end - start;
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (3600 * 1000));
    const minutes = Math.floor((diff % (3600 * 1000)) / (60000));
    formData.value.interval = `${days}天 ${hours}小时 ${minutes}分钟`;
  }
}

// 日期变化
function handleDateChange(value: [number, number] | null) {
  formData.value.date = value;
  calculateDuration();
}

// 加载字典数据
async function loadDictData() {
  try {
    const [typeRes, labelRes, customerRes] = await Promise.all([
      fetchProjectTypeDict(),
      fetchProjectLabelDict(),
      fetchCustomerCategory()
    ]);

    if (typeRes.data) {
      projectTypeOptions.value = typeRes.data.map((item) => ({
        label: item.label,
        value: item.name
      }));
    }

    if (labelRes.data) {
      projectLabelOptions.value = labelRes.data.map((item) => ({
        label: item.label,
        value: item.name
      }));
    }

    if (customerRes.data) {
      customerTypeOptions.value = customerRes.data;
    }
  } catch (error) {
    console.error('加载字典数据失败:', error);
  }
}

// 加载流水号
async function loadSerialNo() {
  try {
    const res = await fetchSerialNo();
    if (res.data) {
      formData.value.serialNo = res.data;
    }
  } catch (error) {
    console.error('加载流水号失败:', error);
  }
}

// 重置表单
function resetForm() {
  formData.value = {
    id: '',
    serialNo: '',
    title: '',
    color: '#595959',
    type: [],
    emergency: undefined,
    priority: 0,
    label: [],
    date: null,
    beginDate: '',
    endDate: '',
    interval: '',
    content: '',
    remarks: '',
    nodeName: '',
    nodeId: '',
    client: '',
    clientType: undefined,
    openComment: true,
    cover: ''
  };

  directorList.value = [];
  monitorList.value = [];
  copyList.value = [];
  memberList.value = [];
  fileList.value = [];
  coverUrl.value = '';

  targetList.value = [
    {
      target: '',
      stageName: '',
      oaProjectTargetResultList: [{ value: '' }]
    }
  ];
}

// 填充表单数据
function fillFormData(project: Project) {
  formData.value = {
    id: project.id,
    serialNo: project.serialNo || '',
    title: project.title || project.name,
    color: project.color || '#595959',
    type: project.type ? [project.type] : [],
    emergency: project.emergency,
    priority: project.priority || 0,
    label: project.label ? project.label.split('|') : [],
    date: project.beginDate && project.endDate
      ? [new Date(project.beginDate).getTime(), new Date(project.endDate).getTime()]
      : null,
    beginDate: project.beginDate,
    endDate: project.endDate,
    interval: project.totalTime || '',
    content: project.comment || '',
    remarks: project.remarks || '',
    nodeName: project.nodeName || '',
    nodeId: project.parentStageId || '',
    client: project.client || '',
    clientType: project.clientType,
    openComment: project.commentFlag === '1',
    cover: project.cover || ''
  };

  // 填充成员
  project.oaProjectMemberList?.forEach((member: ProjectMember) => {
    const user = {
      id: member.userId,
      name: member.userName,
      photo: member.userImage
    };

    switch (member.type) {
      case '2':
        directorList.value.push(user);
        break;
      case '5':
        monitorList.value.push(user);
        break;
      case '10':
        copyList.value.push(user);
        break;
      case '3':
        memberList.value.push(user);
        break;
    }
  });

  // 填充目标
  if (project.oaProjectTargetList && project.oaProjectTargetList.length > 0) {
    targetList.value = project.oaProjectTargetList;
  }

  coverUrl.value = project.cover || '';
}

// 选择负责人
function selectDirector() {
  // TODO: 打开用户选择器
  message.info('负责人选择功能开发中');
}

// 选择监控人
function selectMonitor() {
  message.info('监控人选择功能开发中');
}

// 选择抄送人
function selectCopy() {
  message.info('抄送人选择功能开发中');
}

// 选择项目成员
function selectMember() {
  message.info('项目成员选择功能开发中');
}

// 添加目标
function addTarget() {
  targetList.value.push({
    target: '',
    stageName: '',
    oaProjectTargetResultList: [{ value: '' }]
  });
}

// 删除目标
function removeTarget(index: number) {
  targetList.value.splice(index, 1);
  if (targetList.value.length === 0) {
    addTarget();
  }
}

// 添加目标结果
function addTargetResult(targetIndex: number) {
  targetList.value[targetIndex].oaProjectTargetResultList.push({ value: '' });
}

// 删除目标结果
function removeTargetResult(targetIndex: number, resultIndex: number) {
  targetList.value[targetIndex].oaProjectTargetResultList.splice(resultIndex, 1);
  if (targetList.value[targetIndex].oaProjectTargetResultList.length === 0) {
    targetList.value[targetIndex].oaProjectTargetResultList.push({ value: '' });
  }
}

// 上传封面
async function handleCoverUpload({ file }: { file: UploadFileInfo }) {
  if (file.file) {
    const formData = new FormData();
    formData.append('file', file.file);
    formData.append('direName', 'project');

    try {
      const res = await uploadFile(formData as any);
      if (res.data) {
        coverUrl.value = res.data.url;
        formData.value.cover = res.data.relativeUrl;
      }
    } catch (error) {
      message.error('封面上传失败');
    }
  }
  return false;
}

// 预览封面
function previewCover() {
  if (coverUrl.value) {
    window.open(coverUrl.value, '_blank');
  }
}

// 验证表单
function validateForm(): boolean {
  if (!formData.value.emergency) {
    message.error('项目紧急程度不能为空');
    return false;
  }
  if (formData.value.type.length === 0) {
    message.error('项目类型不能为空');
    return false;
  }
  if (!formData.value.title.trim()) {
    message.error('项目标题不能为空');
    return false;
  }
  if (memberList.value.length === 0) {
    message.error('项目成员不能为空');
    return false;
  }
  if (directorList.value.length === 0) {
    message.error('项目负责人不能为空');
    return false;
  }
  return true;
}

// 提交表单
async function handleSubmit() {
  if (!validateForm()) return;

  submitting.value = true;

  try {
    // 计算时间
    if (formData.value.date && formData.value.date.length === 2) {
      formData.value.beginDate = new Date(formData.value.date[0]).toISOString();
      formData.value.endDate = new Date(formData.value.date[1]).toISOString();
    }

    // 组装成员数据
    const members: { userId: string; type: string }[] = [];

    directorList.value.forEach((user) => {
      members.push({ userId: user.id, type: '2' });
    });

    monitorList.value.forEach((user) => {
      members.push({ userId: user.id, type: '5' });
    });

    copyList.value.forEach((user) => {
      members.push({ userId: user.id, type: '10' });
    });

    memberList.value.forEach((user) => {
      members.push({ userId: user.id, type: '3' });
    });

    // 添加创建人
    if (currentUser.value?.id) {
      members.push({ userId: currentUser.value.id, type: '11' });
    }

    // 组装提交数据
    const submitData = {
      id: formData.value.id || undefined,
      serialNo: formData.value.serialNo,
      name: formData.value.title,
      title: formData.value.title,
      type: Array.isArray(formData.value.type) ? formData.value.type[0] : formData.value.type,
      status: getProjectStatus(formData.value.beginDate, formData.value.endDate),
      color: formData.value.color,
      emergency: formData.value.emergency,
      priority: formData.value.priority,
      label: Array.isArray(formData.value.label) ? formData.value.label.join('|') : formData.value.label,
      comment: formData.value.content,
      cover: formData.value.cover,
      beginDate: formData.value.beginDate,
      endDate: formData.value.endDate,
      remarks: formData.value.remarks,
      client: formData.value.client,
      clientType: formData.value.clientType,
      totalTime: formData.value.interval,
      commentFlag: formData.value.openComment ? '1' : '0',
      parentStageId: formData.value.nodeId,
      oaProjectMemberList: members,
      oaProjectTargetList: targetList.value.filter((t) => t.target || t.stageName),
      dataFileList: fileList.value.map((f) => ({
        fileName: f.name,
        filePath: (f as any).response?.data?.relativeUrl || ''
      })),
      reportFlag: '1',
      stageFlag: '0',
      childProjectFlag: '1',
      childTaskFlag: '1',
      contentUrl: '/projectManagementDetails?projectId=',
      appContentUrl: '/app/index.html#/projectdetails?projectId='
    };

    await saveProject(submitData as any);
    message.success(props.title + '成功');
    emit('saved');
    visible.value = false;
  } catch (error) {
    console.error('保存失败:', error);
    message.error(props.title + '失败');
  } finally {
    submitting.value = false;
  }
}

// 获取项目状态
function getProjectStatus(beginDate: string, endDate: string): string {
  if (!beginDate || !endDate) return '0';

  const begin = new Date(beginDate).getTime();
  const end = new Date(endDate).getTime();
  const now = Date.now();

  if (begin > now) return '0'; // 未开始
  if (end < now) return '2'; // 已超时
  return '1'; // 进行中
}

// 监听弹窗打开
watch(
  () => props.show,
  (val) => {
    if (val) {
      resetForm();
      loadDictData();
      loadSerialNo();

      // 如果是编辑模式，填充数据
      if (props.project) {
        fillFormData(props.project);
      } else if (currentUser.value) {
        // 新建模式，添加当前用户为负责人
        directorList.value.push({
          id: currentUser.value.id || '',
          name: currentUser.value.name || '',
          photo: currentUser.value.photo || ''
        });
      }
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="dialog"
    :title="title"
    :mask-closable="false"
    style="width: 1200px; max-height: 90vh"
    positive-text="确定"
    negative-text="取消"
    :loading="submitting"
    @positive-click="handleSubmit"
    @negative-click="visible = false"
  >
    <NSpin :show="loading">
      <NScrollbar style="max-height: 70vh">
        <div class="project-form">
          <!-- 左侧主内容 -->
          <div class="form-left">
            <!-- 基本信息 -->
            <NCard title="基本信息" :bordered="false" style="margin-bottom: 16px">
              <NForm :model="formData" :rules="rules" label-placement="left" label-width="100">
                <NFormItem label="流水号">
                  <NInput :value="formData.serialNo" disabled placeholder="自动生成" />
                </NFormItem>

                <NFormItem label="项目标题" path="title">
                  <NInput
                    v-model:value="formData.title"
                    :style="{ color: formData.color }"
                    placeholder="请输入项目标题"
                    :maxlength="200"
                  >
                    <template #suffix>
                      <NColorPicker
                        v-model:value="formData.color"
                        :swatches="predefineColors"
                        :show-alpha="false"
                        size="small"
                        style="width: 24px"
                      />
                    </template>
                  </NInput>
                </NFormItem>

                <NFormItem label="项目类型" path="type">
                  <NSelect
                    v-model:value="formData.type"
                    :options="projectTypeOptions"
                    placeholder="请选择项目类型"
                    multiple
                  />
                </NFormItem>

                <NFormItem label="项目内容">
                  <NInput
                    v-model:value="formData.content"
                    type="textarea"
                    :rows="8"
                    placeholder="请输入项目内容"
                  />
                </NFormItem>

                <NFormItem label="附件">
                  <NUpload
                    action="/api/admin/FileUploadServer/uploadFile"
                    :data="{ direName: 'project' }"
                    :file-list="fileList"
                    @update:file-list="(list) => (fileList = list)"
                  >
                    <NButton>
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                      上传附件
                    </NButton>
                  </NUpload>
                </NFormItem>

                <NFormItem label="备注说明">
                  <NInput
                    v-model:value="formData.remarks"
                    type="textarea"
                    :rows="3"
                    placeholder="请输入备注说明"
                  />
                </NFormItem>
              </NForm>
            </NCard>

            <!-- 项目时间 -->
            <NCard title="项目时间" :bordered="false" style="margin-bottom: 16px">
              <NForm :model="formData" label-placement="left" label-width="100">
                <NFormItem label="项目时间">
                  <NDatePicker
                    v-model:value="formData.date"
                    type="datetimerange"
                    format="yyyy-MM-dd HH:mm:ss"
                    style="width: 100%"
                    @update:value="handleDateChange"
                  />
                </NFormItem>

                <NFormItem label="总时长">
                  <NInput :value="formData.interval" disabled placeholder="自动计算" />
                </NFormItem>

                <NFormItem label="负责人">
                  <div class="member-list">
                    <div v-for="user in directorList" :key="user.id" class="member-item">
                      <NAvatar :src="user.photo" :size="28" round />
                      <span>{{ user.name }}</span>
                    </div>
                    <NButton size="small" quaternary @click="selectDirector">
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </NFormItem>

                <NFormItem label="监控人">
                  <div class="member-list">
                    <div v-for="user in monitorList" :key="user.id" class="member-item">
                      <NAvatar :src="user.photo" :size="28" round />
                      <span>{{ user.name }}</span>
                    </div>
                    <NButton size="small" quaternary @click="selectMonitor">
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </NFormItem>

                <NFormItem label="抄送人">
                  <div class="member-list">
                    <div v-for="user in copyList" :key="user.id" class="member-item">
                      <NAvatar :src="user.photo" :size="28" round />
                      <span>{{ user.name }}</span>
                    </div>
                    <NButton size="small" quaternary @click="selectCopy">
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </NFormItem>

                <NFormItem label="参与人">
                  <div class="member-list">
                    <div v-for="user in memberList" :key="user.id" class="member-item">
                      <NAvatar :src="user.photo" :size="28" round />
                      <span>{{ user.name }}</span>
                    </div>
                    <NButton size="small" quaternary @click="selectMember">
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </NFormItem>
              </NForm>
            </NCard>

            <!-- 项目目标 -->
            <NCard title="项目目标" :bordered="false">
              <div v-for="(target, index) in targetList" :key="index" class="target-item">
                <div class="target-header">
                  <span class="target-num">{{ index + 1 }}</span>
                  <NInput
                    v-model:value="target.target"
                    placeholder="请输入目标"
                    style="flex: 1; margin-right: 8px"
                  />
                  <NButton
                    v-if="index === targetList.length - 1"
                    type="primary"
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
                    type="error"
                    size="small"
                    quaternary
                    @click="removeTarget(index)"
                  >
                    <template #icon>
                      <NIcon :component="CloseOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </div>

                <div class="target-results">
                  <div
                    v-for="(result, resultIndex) in target.oaProjectTargetResultList"
                    :key="resultIndex"
                    class="result-item"
                  >
                    <NAvatar :size="22" round style="background: #1890ff; color: #fff">
                      {{ resultIndex + 1 }}
                    </NAvatar>
                    <NInput
                      v-model:value="result.value"
                      placeholder="请输入工作项"
                      style="flex: 1; margin: 0 8px"
                    />
                    <NButton
                      v-if="resultIndex === target.oaProjectTargetResultList.length - 1"
                      type="primary"
                      size="small"
                      quaternary
                      circle
                      @click="addTargetResult(index)"
                    >
                      <template #icon>
                        <NIcon :component="AddOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                    <NButton
                      v-else
                      type="error"
                      size="small"
                      quaternary
                      circle
                      @click="removeTargetResult(index, resultIndex)"
                    >
                      <template #icon>
                        <NIcon :component="CloseOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </div>
                </div>
              </div>
            </NCard>
          </div>

          <!-- 右侧配置 -->
          <div class="form-right">
            <NCard title="项目配置" :bordered="false">
              <NForm :model="formData" label-placement="left" label-width="90">
                <NFormItem label="紧急程度" path="emergency">
                  <NSelect
                    v-model:value="formData.emergency"
                    :options="emergencyOptions"
                    placeholder="请选择紧急程度"
                  />
                </NFormItem>

                <NFormItem label="优先级">
                  <NRadioGroup v-model:value="formData.priority">
                    <NSpace>
                      <NRadio :value="1">低</NRadio>
                      <NRadio :value="2">中</NRadio>
                      <NRadio :value="3">高</NRadio>
                      <NRadio :value="4">紧急</NRadio>
                      <NRadio :value="5">最重要</NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>

                <NFormItem label="对应客户">
                  <NInput v-model:value="formData.client" placeholder="填写客户名" />
                </NFormItem>

                <NFormItem label="客户类型">
                  <NSelect
                    v-model:value="formData.clientType"
                    :options="customerTypeOptions.map((c) => ({ label: c.name, value: c.value }))"
                    placeholder="选择客户类型"
                    clearable
                  />
                </NFormItem>

                <NFormItem label="标签">
                  <NSelect
                    v-model:value="formData.label"
                    :options="projectLabelOptions"
                    placeholder="选择标签"
                    multiple
                    tag
                  />
                </NFormItem>

                <NFormItem label="封面图">
                  <NUpload
                    action="/api/admin/FileUploadServer/uploadFile"
                    :data="{ direName: 'project' }"
                    :show-file-list="false"
                    :custom-request="handleCoverUpload"
                    @before-upload="(options) => {
                      const file = options.file;
                      const isImage = file.file?.type === 'image/jpeg' || file.file?.type === 'image/png';
                      if (!isImage) {
                        message.error('只能上传图片文件');
                        return false;
                      }
                      return true;
                    }"
                  >
                    <NButton v-if="!coverUrl">上传封面</NButton>
                    <img v-else :src="coverUrl" alt="封面" width="60" height="60" style="border-radius: 4px" />
                  </NUpload>
                  <NButton v-if="coverUrl" size="small" quaternary style="margin-left: 8px" @click="previewCover">
                    预览
                  </NButton>
                </NFormItem>

                <NFormItem label="开启评论">
                  <NSwitch v-model:value="formData.openComment" />
                </NFormItem>
              </NForm>
            </NCard>
          </div>
        </div>
      </NScrollbar>
    </NSpin>
  </NModal>
</template>

<style scoped>
.project-form {
  display: flex;
  gap: 16px;
  padding: 16px;
}

.form-left {
  flex: 1;
  min-width: 0;
}

.form-right {
  width: 360px;
  flex-shrink: 0;
}

.member-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.member-item span {
  font-size: 13px;
}

.target-item {
  margin-bottom: 16px;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.target-header {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.target-num {
  font-size: 20px;
  font-weight: 600;
  color: #1890ff;
  margin-right: 8px;
  width: 24px;
}

.target-results {
  padding-left: 32px;
}

.result-item {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

:deep(.n-form-item) {
  margin-bottom: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-card__header) {
  font-weight: 600;
}
</style>
