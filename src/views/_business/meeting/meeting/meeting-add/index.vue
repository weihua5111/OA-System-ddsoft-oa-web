<script setup lang="ts">
/**
 * 会议新增/编辑弹窗
 */
import { ref, computed, watch } from 'vue';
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
  NSpin,
  NGrid,
  NGi,
  NIcon,
  NAvatar,
  NTag,
  NDataTable,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormItemRule, FormRules } from 'naive-ui';
;
import moment from 'dayjs';
import type { MeetingDetail, MeetingRoom, MeetingSaveRequest, MeetingAgenda } from '../types';
import { saveMeeting, uploadMeetingFile, deleteUploadedFile } from '../api';
import BasicInfoForm from './components/BasicInfoForm.vue';
// 修复：显式使用 .vue 默认导入，避免 Vite 在当前配置下无法解析同名组件模块
import AgendaForm from './components/AgendaForm.vue';
// 修复：显式使用 .vue 默认导入，避免 Vite 在当前配置下无法解析同名组件模块
import ParticipantSelect from './components/ParticipantSelect.vue';

const props = defineProps<{
  visible: boolean;
  meetingData?: MeetingDetail | null;
  roomList: MeetingRoom[];
  typeList: Array<{ label: string; value: string }>;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

/** 弹窗标题 */
const title = computed(() => props.meetingData ? '编辑会议' : '新建会议');

/** 提交状态 */
const loading = ref(false);

/** 表单数据 */
const formData = ref<Partial<MeetingSaveRequest>>({
  title: '',
  type: '',
  beginDate: '',
  endDate: '',
  deadline: '',
  roomId: '',
  hostUser: '',
  logUser: '',
  content: '',
  noticeText: '',
  noticeType: '2,3',
  noticeBeforeMinutes: 30,
  noticeTimes: 3,
  noticeTimeInterval: 10,
  oaMeetingPersonList: [],
  oaMeetingDeptList: [],
  oaMeetingAgendaList: []
});

/** 会议室选项 */
const roomOptions = computed(() =>
  props.roomList.map(r => ({ label: r.name, value: r.id }))
);

/** 会议类型选项 */
const typeOptions = computed(() =>
  props.typeList.map(t => ({ label: t.label, value: t.value }))
);

/** 表单规则 */
const rules: FormRules = {
  title: [{ required: true, message: '请输入会议名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择会议类型', trigger: 'change' }],
  beginDate: [{ required: true, message: '请选择开始时间', trigger: 'change', type: 'number' }],
  endDate: [{ required: true, message: '请选择结束时间', trigger: 'change', type: 'number' }],
  deadline: [{ required: true, message: '请选择报名截止时间', trigger: 'change', type: 'number' }],
  roomId: [{ required: true, message: '请选择会议室', trigger: 'change' }]
};

/** 主持人列表 */
const hostUserList = ref<Array<{ id: number; name: string; photo?: string }>>([]);

/** 记录人列表 */
const logUserList = ref<Array<{ id: number; name: string; photo?: string }>>([]);

/** 参与人列表 */
const participantList = ref<Array<{ id: number; name: string; photo?: string }>>([]);

/** 参与部门列表 */
const deptList = ref<Array<{ id: number; name: string }>>([]);

/** 议程列表 */
const agendaList = ref<MeetingAgenda[]>([]);

/** 附件列表 */
const fileList = ref<any[]>([]);

/** 删除的附件URL */
const delFileUrlList = ref<string[]>([]);

/** 禁用开始日期之前的日期 */
function disabledBeginDate(date: Date) {
  return false;
}

/** 禁用结束日期之后的日期 */
function disabledEndDate(date: Date) {
  const beginDate = formData.value.beginDate;
  if (!beginDate) return false;
  return date.getTime() < new Date(beginDate).getTime();
}

/** 禁用截止日期 */
function disabledDeadline(date: Date) {
  const beginDate = formData.value.beginDate;
  if (!beginDate) return false;
  return date.getTime() > new Date(beginDate).getTime();
}

/** 处理关闭 */
function handleClose() {
  emit('update:visible', false);
}

/** 处理提交 */
async function handleSubmit() {
  if (!formData.value.title) {
    message.error('请输入会议名称');
    return;
  }
  if (!formData.value.type) {
    message.error('请选择会议类型');
    return;
  }
  if (!formData.value.beginDate || !formData.value.endDate) {
    message.error('请选择会议时间');
    return;
  }
  if (!formData.value.deadline) {
    message.error('请选择报名截止时间');
    return;
  }
  if (!formData.value.roomId) {
    message.error('请选择会议室');
    return;
  }
  if (hostUserList.value.length === 0) {
    message.error('请选择主持人');
    return;
  }
  if (logUserList.value.length === 0) {
    message.error('请选择记录人');
    return;
  }
  if (agendaList.value.length === 0) {
    message.error('请添加会议议程');
    return;
  }

  loading.value = true;

  try {
    const params: MeetingSaveRequest = {
      title: formData.value.title!,
      type: formData.value.type!,
      beginDate: moment(formData.value.beginDate).format('YYYY-MM-DD HH:mm:ss'),
      endDate: moment(formData.value.endDate).format('YYYY-MM-DD HH:mm:ss'),
      deadline: moment(formData.value.deadline).format('YYYY-MM-DD HH:mm:ss'),
      roomId: formData.value.roomId!,
      hostUser: hostUserList.value.map(u => u.id).join(','),
      logUser: logUserList.value.map(u => u.id).join(','),
      content: formData.value.content || '',
      noticeText: formData.value.noticeText || '',
      noticeType: formData.value.noticeType || '2,3',
      noticeBeforeMinutes: formData.value.noticeBeforeMinutes,
      noticeTimes: formData.value.noticeTimes,
      noticeTimeInterval: formData.value.noticeTimeInterval,
      oaMeetingPersonList: participantList.value.map(p => ({ userId: p.id, type: '1' })),
      oaMeetingDeptList: deptList.value.map(d => ({ deptId: d.id, type: '1' })),
      oaMeetingAgendaList: agendaList.value.map((a, index) => ({
        id: a.id,
        sort: index + 1,
        title: a.title!,
        content: a.content!,
        reportDept: String(a.reportDeptId || a.reportDept?.id || ''),
        reportUser: String(a.reportUserId || a.reportUser?.id || '')
      })),
      dataFileList: fileList.value.map(f => ({ fileName: f.name, filePath: f.relativeUrl || f.url })),
      sysDataList: []
    };

    if (props.meetingData?.id) {
      params.id = props.meetingData.id;
    }

    await saveMeeting(params);
    message.success('保存成功');
    emit('success');
    handleClose();
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

/** 监听编辑数据 */
watch(() => props.meetingData, (data) => {
  if (data) {
    formData.value = {
      title: data.title,
      type: data.type,
      beginDate: data.beginDate ? new Date(data.beginDate).getTime() : undefined,
      endDate: data.endDate ? new Date(data.endDate).getTime() : undefined,
      deadline: data.deadline ? new Date(data.deadline).getTime() : undefined,
      roomId: data.roomId,
      content: data.content,
      noticeText: data.noticeText,
      noticeType: data.noticeType,
      noticeBeforeMinutes: data.noticeBeforeMinutes,
      noticeTimes: data.noticeTimes,
      noticeTimeInterval: data.noticeTimeInterval
    };
    hostUserList.value = data.hostUser ? [{ id: data.hostUser.id as number, name: data.hostUser.name!, photo: data.hostUser.photo }] : [];
    logUserList.value = data.logUser ? [{ id: data.logUser.id as number, name: data.logUser.name!, photo: data.logUser.photo }] : [];
    agendaList.value = data.oaMeetingAgendaList || [];
    fileList.value = data.dataFileList?.map(f => ({
      id: f.id,
      name: f.fileName,
      url: f.url,
      relativeUrl: f.filePath
    })) || [];
  } else {
    resetForm();
  }
}, { immediate: true });

/** 重置表单 */
function resetForm() {
  formData.value = {
    title: '',
    type: '',
    beginDate: '',
    endDate: '',
    deadline: '',
    roomId: '',
    hostUser: '',
    logUser: '',
    content: '',
    noticeText: '',
    noticeType: '2,3',
    noticeBeforeMinutes: 30,
    noticeTimes: 3,
    noticeTimeInterval: 10,
    oaMeetingPersonList: [],
    oaMeetingDeptList: [],
    oaMeetingAgendaList: []
  };
  hostUserList.value = [];
  logUserList.value = [];
  participantList.value = [];
  deptList.value = [];
  agendaList.value = [];
  fileList.value = [];
}
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="title"
    style="width: 90%; max-width: 900px;"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="left"
        label-width="100"
      >
        <NGrid :cols="3" :x-gap="16">
          <NGi :span="3">
            <NFormItem label="会议名称" path="title">
              <NInput
                v-model:value="formData.title"
                placeholder="请输入会议名称"
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="开始时间" prop="beginDate">
              <NDatePicker
                v-model:value="formData.beginDate"
                type="datetime"
                placeholder="选择开始时间"
                style="width: 100%;"
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="结束时间" prop="endDate">
              <NDatePicker
                v-model:value="formData.endDate"
                type="datetime"
                placeholder="选择结束时间"
                style="width: 100%;"
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="报名截止" prop="deadline">
              <NDatePicker
                v-model:value="formData.deadline"
                type="datetime"
                placeholder="选择截止时间"
                style="width: 100%;"
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="会议类型" prop="type">
              <NSelect
                v-model:value="formData.type"
                :options="typeOptions"
                placeholder="选择会议类型"
              />
            </NFormItem>
          </NGi>

          <NGi :span="2">
            <NFormItem label="会议室" prop="roomId">
              <NSelect
                v-model:value="formData.roomId"
                :options="roomOptions"
                placeholder="选择会议室"
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="主持人">
              <ParticipantSelect
                v-model="hostUserList"
                :multiple="false"
                placeholder="选择主持人"
              />
            </NFormItem>
          </NGi>

          <NGi>
            <NFormItem label="记录人">
              <ParticipantSelect
                v-model="logUserList"
                :multiple="false"
                placeholder="选择记录人"
              />
            </NFormItem>
          </NGi>

          <NGi :span="3">
            <NFormItem label="参与人">
              <ParticipantSelect
                v-model="participantList"
                :multiple="true"
                placeholder="选择参与人"
              />
            </NFormItem>
          </NGi>

          <NGi :span="3">
            <NFormItem label="会议内容">
              <NInput
                v-model:value="formData.content"
                type="textarea"
                placeholder="请输入会议内容"
                :autosize="{ minRows: 3, maxRows: 6 }"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 议程管理 -->
        <AgendaForm v-model="agendaList" />
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSubmit">保存</NButton>
        </NSpace>
      </template>
    </NSpin>
  </NModal>
</template>
