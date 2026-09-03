<script setup lang="ts">
/**
 * 会议纪要组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 会议基础信息展示（会议名称、时间、会议室、类型、发起人、主持人、记录者）
 * 2. 参与人列表展示
 * 3. 参与部门展示
 * 4. 会议纪要内容编辑（富文本）
 * 5. 相关附件上传
 * 6. 相关数据选择
 * 7. 议题详情管理（新增/编辑/删除议题事项）
 * 8. 特别备注
 * 9. 抄送人选择
 * 10. 通知文本设置
 * 11. 通知方式选择
 * 
 * @author chenweihua (对齐j前端 meetingMinutes.vue)
 */
import { ref, reactive, computed, watch, nextTick } from 'vue';
import {
  NModal, NCard, NForm, NFormItem, NInput, NButton, NSpace, NIcon,
  NAvatar, NTag, NUpload, NDatePicker, NCheckboxGroup, NCheckbox,
  NDataTable, NDataTableColumns, NEmpty, useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFile } from 'naive-ui';
;
import dayjs from 'dayjs';
import {
  fetchMeetingDetail, fetchMeetingPersonList, fetchMeetingDeptList,
  fetchMeetingAgendaList, fetchMeetingMinutes, fetchMeetingMinutesCreate,
  fetchMeetingTypeDict,
  type Meeting, type MeetingPerson, type MeetingDept,
  type MeetingAgenda, type MeetingMinutes, type FileInfo,
  type SysData, type TaskMember
} from '@/service/api/oa';

// 引入选择器组件
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import DataSelector from '@/components/DataSelector.vue';

// 消息实例
const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 是否显示弹窗 */
  show: boolean;
  /** 会议ID */
  meetingId?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  meetingId: null
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

// ==================== 状态定义 ====================

/** 弹窗显示状态 */
const modalShow = computed({
  get: () => props.show,
  set: (val) => emit('update:show', val)
});

/** 确认加载状态 */
const confirmLoading = ref(false);

/** 页面加载状态 */
const pageLoading = ref(false);

/** 会议ID */
const meetingId = ref<string | null>(null);

/** 会议数据 */
const meetingData = ref<any>({});

/** 会议类型列表 */
const typeList = ref<{ label: string; value: string }[]>([]);

/** 参与人列表 */
const personList = ref<MeetingPerson[]>([]);

/** 参与部门列表 */
const deptList = ref<MeetingDept[]>([]);

/** 会议纪要数据 */
const minutesData = reactive({
  meetingId: '',
  content: '',
  memo: '',
  noticeText: '',
  noticeType: '2,3',
  personList: [] as TaskMember[],
  sysDataList: [] as SysData[]
});

/** 附件列表 */
const fileList = ref<any[]>([]);

/** 已删除附件URL列表 */
const deletedFileUrls = ref<string[]>([]);

/** 议题列表 */
const agendaList = ref<any[]>([]);

/** 用户选择器相关 */
const userSelectorVisible = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorProps = ref<{ prop: string; limit: number; index?: number[] }>({ prop: '', limit: 0 });

/** 部门选择器相关 */
const deptSelectorVisible = ref(false);
const deptSelectorRef = ref<InstanceType<typeof DepartmentSelector> | null>(null);
const deptSelectorProps = ref<{ prop: string; limit: number; index?: number[] }>({ prop: '', limit: 0 });

/** 数据选择器相关 */
const dataSelectorVisible = ref(false);
const dataSelectorRef = ref<InstanceType<typeof DataSelector> | null>(null);
const dataSelectorProps = ref<{ prop: string; index?: number[] }>({ prop: '' });

/** 议题事项序号转换 */
const toZhDigit = (num: number): string => {
  const zhNums = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  if (num <= 10) return zhNums[num];
  if (num < 20) return '十' + zhNums[num - 10];
  if (num < 100) return zhNums[Math.floor(num / 10)] + '十' + (num % 10 > 0 ? zhNums[num % 10] : '');
  return String(num);
};

// ==================== 计算属性 ====================

