<script setup lang="ts">
/**
 * 项目编辑弹窗组件
 *
 * 功能说明：
 * 1. 新建/编辑项目
 * 2. 项目信息填写
 * 3. 成员选择
 * 4. 目标设置
 *
 * 布局说明：
 * - 采用卡片式弹窗（preset="card"），比 dialog 预设更挺括、留白更克制；
 * - 主题色通过 useThemeVars 注入为 CSS 变量（--pm-*），明暗主题均自适应；
 * - 左栏按「基本信息 / 项目目标 / 团队成员」分区，右栏「高级配置」独立卡片并吸顶，
 *   长表单滚动时右栏配置不丢失。
 *
 * 绑定写法说明：
 * naive-ui 组件的标准双向绑定是 v-model:value，但本项目 ESLint 开启了 vue/no-v-model-argument
 * （不忽略 value 参数），故统一用 :value + @update:value 的等价写法，保证提交门禁通过。
 */
import { computed, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NColorPicker,
  NDatePicker,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NRate,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NUpload,
  useMessage,
  useThemeVars
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  AddOutline,
  BookOutline,
  CloseOutline,
  DocumentOutline,
  FlagOutline,
  ImageOutline,
  PeopleOutline,
  SettingsOutline
} from '@vicons/ionicons5';
// 20261015 迁移：旧版全局 UserSelectorModal（含 @/components/selector 的导出与 UserItem 类型）已删除，
// 统一改用 design 版 UserSelector：命令式 ref.show(已选用户) 打开、@confirm 回调取结果。
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { DictItem, ProjectFormData, ProjectTarget } from '../types';
import {
  fetchCustomerCategoryList,
  fetchDictData,
  fetchTaskSerial,
  saveProjectManagement,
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

/** 主题变量：注入为 CSS 自定义属性，使弹窗样式随明/暗主题自适应 */
const themeVars = useThemeVars();
const cssVars = computed(() => ({
  '--pm-primary': themeVars.primaryColor,
  '--pm-card': themeVars.cardColor,
  '--pm-border': themeVars.borderColor,
  '--pm-divider': themeVars.dividerColor,
  '--pm-hover': themeVars.hoverColor,
  '--pm-text1': themeVars.textColor1,
  '--pm-text2': themeVars.textColor2,
  '--pm-text3': themeVars.textColor3,
  '--pm-radius': themeVars.borderRadius
}));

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
  '#0088fe',
  '#67c23a',
  '#e6a23c',
  '#f56c6c',
  '#909399',
  '#19a058',
  '#d03050',
  '#0a48b8',
  '#7c4dff',
  '#00bcd4'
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

/** 组装成员列表（负责人/成员/监控人/抄送人，按后端类型码区分） */
function buildMemberList() {
  return [
    ...(formData.value.directors?.map(d => ({ userId: d.id, type: '2' })) || []),
    ...(formData.value.members?.map(m => ({ userId: m.id, type: '3' })) || []),
    ...(formData.value.monitors?.map(m => ({ userId: m.id, type: '5' })) || []),
    ...(formData.value.copyUsers?.map(c => ({ userId: c.id, type: '10' })) || [])
  ];
}

/** 组装提交数据，逻辑与视图解耦，便于单测与复用 */
function buildSubmitData() {
  const [beginDate, endDate] = formData.value.date || [null, null];
  const labelStr = formData.value.label?.join('|') || '';

  return {
    id: formData.value.id,
    serialNo: formData.value.serialNo,
    name: formData.value.title,
    title: formData.value.title,
    comment: formData.value.content || '',
    color: formData.value.color,
    // 后端按单值存类型，多选用第一个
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
    oaProjectMemberList: buildMemberList(),
    oaProjectTargetList: targetList.value,
    dataFileList: fileList.value.map(f => ({
      fileName: f.name,
      filePath: (f.response as { relativeUrl?: string })?.relativeUrl || ''
    })),
    isNewRecord: !props.projectData
  };
}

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
    await saveProjectManagement(buildSubmitData());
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

  uploadProjectFile(file as File)
    .then(res => {
      if (res?.code === '0') {
        coverPreview.value = res.data?.relativeUrl || '';
        message.success('封面上传成功');
      }
    })
    .catch(() => {
      message.error('封面上传失败');
    });
}