/** 会议类型名称 */
const meetingTypeName = computed(() => {
  const type = meetingData.value.type;
  const item = typeList.value.find(t => t.value === type);
  return item?.label || '-';
});

/** 通知类型复选框值 */
const noticeTypeChecked = computed({
  get: () => {
    const type = minutesData.noticeType || '';
    return {
      '1': type.includes('1'),
      '2,3': type.includes('2') || type.includes('3'),
      '4': type.includes('4')
    };
  },
  set: (val) => {
    const types: string[] = [];
    if (val['1']) types.push('1');
    if (val['2,3']) types.push('2', '3');
    if (val['4']) types.push('4');
    const uniqueTypes = [...new Set(types)].sort((a, b) => parseInt(a) - parseInt(b));
    minutesData.noticeType = uniqueTypes.join(',');
  }
});

// ==================== 方法定义 ====================

/**
 * 显示弹窗（对应j前端 show）
 */
function handleShow(id: string) {
  if (!id) return;
  meetingId.value = id;
  
  // 重置数据
  Object.assign(minutesData, {
    meetingId: id,
    content: '',
    memo: '',
    noticeText: '',
    noticeType: '2,3',
    personList: [],
    sysDataList: []
  });
  fileList.value = [];
  deletedFileUrls.value = [];
  agendaList.value = [];
  
  modalShow.value = true;
  
  // 加载数据
  loadData();
}

/**
 * 加载所有数据（对应j前端各get方法）
 */
async function loadData() {
  pageLoading.value = true;
  try {
    await Promise.all([
      loadMeetingTypeDict(),
      loadMeetingDetail(),
      loadMeetingPersonList(),
      loadMeetingDeptList(),
      loadMeetingAgenda(),
      loadMeetingMinutes()
    ]);
  } finally {
    pageLoading.value = false;
  }
}

/**
 * 加载会议类型字典（对应j前端 getMeetingTypeList）
 */
async function loadMeetingTypeDict() {
  try {
    const res = await fetchMeetingTypeDict();
    const data = res?.rows || res || [];
    typeList.value = Array.isArray(data) ? data : [];
    // 更新会议类型名称
    typeList.value.forEach((mt: any) => {
      if (mt.value === meetingData.value.type) {
        meetingData.value.typeName = mt.label;
      }
    });
  } catch (error) {
    console.error('Load type dict error:', error);
  }
}

/**
 * 加载会议详情（对应j前端 getMeetingData）
 */
async function loadMeetingDetail() {
  if (!meetingId.value) return;
  try {
    const res = await fetchMeetingDetail(meetingId.value);
    meetingData.value = res;
  } catch (error) {
    console.error('Load meeting detail error:', error);
  }
}

/**
 * 加载参会人员（对应j前端 getMeetingPersonList）
 */
async function loadMeetingPersonList() {
  if (!meetingId.value) return;
  try {
    const res = await fetchMeetingPersonList(meetingId.value);
    const data = res?.rows || res || [];
    personList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load person list error:', error);
  }
}

/**
 * 加载参会部门（对应j前端 getMeetingDeptList）
 */
async function loadMeetingDeptList() {
  if (!meetingId.value) return;
  try {
    const res = await fetchMeetingDeptList(meetingId.value);
    const data = res?.rows || res || [];
    deptList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load dept list error:', error);
  }
}

/**
 * 加载会议议题（对应j前端 getMeetingAgenda）
 */
async function loadMeetingAgenda() {
  if (!meetingId.value) return;
  try {
    const res = await fetchMeetingAgendaList(meetingId.value);
    const data = res?.rows || res || [];
    if (Array.isArray(data)) {
      agendaList.value = data.map((d: any) => ({
        ...d,
        matterList: d.matterList?.map((m: any) => ({
          ...m,
          deadline: m.deadline ? new Date(m.deadline) : null,
          personList: m.personList?.map((p: any) => p.user) || []
        })) || []
      }));
    } else {
      agendaList.value = [];
    }
  } catch (error) {
    console.error('Load agenda error:', error);
  }
}

/**
 * 加载会议纪要（对应j前端 getMeetingMinutes）
 */
async function loadMeetingMinutes() {
  if (!meetingId.value) return;
  try {
    const res = await fetchMeetingMinutes(meetingId.value);
    const data = res?.rows || res;
    if (Array.isArray(data) && data.length > 0) {
      const minutes = res[0];
      minutesData.content = minutes.content || '';
      minutesData.memo = minutes.memo || '';
      minutesData.noticeText = minutes.noticeText || '';
      minutesData.noticeType = minutes.noticeType || '2,3';
      minutesData.sysDataList = minutes.sysDataList || [];
      minutesData.personList = minutes.personList?.map((p: any) => p.user) || [];
      
      // 附件
      if (minutes.dataFileList && minutes.dataFileList.length > 0) {
        fileList.value = minutes.dataFileList.map((f: any) => ({
          id: f.id,
          uid: f.id,
          name: f.fileName,
          status: 'done',
          url: f.filePath,
          relativeUrl: f.filePath
        }));
      }
    }
  } catch (error) {
    console.error('Load minutes error:', error);
  }
}

/**
 * 提交表单（对应j前端 handleSubmit）
 */
async function handleSubmit() {
  // 验证
  if (!minutesData.content.trim()) {
    message.error('请填写会议纪要内容！');
    return;
  }
  if (minutesData.personList.length === 0) {
    message.error('请选择抄送人员！');
    return;
  }
  if (!minutesData.noticeType) {
    message.error('请选择通知类型！');
    return;
  }
  
  // 默认通知文本
  if (!minutesData.noticeText) {
    minutesData.noticeText = `${meetingData.value.title || '会议'}的会议纪要已通过会议系统发送给您，请认真阅读贯彻执行！`;
  }
  
  confirmLoading.value = true;
  
  try {
    // 构建提交数据
    const data: any = {
      minutes: {
        meetingId: meetingId.value,
        content: minutesData.content,
        memo: minutesData.memo,
        noticeText: minutesData.noticeText,
        noticeType: minutesData.noticeType,
        contentUrl: '/meeting/meetingMinutesDetails?id=',
        appContentUrl: '/app/index.html#/meeting/meetingMinutesDetails?id=',
        dataFileList: fileList.value
          .filter((f: any) => f.status === 'done')
          .map((f: any) => ({
            fileName: f.name,
            filePath: f.relativeUrl || f.url
          })),
        personList: minutesData.personList.map((u: any) => ({
          userId: u.id,
          type: '2'
        }))
      },
      agendaList: agendaList.value.map((a: any) => {
        // 验证议题
        if (!a.conclusion) {
          throw new Error(`请填写议题：${a.title} 的议题结论！`);
        }
        if (a.matterList.length === 0) {
          throw new Error(`请添加议题：${a.title} 的议题事项！`);
        }
        
        // 处理事项
        const matterList = a.matterList.map((m: any) => {
          if (!m.content) {
            throw new Error(`请填写议题：${a.title}中${m.name}的交办事项！`);
          }
          if (m.personList.length === 0) {
            throw new Error(`请选择议题：${a.title}中${m.name}的负责人！`);
          }
          if (!m.deadline) {
            throw new Error(`请选择议题：${a.title}中${m.name}的截止时间！`);
          }
          if (m.sysDataList.length === 0) {
            throw new Error(`请选择议题：${a.title}中${m.name}的相关任务！`);
          }
          
          return {
            ...m,
            personList: m.personList.map((u: any) => ({ userId: u.id })),
            deadline: dayjs(m.deadline).format('YYYY-MM-DD HH:mm:ss')
          };
        });
        
        return {
          id: a.id,
          title: a.title,
          content: a.content,
          conclusion: a.conclusion,
          reportDept: a.reportDept?.id,
          reportUser: a.reportUser?.id,
          matterList
        };
      })
    };
    
    await fetchMeetingMinutesCreate(data);
    message.success('提交成功！');
    modalShow.value = false;
    emit('success');
  } catch (error: any) {
    message.error(error.message || '提交失败');
  } finally {
    confirmLoading.value = false;
  }
}