/**
 * 附件列表变化回调（naive-ui 的 update:file-list 事件直接回传最新文件数组）。
 * 这里只对「新增且尚未上传」的文件发起上传，其余（已上传/已移除）仅做回显同步。
 */
function handleFileUpload(list: UploadFileInfo[]) {
  list.forEach(f => {
    if (f.status === 'done' || !f.file) return;
    uploadProjectFile(f.file as File)
      .then(res => {
        if (res?.code === '0') {
          f.url = res.data?.url || '';
          f.status = 'done';
          f.response = { relativeUrl: res.data?.relativeUrl || '' };
        }
      })
      .catch(() => {
        message.error('文件上传失败');
      });
  });
  fileList.value = list;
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

/**
 * 人员选择器状态：四类成员（负责人/监控人/抄送人/项目成员）共用同一个弹窗，
 * 通过 userSelectorTarget 记录当前正在编辑的是哪个字段，确认后写回对应数组。
 * 20261015 迁移：design 版 UserSelector 为命令式 API（ref.show(users) 打开并回填勾选态），
 * 不再需要 visible 开关，也不再需要中间态 userSelectorValue。
 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorTarget = ref<'directors' | 'monitors' | 'copyUsers' | 'members' | null>(null);

/**
 * 打开人员选择器并回填当前字段已选用户，便于在弹窗里回显勾选态。
 * 表单内存储的是 UserSelectorResult（id/name/photo），design 版 show() 接收 UserItem[]，
 * 这里把字段值映射成选择器形状（name 同时作为展示名）。
 */
function openUserSelector(target: 'directors' | 'monitors' | 'copyUsers' | 'members') {
  userSelectorTarget.value = target;
  const prefill = (formData.value[target] || []).map(u => ({ id: u.id, name: u.name, photo: u.photo }));
  userSelectorRef.value?.show(prefill);
}

/**
 * 选择器确认回调：把选中的 UserItem 映射回表单的 UserSelectorResult。
 * design 版 id 经 resolveUserId 归一化为字符串，这里用 Number 还原为后端所需的数值 id；
 * name 即选择器展示名，photo 透传。
 */
function handleUserConfirm(users: Array<{ id: string | number; name: string; photo?: string }>) {
  const target = userSelectorTarget.value;
  if (!target) return;
  formData.value[target] = users.map(u => ({
    id: Number(u.id),
    name: u.name,
    photo: u.photo
  }));
  userSelectorTarget.value = null;
}

/** 监听 visible 变化 */
watch(
  () => props.visible,
  val => {
    if (val) {
      initForm();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="title"
    :bordered="false"
    style="width: 940px; max-width: 92vw; max-height: 88vh"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <!-- 自定义头部：项目色圆点 + 标题 + 流水号 -->
    <template #header>
      <div class="modal-header">
        <span class="header-dot" :style="{ background: formData.color }"></span>
        <span class="header-title">{{ title }}</span>
        <span class="header-serial">流水号 · {{ formData.serialNo || '—' }}</span>
      </div>
    </template>

    <div class="project-modal-body" :style="cssVars">
      <NSpin :show="submitting">
        <NForm :model="formData" label-placement="left" label-width="96" require-mark-placement="right-hanging">
          <!-- 左栏：主体信息 -->
          <div class="form-col form-col-main">
            <section class="pm-section">
              <div class="section-title">
                <NIcon :component="BookOutline" />
                <span>基本信息</span>
              </div>

              <NFormItem label="项目标题" required>
                <div class="title-input-wrapper">
                  <NInput
                    :value="formData.title"
                    placeholder="请输入项目标题"
                    :style="{ color: formData.color }"
                    @update:value="formData.title = $event"
                  />
                  <NColorPicker
                    :value="formData.color"
                    :swatches="predefineColors"
                    show-alpha
                    size="small"
                    class="title-color"
                    @update:value="formData.color = $event"
                  />
                </div>
              </NFormItem>

              <NFormItem label="项目类型" required>
                <NSelect
                  :value="formData.type"
                  :options="projectTypeOptions.map(t => ({ label: t.label, value: t.name || t.value }))"
                  placeholder="请选择项目类型"
                  multiple
                  @update:value="formData.type = $event"
                />
              </NFormItem>

              <NFormItem label="项目时间" required>
                <NDatePicker
                  :value="formData.date"
                  type="daterange"
                  clearable
                  class="field-full"
                  @update:value="formData.date = $event"
                />
              </NFormItem>

              <NFormItem label="总时长">
                <NInput :value="totalTime" readonly placeholder="自动计算" class="readonly-field" />
              </NFormItem>

              <NFormItem label="项目内容">
                <NInput
                  :value="formData.content"
                  type="textarea"
                  :rows="4"
                  placeholder="请输入项目内容"
                  @update:value="formData.content = $event"
                />
              </NFormItem>

              <NFormItem label="备注">
                <NInput
                  :value="formData.remarks"
                  type="textarea"
                  :rows="2"
                  placeholder="请输入备注"
                  @update:value="formData.remarks = $event"
                />
              </NFormItem>
            </section>

            <section class="pm-section">
              <div class="section-title">
                <NIcon :component="FlagOutline" />
                <span>项目目标</span>
              </div>
              <NFormItem label="目标">
                <div class="target-list">
                  <div v-for="(target, index) in targetList" :key="index" class="target-item">
                    <div class="target-row">
                      <NInput
                        :value="target.target"
                        placeholder="请输入目标"
                        class="target-input"
                        @update:value="target.target = $event"
                      />
                      <NButton v-if="index === targetList.length - 1" size="small" tertiary circle @click="addTarget">
                        <template #icon>
                          <NIcon :component="AddOutline" aria-hidden="true" />
                        </template>
                      </NButton>
                      <NButton v-else size="small" tertiary circle type="error" @click="removeTarget(index)">
                        <template #icon>
                          <NIcon :component="CloseOutline" aria-hidden="true" />
                        </template>
                      </NButton>
                    </div>
                    <div class="sub-targets">
                      <div
                        v-for="(subTarget, subIndex) in target.oaProjectTargetResultList"
                        :key="subIndex"
                        class="sub-target-row"
                      >
                        <NInput
                          :value="subTarget.value"
                          placeholder="请输入工作项"
                          size="small"
                          @update:value="subTarget.value = $event"
                        />
                        <NButton
                          v-if="subIndex === target.oaProjectTargetResultList!.length - 1"
                          size="tiny"
                          tertiary
                          circle
                          @click="addSubTarget(index)"
                        >
                          <template #icon>
                            <NIcon :component="AddOutline" aria-hidden="true" />
                          </template>
                        </NButton>
                        <NButton
                          v-else
                          size="tiny"
                          tertiary
                          circle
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
            </section>

            <section class="pm-section">
              <div class="section-title">
                <NIcon :component="PeopleOutline" />
                <span>团队成员</span>
              </div>

              <NFormItem label="负责人" required>
                <div class="user-list">
                  <div v-for="user in formData.directors" :key="user.id" class="user-tag">
                    <NAvatar :size="22" round :src="user.photo || '/image/touxiang.svg'" />
                    <span>{{ user.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      class="remove-icon"
                      @click="formData.directors = formData.directors?.filter(u => u.id !== user.id)"
                    />
                  </div>
                  <NButton size="small" quaternary @click="openUserSelector('directors')">
                    <template #icon>
                      <NIcon :component="AddOutline" aria-hidden="true" />
                    </template>
                    添加
                  </NButton>
                </div>
              </NFormItem>

              <NFormItem label="监控人">
                <div class="user-list">
                  <div v-for="user in formData.monitors" :key="user.id" class="user-tag">
                    <NAvatar :size="22" round :src="user.photo || '/image/touxiang.svg'" />
                    <span>{{ user.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      class="remove-icon"
                      @click="formData.monitors = formData.monitors?.filter(u => u.id !== user.id)"
                    />
                  </div>
                  <NButton size="small" quaternary @click="openUserSelector('monitors')">
                    <template #icon>
                      <NIcon :component="AddOutline" aria-hidden="true" />
                    </template>
                    添加
                  </NButton>
                </div>
              </NFormItem>

              <NFormItem label="抄送人">
                <div class="user-list">
                  <div v-for="user in formData.copyUsers" :key="user.id" class="user-tag">
                    <NAvatar :size="22" round :src="user.photo || '/image/touxiang.svg'" />
                    <span>{{ user.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      class="remove-icon"
                      @click="formData.copyUsers = formData.copyUsers?.filter(u => u.id !== user.id)"
                    />
                  </div>
                  <NButton size="small" quaternary @click="openUserSelector('copyUsers')">
                    <template #icon>
                      <NIcon :component="AddOutline" aria-hidden="true" />
                    </template>
                    添加
                  </NButton>
                </div>
              </NFormItem>

              <NFormItem label="项目成员">
                <div class="user-list">
                  <div v-for="user in formData.members" :key="user.id" class="user-tag">
                    <NAvatar :size="22" round :src="user.photo || '/image/touxiang.svg'" />
                    <span>{{ user.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      class="remove-icon"
                      @click="formData.members = formData.members?.filter(u => u.id !== user.id)"
                    />
                  </div>
                  <NButton size="small" quaternary @click="openUserSelector('members')">
                    <template #icon>
                      <NIcon :component="AddOutline" aria-hidden="true" />
                    </template>
                    添加
                  </NButton>
                </div>
              </NFormItem>
            </section>
          </div>

          <!-- 右栏：高级配置卡片（吸顶） -->
          <aside class="form-col form-col-aside">
            <div class="section-title aside-title">
              <NIcon :component="SettingsOutline" />
              <span>高级配置</span>
            </div>

            <NFormItem label="紧急程度">
              <NSelect
                :value="formData.emergency"
                :options="emergencyOptions"
                placeholder="请选择紧急程度"
                @update:value="formData.emergency = $event"
              />
            </NFormItem>

            <NFormItem label="优先级">
              <NRate :value="formData.priority" @update:value="formData.priority = $event" />
            </NFormItem>

            <NFormItem label="客户名称">
              <NInput :value="formData.client" placeholder="请输入客户名称" @update:value="formData.client = $event" />
            </NFormItem>

            <NFormItem label="客户类型">
              <NSelect
                :value="formData.clientType"
                :options="customerTypeOptions.map(c => ({ label: c.name, value: c.value }))"
                placeholder="请选择客户类型"
                clearable
                @update:value="formData.clientType = $event"
              />
            </NFormItem>

            <NFormItem label="标签">
              <NSelect
                :value="formData.label"
                :options="labelOptions.map(l => ({ label: l.label, value: l.name || l.value }))"
                placeholder="请选择标签"
                multiple
                tag
                @update:value="formData.label = $event"
              />
            </NFormItem>

            <NFormItem label="封面图">
              <div class="cover-upload">
                <NUpload
                  :file-list="coverPreview ? [{ name: 'cover', url: coverPreview, status: 'done' }] : []"
                  :max="1"
                  accept="image/*"
                  @update:file-list="
                    list => {
                      if (list.length > 0) handleCoverUpload({ file: list[0] });
                      else coverPreview = '';
                    }
                  "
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

            <NFormItem label="附件">
              <NUpload multiple :file-list="fileList" @update:file-list="handleFileUpload">
                <NButton size="small">
                  <template #icon>
                    <NIcon :component="DocumentOutline" aria-hidden="true" />
                  </template>
                  上传附件
                </NButton>
              </NUpload>
            </NFormItem>

            <NFormItem label="开启评论">
              <NSwitch :value="formData.openComment" @update:value="formData.openComment = $event" />
            </NFormItem>
          </aside>
        </NForm>
      </NSpin>
    </div>

    <template #footer>
      <NSpace justify="end" :size="12">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          {{ projectData ? '保存' : '创建项目' }}
        </NButton>
      </NSpace>
    </template>

    <!--
 人员选择器：负责人/监控人/抄送人/项目成员四类共用，靠 userSelectorTarget 区分。
         20261015 迁移为 design 版：命令式 ref.show() 打开，@confirm 取结果，limit=100 放宽多选上限 
-->
    <UserSelector ref="userSelectorRef" :limit="100" @confirm="handleUserConfirm" />
  </NModal>
</template>

<style scoped>
.project-modal-body {
  max-height: 66vh;
  overflow-y: auto;
  padding: 4px 6px 8px;
}

.project-modal-body :deep(.n-form) {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(280px, 1fr);
  gap: 22px;
  align-items: start;
}

.form-col {
  min-width: 0;
}

/* 右栏高级配置：独立卡片，滚动时吸顶 */
.form-col-aside {
  background: var(--pm-card);
  border: 1px solid var(--pm-border);
  border-radius: var(--pm-radius);
  padding: 18px 18px 6px;
  position: sticky;
  top: 0;
}

.pm-section {
  margin-bottom: 22px;
}

.pm-section:last-child {
  margin-bottom: 0;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pm-text1);
  padding-bottom: 10px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--pm-divider);
}

.section-title :deep(.n-icon) {
  color: var(--pm-primary);
  font-size: 17px;
}

.aside-title {
  border-bottom: none;
  padding-bottom: 0;
  margin-bottom: 12px;
}

/* 头部 */
.modal-header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  box-shadow: 0 0 0 3px var(--pm-hover);
}

.header-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--pm-text1);
}

.header-serial {
  margin-left: auto;
  font-size: 12px;
  color: var(--pm-text3);
}

/* 标题输入 + 取色器 */
.title-input-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.title-input-wrapper :deep(.n-input) {
  flex: 1;
}

.title-color {
  flex: 0 0 auto;
}

/* 自动计算字段弱化 */
.readonly-field :deep(.n-input) {
  background: var(--pm-hover);
}

.form-col-main :deep(.n-form-item),
.form-col-aside :deep(.n-form-item) {
  margin-bottom: 16px;
}

/* 占满宽度的表单项（如日期范围选择器） */
.field-full {
  width: 100%;
}

/* 成员 chips */
.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
}

.user-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px 3px 4px;
  background: var(--pm-hover);
  border: 1px solid var(--pm-border);
  border-radius: 999px;
  font-size: 13px;
  color: var(--pm-text2);
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.user-tag:hover {
  border-color: var(--pm-primary);
  box-shadow: 0 0 0 2px var(--pm-hover);
}

.user-tag .remove-icon {
  cursor: pointer;
  opacity: 0.55;
  font-size: 14px;
  transition:
    opacity 0.2s,
    color 0.2s;
}

.user-tag .remove-icon:hover {
  opacity: 1;
  color: var(--pm-primary);
}

/* 项目目标 */
.target-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.target-item {
  padding: 12px;
  background: var(--pm-hover);
  border: 1px solid var(--pm-border);
  border-radius: var(--pm-radius);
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
  margin-top: 10px;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-left: 2px solid var(--pm-divider);
}

.sub-target-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sub-target-row :deep(.n-input) {
  flex: 1;
}

/* 封面临摹 */
.cover-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.cover-preview {
  width: 132px;
  height: 84px;
  object-fit: cover;
  border-radius: var(--pm-radius);
  border: 1px solid var(--pm-border);
}
</style>