/**
 * 取消（对应j前端 handleCancel）
 */
function handleCancel() {
  modalShow.value = false;
}

// ==================== 附件处理 ====================

/**
 * 附件变化处理（对应j前端 handleDataFileChange）
 */
function handleFileChange({ file, fileList: newFileList }: { file: UploadFile; fileList: any[] }) {
  if (file.status === 'error') {
    message.error('文件上传失败');
  }
  
  // 更新相对路径
  const mappedList = newFileList.map((f: any) => {
    if (f.response?.data) {
      f.relativeUrl = f.response.data.relativeUrl;
      f.url = f.response.data.url;
    }
    return f;
  });
  
  // 处理删除
  if (file.status === 'removed') {
    if (file.relativeUrl || file.response?.data?.relativeUrl) {
      deletedFileUrls.value.push(file.relativeUrl || file.response.data.relativeUrl);
    }
  }
  
  fileList.value = mappedList;
}

// ==================== 议题处理 ====================

/**
 * 新增议题（对应j前端 addAgenda）
 */
function handleAddAgenda() {
  const agenda = {
    meetingId: meetingId.value,
    sort: agendaList.value.length + 1,
    title: '',
    content: '',
    reportDept: {} as any,
    reportUser: {} as any,
    conclusion: '',
    matterList: [] as any[]
  };
  agendaList.value.push(agenda);
  message.success('新增议题成功！');
  // 滚动到底部
  nextTick(() => {
    document.getElementById('agenda-bottom')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  });
}

/**
 * 删除议题（对应j前端 delAgenda）
 */
function handleDeleteAgenda(index: number) {
  agendaList.value.splice(index, 1);
  message.success('删除成功！');
}

/**
 * 添加议题事项（对应j前端 addAgendaMatter）
 */
function handleAddMatter(agendaIndex: number) {
  const name = '事项' + toZhDigit(agendaList.value[agendaIndex].matterList.length + 1);
  agendaList.value[agendaIndex].matterList.push({
    name,
    content: '',
    deadline: null,
    personList: [],
    sysDataList: []
  });
}

/**
 * 删除议题事项
 */
function handleDeleteMatter(agendaIndex: number, matterIndex: number) {
  agendaList.value[agendaIndex].matterList.splice(matterIndex, 1);
}

// ==================== 数据选择处理 ====================

/**
 * 打开数据选择器（对应j前端 getData）
 */
function handleSelectData(prop: string, agendaIndex?: number, matterIndex?: number) {
  dataSelectorProps.value = { prop, index: agendaIndex !== undefined ? [agendaIndex, matterIndex!] : undefined };
  dataSelectorVisible.value = true;
}

/**
 * 数据选择回调（对应j前端 setDataSources）
 */
function handleDataSelected(dataItems: SysData[]) {
  const { prop, index } = dataSelectorProps.value;
  
  if (prop === 'minutes.sysDataList') {
    // 会议纪要相关数据
    const existingUrls = new Set(minutesData.sysDataList.map(s => s.dataUrl));
    const newData = dataItems.filter(d => !existingUrls.has(d.dataUrl));
    minutesData.sysDataList.push(...newData);
  } else if (prop.startsWith('agendaList') && index) {
    // 议题事项相关数据
    const [aIndex, mIndex] = index;
    const agenda = agendaList.value[aIndex];
    const matter = agenda.matterList[mIndex];
    const existingUrls = new Set(matter.sysDataList.map((s: any) => s.dataUrl));
    const newData = dataItems.filter(d => !existingUrls.has(d.dataUrl));
    matter.sysDataList.push(...newData);
  }
  
  dataSelectorVisible.value = false;
}

/**
 * 删除相关数据（对应j前端 deleteSysData）
 */
function handleDeleteSysData(prop: string, index: number, agendaIndex?: number, matterIndex?: number) {
  if (prop === 'minutes.sysDataList') {
    minutesData.sysDataList.splice(index, 1);
  } else if (prop.startsWith('agendaList') && agendaIndex !== undefined && matterIndex !== undefined) {
    agendaList.value[agendaIndex].matterList[matterIndex].sysDataList.splice(index, 1);
  }
}

// ==================== 用户/部门选择处理 ====================

/**
 * 打开用户选择器（对应j前端 getUser）
 */
function handleSelectUser(prop: string, limit: number = 0, agendaIndex?: number, matterIndex?: number) {
  userSelectorProps.value = {
    prop,
    limit,
    index: agendaIndex !== undefined ? [agendaIndex, matterIndex!] : undefined
  };
  // 获取当前已选用户
  let currentUsers: TaskMember[] = [];
  if (prop === 'minutes.personList') {
    currentUsers = minutesData.personList;
  } else if (prop.startsWith('agendaList') && agendaIndex !== undefined) {
    const agenda = agendaList.value[agendaIndex];
    if (prop.includes('reportUser') && agenda?.reportUser) {
      currentUsers = Array.isArray(agenda.reportUser) ? agenda.reportUser : [agenda.reportUser];
    } else if (prop.includes('personList') && matterIndex !== undefined) {
      const matter = agenda?.matterList?.[matterIndex];
      if (matter?.personList) {
        currentUsers = Array.isArray(matter.personList) ? matter.personList : [matter.personList];
      }
    }
  }
  userSelectorRef.value?.show(currentUsers as any);
}

/**
 * 用户选择回调（集成新系统选择器）
 */
function handleUserConfirm(users: any[]) {
  const { prop, limit, index } = userSelectorProps.value;

  if (prop === 'minutes.personList') {
    minutesData.personList = [...users];
  } else if (prop.startsWith('agendaList') && index) {
    const [aIndex, mIndex] = index;
    if (prop.includes('reportUser')) {
      agendaList.value[aIndex].reportUser = users.slice(0, limit || 1)[0] || null;
    } else if (prop.includes('personList') && mIndex !== undefined) {
      agendaList.value[aIndex].matterList[mIndex].personList = [...users];
    }
  }
}

/**
 * 打开部门选择器（对应j前端 getDept）
 */
function handleSelectDept(prop: string, limit: number = 0, agendaIndex?: number) {
  deptSelectorProps.value = { prop, limit, index: agendaIndex !== undefined ? [agendaIndex] : undefined };
  // 获取当前已选部门
  let currentDept: any = null;
  if (prop.startsWith('agendaList') && agendaIndex !== undefined) {
    const agenda = agendaList.value[agendaIndex];
    if (prop.includes('reportDept') && agenda?.reportDept) {
      currentDept = Array.isArray(agenda.reportDept) ? agenda.reportDept[0] : agenda.reportDept;
    }
  }
  deptSelectorRef.value?.show(currentDept);
}

/**
 * 部门选择回调（集成新系统选择器）
 */
function handleDeptConfirm(dept: any) {
  const { prop, index } = deptSelectorProps.value;

  if (prop.startsWith('agendaList') && index) {
    const [aIndex] = index;
    if (prop.includes('reportDept')) {
      agendaList.value[aIndex].reportDept = dept ? [dept] : [];
    }
  }
}

/**
 * 打开数据选择器
 */
function handleOpenDataSelector(prop: string, agendaIndex?: number) {
  dataSelectorProps.value = { prop, index: agendaIndex !== undefined ? [agendaIndex] : undefined };
  dataSelectorVisible.value = true;
}

/**
 * 数据选择回调（集成新系统选择器）
 */
function handleDataConfirm(data: any, obj: any) {
  const sysData: SysData = {
    dataName: data.name,
    dataUrl: data.url || '',
    dataSources: obj?.name || '相关数据',
    type: obj?.type || ''
  };
  minutesData.sysDataList.push(sysData);
}

// 暴露方法给父组件
defineExpose({
  show: handleShow
});

/** 监听 props.meetingId 变化，自动加载数据 */
watch(() => props.meetingId, (val) => {
  if (val) {
    handleShow(val);
  }
});
</script>

<template>
  <n-modal
    v-model:show="modalShow"
    :mask-closable="false"
    preset="dialog"
    title="会议纪要"
    style="width: 100%; max-width: 1200px; top: 20px"
    positive-text="提交"
    negative-text="取消"
    :loading="confirmLoading"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <n-spin :show="pageLoading">
      <n-form label-placement="left" label-width="100">
        <!-- 会议信息头部 -->
        <n-grid :cols="3" :x-gap="24">
          <n-gi span="3">
            <n-form-item label="会议名称">
              <n-input :value="meetingData.title" read-only placeholder="会议名称" />
            </n-form-item>
          </n-gi>
          
          <n-gi>
            <n-form-item label="开会时间">
              <n-input :value="meetingData.beginDate" read-only placeholder="开始时间" />
              <span style="margin: 0 8px">-</span>
              <n-input :value="meetingData.endDate" read-only placeholder="结束时间" />
            </n-form-item>
          </n-gi>
          
          <n-gi>
            <n-form-item label="会议室">
              <n-input :value="meetingData.room?.name" read-only placeholder="会议室" />
            </n-form-item>
          </n-gi>
          
          <n-gi>
            <n-form-item label="会议类型">
              <n-input :value="meetingTypeName" read-only placeholder="会议类型" />
            </n-form-item>
          </n-gi>
          
          <n-gi>
            <n-form-item label="发起人">
              <n-space>
                <n-avatar
                  v-if="meetingData.publisher"
                  :src="meetingData.publisher.photo"
                  round
                  :size="40"
                />
                <n-text>{{ meetingData.publisher?.name || '-' }}</n-text>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi>
            <n-form-item label="主持人">
              <n-space>
                <n-avatar
                  v-if="meetingData.hostUser"
                  :src="meetingData.hostUser.photo"
                  round
                  :size="40"
                />
                <n-text>{{ meetingData.hostUser?.name || '-' }}</n-text>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi>
            <n-form-item label="记录者">
              <n-space>
                <n-avatar
                  v-if="meetingData.logUser"
                  :src="meetingData.logUser.photo"
                  round
                  :size="40"
                />
                <n-text>{{ meetingData.logUser?.name || '-' }}</n-text>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="参与人">
              <n-space>
                <div v-for="mp in personList" :key="mp.id" class="user-avatar">
                  <n-avatar :src="mp.user?.photo" round :size="40" />
                  <div>{{ mp.user?.name }}</div>
                </div>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="参与部门">
              <n-space>
                <n-tag v-for="md in deptList" :key="md.id">
                  {{ md.dept?.name }}
                </n-tag>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="会议内容">
              <n-input
                v-model:value="minutesData.content"
                type="textarea"
                placeholder="请输入会议纪要内容"
                :autosize="{ minRows: 4, maxRows: 8 }"
              />
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="相关附件">
              <n-upload
                :file-list="fileList"
                :max="10"
                action="/api/admin/FileUploadServer/uploadFile"
                :data="{ direName: 'meeting' }"
                @change="handleFileChange"
              >
                <n-button>
                  <template #icon>
                    <n-icon :component="AttachOutline" aria-hidden="true" />
                  </template>
                  上传附件
                </n-button>
              </n-upload>
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="相关数据">
              <n-space vertical align="start">
                <n-button @click="handleSelectData('minutes.sysDataList')">
                  <template #icon>
                    <n-icon :component="LinkOutline" aria-hidden="true" />
                  </template>
                  添加数据
                </n-button>
                <div v-for="(sd, index) in minutesData.sysDataList" :key="index" class="sys-data-item">
                  <a :href="sd.dataUrl" target="_blank">
                    {{ sd.dataSources }}： {{ sd.dataName }}
                  </a>
                  <n-button text type="error" size="small" @click="handleDeleteSysData('minutes.sysDataList', index)">
                    <template #icon>
                      <n-icon :component="CloseOutline" aria-hidden="true" />
                    </template>
                  </n-button>
                </div>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 议题详情 -->
          <n-gi span="3">
            <n-form-item label="议题详情">
              <n-space vertical style="width: 100%">
                <n-space justify="end">
                  <n-button type="primary" @click="handleAddAgenda">
                    <template #icon>
                      <n-icon :component="AddOutline" aria-hidden="true" />
                    </template>
                    新增议题详情
                  </n-button>
                </n-space>
                
                <!-- 议题卡片列表 -->
                <n-card
                  v-for="(agenda, aIndex) in agendaList"
                  :key="aIndex"
                  size="small"
                  class="agenda-card"
                >
                  <template #header>
                    <n-space justify="space-between" align="center">
                      <span>议题 {{ aIndex + 1 }}</span>
                      <n-button 
                        v-if="!agenda.id" 
                        text 
                        type="error" 
                        size="small" 
                        @click="handleDeleteAgenda(aIndex)"
                      >
                        删除
                      </n-button>
                    </n-space>
                  </template>
                  
                  <n-form label-placement="left" label-width="80" size="small">
                    <n-form-item label="议题标题">
                      <n-input 
                        v-model:value="agenda.title" 
                        :readonly="!!agenda.id"
                        placeholder="议题标题" 
                      />
                    </n-form-item>
                    
                    <n-form-item label="讨论内容">
                      <n-input
                        v-model:value="agenda.content"
                        type="textarea"
                        :readonly="!!agenda.id"
                        placeholder="讨论内容"
                        :autosize="{ minRows: 2 }"
                      />
                    </n-form-item>
                    
                    <n-form-item label="汇报单位">
                      <n-space>
                        <n-tag>{{ agenda.reportDept?.name || agenda.reportDept?.title || '-' }}</n-tag>
                        <n-button v-if="!agenda.id" size="small" @click="handleSelectDept(`agendaList.${aIndex}.reportDept`, 1, aIndex)">
                          选择单位
                        </n-button>
                      </n-space>
                    </n-form-item>
                    
                    <n-form-item label="汇报人">
                      <n-space>
                        <n-avatar
                          v-if="agenda.reportUser?.name"
                          :src="agenda.reportUser.photo"
                          round
                          :size="32"
                        />
                        <n-text>{{ agenda.reportUser?.name || '-' }}</n-text>
                        <n-button 
                          v-if="!agenda.id && !agenda.reportUser?.name" 
                          circle 
                          size="small"
                          @click="handleSelectUser(`agendaList.${aIndex}.reportUser`, 1, aIndex)"
                        >
                          <template #icon>
                            <n-icon :component="AddOutline" aria-hidden="true" />
                          </template>
                        </n-button>
                      </n-space>
                    </n-form-item>
                    
                    <n-form-item label="议题结论">
                      <n-input
                        v-model:value="agenda.conclusion"
                        type="textarea"
                        placeholder="请填写议题结论"
                        :autosize="{ minRows: 2 }"
                      />
                    </n-form-item>
                    
                    <!-- 议题事项表格 -->
                    <n-form-item label="交办事项">
                      <n-table :bordered="false" size="small">
                        <thead>
                          <tr>
                            <th style="width: 100px">事项</th>
                            <th>交办事项</th>
                            <th style="width: 120px">负责人</th>
                            <th style="width: 200px">截止日期</th>
                            <th style="width: 200px">相关任务</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr v-if="agenda.matterList.length === 0">
                            <td colspan="5" style="text-align: center; padding: 20px">
                              <n-empty description="暂无事项" size="small" />
                            </td>
                          </tr>
                          <tr v-for="(matter, mIndex) in agenda.matterList" :key="mIndex">
                            <td>{{ matter.name }}</td>
                            <td>
                              <n-input
                                v-model:value="matter.content"
                                type="textarea"
                                placeholder="填写事项内容"
                                size="small"
                              />
                            </td>
                            <td>
                              <n-space wrap>
                                <n-avatar
                                  v-for="u in matter.personList"
                                  :key="u.id"
                                  :src="u.photo"
                                  round
                                  :size="32"
                                />
                                <n-button 
                                  circle 
                                  size="small"
                                  @click="handleSelectUser(`agendaList.${aIndex}.matterList.${mIndex}.personList`, 0, aIndex, mIndex)"
                                >
                                  <template #icon>
                                    <n-icon :component="AddOutline" aria-hidden="true" />
                                  </template>
                                </n-button>
                              </n-space>
                            </td>
                            <td>
                              <n-date-picker
                                v-model:value="matter.deadline"
                                type="datetime"
                                size="small"
                                style="width: 100%"
                              />
                            </td>
                            <td>
                              <n-space vertical align="start">
                                <n-space wrap size="small">
                                  <n-tag
                                    v-for="(sd, sdIndex) in matter.sysDataList"
                                    :key="sdIndex"
                                    closable
                                    size="small"
                                    @close="matter.sysDataList.splice(sdIndex, 1)"
                                  >
                                    {{ sd.dataSources }}： {{ sd.dataName }}
                                  </n-tag>
                                </n-space>
                                <n-button
                                  size="small"
                                  @click="handleSelectData(`agendaList.${aIndex}.matterList.${mIndex}.sysDataList`, aIndex, mIndex)"
                                >
                                  添加任务
                                </n-button>
                              </n-space>
                            </td>
                          </tr>
                        </tbody>
                        <tfoot>
                          <tr>
                            <td colspan="5" style="text-align: left; padding: 8px 0">
                              <n-button size="small" @click="handleAddMatter(aIndex)">
                                <template #icon>
                                  <n-icon :component="AddOutline" aria-hidden="true" />
                                </template>
                                新建事项
                              </n-button>
                            </td>
                          </tr>
                        </tfoot>
                      </n-table>
                    </n-form-item>
                  </n-form>
                </n-card>
                
                <div id="agenda-bottom"></div>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="特别备注">
              <n-input
                v-model:value="minutesData.memo"
                type="textarea"
                placeholder="请输入内容"
                :autosize="{ minRows: 2, maxRows: 6 }"
                maxlength="250"
                show-count
              />
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="抄送人">
              <n-space>
                <n-avatar
                  v-for="u in minutesData.personList"
                  :key="u.id"
                  :src="u.photo"
                  round
                  :size="40"
                />
                <n-button circle @click="handleSelectUser('minutes.personList', 0)">
                  <template #icon>
                    <n-icon :component="AddOutline" aria-hidden="true" />
                  </template>
                </n-button>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <n-gi span="3">
            <n-form-item label="通知文本">
              <n-input
                v-model:value="minutesData.noticeText"
                type="textarea"
                placeholder="会议标题+的会议纪要已通过会议系统发送给您，请认真阅读贯彻执行！"
                :autosize="{ minRows: 2, maxRows: 6 }"
              />
              <n-checkbox-group v-model:value="noticeTypeChecked">
                <n-space>
                  <n-checkbox value="1" label="发到聊天" />
                  <n-checkbox value="2,3" label="系统信息" />
                  <n-checkbox value="4" label="短信通知" />
                </n-space>
              </n-checkbox-group>
            </n-form-item>
          </n-gi>
        </n-grid>
      </n-form>
    </n-spin>
    
    <!-- 用户选择器组件（集成新系统） -->
    <UserSelector
      ref="userSelectorRef"
      :limit="userSelectorProps.limit"
      @confirm="handleUserConfirm"
      @cancel="() => {}"
    />

    <!-- 部门选择器组件（集成新系统） -->
    <DepartmentSelector
      ref="deptSelectorRef"
      @confirm="handleDeptConfirm"
      @cancel="() => {}"
    />

    <!-- 数据选择器组件（集成新系统） -->
    <DataSelector
      ref="dataSelectorRef"
      v-model:visible="dataSelectorVisible"
      @ok="handleDataConfirm"
    />
  </n-modal>
</template>

<style scoped>
.user-avatar {
  margin: 0 10px;
  text-align: center;
}

.agenda-card {
  margin-bottom: 16px;
  background: #fbfbfbfb;
}

.sys-data-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-top: 8px;
}

.sys-data-item:hover {
  background: #e6f7ff;
}

:deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
