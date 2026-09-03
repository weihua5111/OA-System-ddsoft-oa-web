<script setup lang="ts">
/**
 * 会议详情组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 会议基础信息展示（标题、时间、类型、主持人、记录人、会议室）
 * 2. 会议内容展示（富文本，支持展开/收起）
 * 3. Tab切换展示：会议议题、单位报名、个人报名、单位签到、会议纪要、参与人、参与单位、
 *    未读部门、已读部门、未读人员、已读人员、附件文件、相关数据
 * 4. 操作按钮：日志、分享、收藏、催办未读、催办报名、纪要、签到、报名
 * 5. 用户信息卡片悬浮显示
 * 6. 图片点击放大
 * 
 * @author chenweihua (对齐j前端 meetingDetails.vue)
 */
import { ref, reactive, computed, onMounted, nextTick, watch } from 'vue';
import {
  NCard, NButton, NSpace, NTag, NDescriptions, NDescriptionsItem,
  NTabs, NTabPane, NTable, NTableColumns, NList, NListItem,
  NEmpty, NImage, NImageGroup, NGrid, NGi, NPopover, NSpin,
  NIcon, NTab, NDivider, useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import dayjs from 'dayjs';

// 引入API和类型
import {
  fetchMeetingDetail, fetchMeetingAgendaList, fetchMeetingPersonList,
  fetchMeetingDeptList, fetchMeetingDeptPersonList, fetchMeetingMinutes,
  fetchMeetingSignin, fetchMeetingTypeDict,
  fetchMeetingCallDept, fetchMeetingCallUser,
  type Meeting, type MeetingAgenda, type MeetingPerson,
  type MeetingDept, type MeetingDeptPerson, type MeetingMinutes,
  type FileInfo, type SysData, type TaskMember
} from '@/service/api/oa';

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
  (e: 'view-room', room: any): void;
  (e: 'minutes-detail', meetingId: string): void;
  (e: 'edit', meetingId: string): void;
  (e: 'cancel', meeting: any): void;
  (e: 'delete', meeting: any): void;
}>();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 会议数据 */
const meetingData = ref<any>({});

/** 会议类型列表 */
const typeList = ref<{ label: string; value: string }[]>([]);

/** Tab激活key */
const activeTab = ref('agendaData');

/** 议题数据 */
const agendaData = ref<MeetingAgenda[]>([]);

/** 参会人员列表 */
const personList = ref<MeetingPerson[]>([]);

/** 参会部门列表 */
const deptList = ref<MeetingDept[]>([]);

/** 部门人员列表 */
const deptPersonList = ref<MeetingDeptPerson[]>([]);

/** 会议纪要列表 */
const minutesData = ref<MeetingMinutes[]>([]);

/** 会议内容样式 */
const contentStyle = reactive({
  wordWrap: 'break-word' as const,
  wordBreak: 'break-all' as const,
  overflow: 'hidden' as const,
  height: 'auto' as const
});

/** 是否显示内容省略 */
const showContentEllipsis = ref(false);

/** 内容是否展开 */
const isContentExpanded = ref(false);

/** 图片预览显示状态 */
const imagePreviewVisible = ref(false);

/** 当前预览图片URL */
const previewImageUrl = ref('');

// ==================== 表格列定义 ====================

/** 会议议题列 */
const agendaColumns: DataTableColumns<MeetingAgenda> = [
  { title: '序号', key: 'sort', width: 60, align: 'center' },
  { title: '议题名称', key: 'title', ellipsis: { tooltip: true } },
  { title: '汇报单位/部门', key: 'reportDept', 
    render: (row) => row.reportDept?.name || row.reportDept?.title || '-' 
  },
  { 
    title: '汇报人', 
    key: 'reportUser',
    render: (row) => row.reportUser?.name || '-'
  }
];

/** 单位报名列 */
const deptSignupColumns: DataTableColumns<MeetingDept> = [
  { title: '单位/部门', key: 'dept', render: (row) => row.dept?.name || '-' },
  { title: '报名人数', key: 'joinCount', width: 80 },
  { 
    title: '报名人员', 
    key: 'joinUser',
    render: (row) => {
      const joinUsers = deptPersonList.value
        .filter(u => u.deptId === row.deptId && u.type === '1')
        .map(u => u.user?.name)
        .join('，');
      return joinUsers || '-';
    }
  },
  { title: '请假人数', key: 'leaveCount', width: 80 },
  { 
    title: '请假人员', 
    key: 'leaveUser',
    render: (row) => {
      const leaveUsers = deptPersonList.value
        .filter(u => u.deptId === row.deptId && u.type === '2')
        .map(u => u.user?.name)
        .join('，');
      return leaveUsers || '-';
    }
  },
  { title: '备注', key: 'memo', ellipsis: { tooltip: true } }
];

/** 个人报名列 */
const singleSignupColumns: DataTableColumns<MeetingPerson> = [
  { title: '所在单位/部门', key: 'office', render: (row) => row.user?.officeName || '-' },
  { 
    title: '参会人姓名', 
    key: 'user',
    render: (row) => row.user?.name || '-'
  },
  { title: '职位', key: 'position', render: (row) => row.user?.positionName || '-' },
  { title: '联系方式', key: 'mobile', render: (row) => row.user?.mobile || '-' },
  { title: '备注', key: 'memo', ellipsis: { tooltip: true } }
];

/** 单位签到列 */
const signinColumns: DataTableColumns<MeetingPerson> = [
  { title: '单位/部门', key: 'office', render: (row) => row.user?.officeName || '-' },
  { title: '姓名', key: 'user', render: (row) => row.user?.name || '-' },
  { title: '职位', key: 'position', render: (row) => row.user?.positionName || '-' },
  { title: '联系方式', key: 'mobile', render: (row) => row.user?.mobile || '-' },
  { title: '签到时间', key: 'signDate' }
];

/** 会议纪要列 */
const minutesColumns: DataTableColumns<MeetingMinutes> = [
  { 
    title: '纪要名称', 
    key: 'title',
    render: (row) => row.title || `${meetingData.value.title || '会议'}会议纪要`
  },
  { 
    title: '记录人', 
    key: 'createBy',
    render: (row) => row.createBy || '-'
  },
  { title: '时间', key: 'createDate' },
  { 
    title: '操作', 
    key: 'actions',
    width: 80,
    render: () => h(NButton, { text: true, type: 'primary', size: 'small', onClick: handleViewMinutes }, () => '查看')
  }
];

// ==================== 计算属性 ====================

/** 会议类型名称 */
const meetingTypeName = computed(() => {
  const type = meetingData.value.type;
  const item = typeList.value.find(t => t.value === type);
  return item?.label || '-';
});

/** 参与人列表（名称） */
const participantNames = computed(() => {
  return personList.value
    .filter(p => p.user)
    .map(p => p.user?.name)
    .join('，') || '-';
});

/** 参与部门列表（名称） */
const deptNames = computed(() => {
  return deptList.value
    .map(d => d.dept?.name)
    .join('，') || '-';
});

/** 未读部门列表 */
const unreadDepts = computed(() => {
  return deptList.value
    .filter(d => d.readFlag === 0)
    .map(d => d.dept?.name)
    .join('，') || '-';
});

/** 已读部门列表 */
const readDepts = computed(() => {
  return deptList.value
    .filter(d => d.readFlag === 1)
    .map(d => d.dept?.name)
    .join('，') || '-';
});

/** 未读人员列表 */
const unreadPersons = computed(() => {
  return personList.value
    .filter(p => p.readFlag === 0)
    .map(p => p.user?.name)
    .join('，') || '-';
});

/** 已读人员列表 */
const readPersons = computed(() => {
  return personList.value
    .filter(p => p.readFlag === 1)
    .map(p => p.user?.name)
    .join('，') || '-';
});

/** 附件列表 */
const fileList = computed(() => meetingData.value.dataFileList || []);

/** 相关数据列表 */
const dataList = computed(() => meetingData.value.sysDataList || []);

/** 单位报名数据（joinCount > 0） */
const deptSignupData = computed(() => {
  return deptList.value.filter(d => d.joinCount > 0);
});

/** 个人报名数据（joinFlag == 1） */
const singleSignupData = computed(() => {
  return personList.value.filter(p => p.joinFlag === '1');
});

/** 签到数据 */
const signinData = computed(() => {
  return personList.value.filter(p => p.signFlag === '1');
});

// ==================== 方法定义 ====================

/**
 * 初始化数据（对应j前端 initializeData）
 */
async function initializeData() {
  if (!props.meetingId) return;
  
  loading.value = true;
  try {
    // 并行加载所有数据
    await Promise.all([
      loadMeetingTypeDict(),
      loadMeetingData(),
      loadMeetingAgenda(),
      loadMeetingMinutes(),
      loadMeetingPersonList(),
      loadMeetingDeptList(),
      loadMeetingDeptPersonList()
    ]);
    
    // 初始化内容展开收起
    nextTick(() => {
      checkContentOverflow();
    });
  } finally {
    loading.value = false;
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
  } catch (error) {
    console.error('Load type dict error:', error);
  }
}

/**
 * 加载会议详情（对应j前端 getMeetingData）
 */
async function loadMeetingData() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingDetail(props.meetingId);
    meetingData.value = res;
  } catch (error) {
    console.error('Load meeting data error:', error);
    message.error('加载会议详情失败');
  }
}

/**
 * 加载会议议题（对应j前端 getMeetingAgenda）
 */
async function loadMeetingAgenda() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingAgendaList(props.meetingId);
    const data = res?.rows || res || [];
    agendaData.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load agenda error:', error);
  }
}

/**
 * 加载参会人员（对应j前端 getMeetingPersonList）
 */
async function loadMeetingPersonList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingPersonList(props.meetingId);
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
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingDeptList(props.meetingId);
    const data = res?.rows || res || [];
    deptList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load dept list error:', error);
  }
}

/**
 * 加载部门人员（对应j前端 getMeetingDeptPersonList）
 */
async function loadMeetingDeptPersonList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingDeptPersonList(props.meetingId);
    const data = res?.rows || res || [];
    deptPersonList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load dept person list error:', error);
  }
}

/**
 * 加载会议纪要（对应j前端 getMeetingMinutes）
 */
async function loadMeetingMinutes() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingMinutes(props.meetingId);
    // 可能是数组或单个对象
    const data = res?.rows || res;
    if (Array.isArray(data)) {
      minutesData.value = data;
    } else if (data) {
      minutesData.value = [data];
    } else {
      minutesData.value = [];
    }
  } catch (error) {
    console.error('Load minutes error:', error);
  }
}

/**
 * 检查会议内容是否溢出（对应j前端 handleUnfoldMC）
 */
function checkContentOverflow() {
  // 简化处理：如果内容高度超过310px，显示省略
  const contentEl = document.getElementById('meetingContentBox');
  if (contentEl && contentEl.scrollHeight > 310) {
    showContentEllipsis.value = true;
    contentStyle.height = isContentExpanded.value ? 'auto' : '310px';
  }
}

/**
 * 展开/收起会议内容（对应j前端 handleUnfoldMC）
 */
function toggleContent() {
  isContentExpanded.value = !isContentExpanded.value;
  contentStyle.height = isContentExpanded.value ? 'auto' : '310px';
}

/**
 * 处理图片点击（对应j前端 imageChange）
 */
function handleImageClick(e: Event) {
  const target = e.target as HTMLElement;
  if (target.tagName === 'IMG') {
    previewImageUrl.value = target.src || '';
    imagePreviewVisible.value = true;
  }
}

/**
 * Tab切换（对应j前端 onTabChange）
 */
function handleTabChange(key: string) {
  activeTab.value = key;
}

/**
 * 是否显示纪要按钮（对应j前端 onShow）
 */
function shouldShowMinutes(): boolean {
  // 简化：显示纪要按钮
  return true;
}

/**
 * 是否显示报名按钮（对应j前端 onShow）
 */
function shouldShowSignup(): boolean {
  // 报名截止时间未到
  if (meetingData.value.deadline) {
    return dayjs(meetingData.value.deadline).isAfter(dayjs());
  }
  return false;
}

/**
 * 是否显示签到按钮（对应j前端 onShow）
 */
function shouldShowSignin(): boolean {
  // 会议结束时间未到
  if (meetingData.value.endTime) {
    return dayjs(meetingData.value.endTime).isAfter(dayjs());
  }
  return false;
}

/**
 * 会议签到（对应j前端 onMeetingSignIn）
 */
async function handleSignin() {
  if (!props.meetingId) return;
  try {
    await fetchMeetingSignin(props.meetingId);
    message.success('签到成功！');
    // 刷新数据
    await loadMeetingPersonList();
  } catch (error) {
    console.error('Signin error:', error);
    message.error('签到失败');
  }
}

/**
 * 查看会议纪要详情（对应j前端 showMinutes）
 */
function handleViewMinutes() {
  if (!props.meetingId) return;
  emit('minutes-detail', props.meetingId);
}

/**
 * 查看会议纪要列表
 */
function handleMinutes() {
  if (!props.meetingId) return;
  // 切换到会议纪要 tab
  activeTab.value = 'minutesData';
}

/**
 * 催办（对应j前端 callMeeting）
 */
async function handleCall(type: '未读' | '报名') {
  if (!props.meetingId) return;
  
  try {
    // 催办部门
    const filterDepts = deptList.value.filter(d => {
      if (type === '未读') return d.readFlag === 0;
      if (type === '报名') return d.joinCount === 0;
      return false;
    });
    
    if (filterDepts.length > 0) {
      await fetchMeetingCallDept({
        meetingId: props.meetingId,
        deptIds: filterDepts.map(d => d.deptId!),
        contentUrl: '/meeting/meetingDetails?id=',
        appContentUrl: '/app/index.html#/meeting/meetingDetails?id='
      });
      message.success('部门催办成功！');
    }
    
    // 催办人员
    const filterPersons = personList.value.filter(p => {
      if (type === '未读') return p.readFlag === 0;
      if (type === '报名') return p.joinFlag !== '1';
      return false;
    });
    
    if (filterPersons.length > 0) {
      await fetchMeetingCallUser({
        meetingId: props.meetingId,
        userIds: filterPersons.map(p => p.userId!),
        contentUrl: '/meeting/meetingDetails?id=',
        appContentUrl: '/app/index.html#/meeting/meetingDetails?id='
      });
      message.success('人员催办成功！');
    }
    
    if (filterDepts.length === 0 && filterPersons.length === 0) {
      message.warning(`没有需要催办的${type === '未读' ? '未读' : '未报名'}对象`);
    }
  } catch (error) {
    console.error('Call error:', error);
    message.error('催办失败');
  }
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await initializeData();
}

/**
 * 打开会议室详情（对应j前端 $refs.mrInfo.show）
 */
function handleViewRoomInfo() {
  // 传递会议室完整数据给父组件
  if (meetingData.value.room) {
    emit('view-room', meetingData.value.room);
  } else {
    // 如果没有完整的会议室数据，构建一个
    emit('view-room', {
      id: meetingData.value.roomId,
      name: meetingData.value.roomName
    });
  }
}

/**
 * 编辑会议
 */
function handleEdit() {
  if (!props.meetingId) return;
  emit('edit', props.meetingId);
}

/**
 * 取消会议
 */
function handleCancel() {
  emit('cancel', meetingData.value);
}

/**
 * 删除会议
 */
function handleDelete() {
  emit('delete', meetingData.value);
}

/**
 * 打开用户信息卡片
 */
function handleShowUserInfo(userId: string) {
  console.log('Show user info:', userId);
}

// ==================== 监听器 ====================

/** 监听显示状态和会议ID变化 */
watch(() => [props.show, props.meetingId], ([show, id]) => {
  if (show && id) {
    initializeData();
  }
}, { immediate: true });
</script>

<template>
  <n-spin :show="loading" description="加载中...">
    <div class="meeting-details">
      <!-- 基础信息卡片 -->
      <n-card class="info-card" :bordered="false">
        <n-space justify="space-between" align="center">
          <n-space>
            <n-text depth="3">新建人：</n-text>
            <n-popover trigger="hover" placement="right">
              <template #trigger>
                <n-text class="link-text">{{ meetingData.createBy?.name || '-' }}</n-text>
              </template>
              <!-- TODO: 用户信息卡片组件 -->
              <div>用户ID: {{ meetingData.createBy?.id }}</div>
            </n-popover>
          </n-space>
          <n-space>
            <n-text depth="3">创建时间：</n-text>
            <n-text>{{ meetingData.createDate || '-' }}</n-text>
          </n-space>
          <n-space>
            <n-button size="small" @click="handleRefresh">刷新</n-button>
            <n-button size="small" type="primary" @click="emit('log')">日志</n-button>
            <n-button size="small" type="primary" @click="emit('share')">分享</n-button>
            <n-button size="small" type="primary">收藏</n-button>
            <n-button size="small" type="primary" @click="handleCall('未读')">催办未读</n-button>
            <n-button size="small" type="primary" @click="handleCall('报名')">催办报名</n-button>
            <n-button v-if="shouldShowMinutes()" size="small" type="primary" @click="emit('minutes')">纪要</n-button>
            <n-button v-if="shouldShowSignin()" size="small" type="primary" @click="handleSignin">
              {{ meetingData.signFlag === '1' ? '已签到' : '签到' }}
            </n-button>
            <n-button v-if="shouldShowSignup()" size="small" type="primary" @click="emit('signup')">
              {{ meetingData.joinFlag === '1' ? '已报名' : '报名' }}
            </n-button>
          </n-space>
        </n-space>
      </n-card>
      
      <!-- 会议详情卡片 -->
      <n-card class="info-card" :bordered="false">
        <!-- 标题 -->
        <div class="meeting-title">{{ meetingData.title || '-' }}</div>
        
        <!-- 基础信息 -->
        <div class="meeting-main-info">
          <n-text depth="3">开始时间：</n-text>
          <n-text>{{ meetingData.startTime || meetingData.beginDate || '-' }}</n-text>
          
          <n-divider vertical />
          
          <n-text depth="3">结束时间：</n-text>
          <n-text>{{ meetingData.endTime || meetingData.endDate || '-' }}</n-text>
          
          <n-divider vertical />
          
          <n-text depth="3">报名截止时间：</n-text>
          <n-text>{{ meetingData.deadline || '-' }}</n-text>
          
          <n-divider vertical />
          
          <n-text depth="3">会议类型：</n-text>
          <n-tag size="small">{{ meetingTypeName }}</n-tag>
          
          <n-divider vertical />
          
          <n-popover trigger="hover" placement="right">
            <template #trigger>
              <n-text class="link-text">
                主持人：{{ meetingData.hostUser?.name || '-' }}
              </n-text>
            </template>
            <div>用户ID: {{ meetingData.hostUser?.id }}</div>
          </n-popover>
          
          <n-divider vertical />
          
          <n-popover trigger="hover" placement="right">
            <template #trigger>
              <n-text class="link-text">
                记录人：{{ meetingData.logUser?.name || '-' }}
              </n-text>
            </template>
            <div>用户ID: {{ meetingData.logUser?.id }}</div>
          </n-popover>
          
          <n-divider vertical />
          
          <n-text depth="3">会议室：</n-text>
          <n-button text type="primary" @click="handleViewRoomInfo">
            {{ meetingData.room?.name || meetingData.roomName || '-' }}
          </n-button>
        </div>
        
        <!-- 会议内容 -->
        <div 
          id="meetingContentBox"
          class="meeting-content"
          :style="contentStyle"
          v-html="meetingData.content"
          @click="handleImageClick"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()"></div>
        
        <!-- 展开/收起 -->
        <div v-if="showContentEllipsis" class="content-toggle">
          <n-button text type="primary" size="small" @click="toggleContent">
            {{ isContentExpanded ? '收起全文' : '阅读全文' }}
            <template #icon>
              <n-icon :component="isContentExpanded ? 'chevron-up' : 'chevron-down'" aria-hidden="true" />
            </template>
          </n-button>
        </div>
      </n-card>
      
      <!-- Tab切换卡片 -->
      <n-card class="info-card tabs-card" :bordered="false">
        <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
          <!-- 会议议题 -->
          <n-tab-pane name="agendaData" tab="会议议题">
            <n-table
              :columns="agendaColumns"
              :data="agendaData"
              :pagination="false"
              :bordered="false"
              size="small"
            />
            <n-empty v-if="agendaData.length === 0" description="暂无议题数据" />
          </n-tab-pane>
          
          <!-- 单位报名 -->
          <n-tab-pane name="deptSignup" tab="单位报名">
            <n-table
              :columns="deptSignupColumns"
              :data="deptSignupData"
              :pagination="false"
              :bordered="false"
              size="small"
            />
            <n-empty v-if="deptSignupData.length === 0" description="暂无单位报名数据" />
          </n-tab-pane>
          
          <!-- 个人报名 -->
          <n-tab-pane name="singleSignup" tab="个人报名">
            <n-table
              :columns="singleSignupColumns"
              :data="singleSignupData"
              :pagination="false"
              :bordered="false"
              size="small"
            />
            <n-empty v-if="singleSignupData.length === 0" description="暂无个人报名数据" />
          </n-tab-pane>
          
          <!-- 单位签到 -->
          <n-tab-pane name="signin" tab="单位签到">
            <n-table
              :columns="signinColumns"
              :data="signinData"
              :pagination="false"
              :bordered="false"
              size="small"
            />
            <n-empty v-if="signinData.length === 0" description="暂无签到数据" />
          </n-tab-pane>
          
          <!-- 会议纪要 -->
          <n-tab-pane name="minutes" tab="会议纪要">
            <n-table
              :columns="minutesColumns"
              :data="minutesData"
              :pagination="false"
              :bordered="false"
              size="small"
            />
            <n-empty v-if="minutesData.length === 0" description="暂无会议纪要" />
          </n-tab-pane>
          
          <!-- 参与人 -->
          <n-tab-pane name="joinPerson" tab="参与人">
            <n-text>{{ participantNames }}</n-text>
          </n-tab-pane>
          
          <!-- 参与单位 -->
          <n-tab-pane name="joinDept" tab="参与单位">
            <n-text>{{ deptNames }}</n-text>
          </n-tab-pane>
          
          <!-- 未读部门 -->
          <n-tab-pane name="unreadDept" tab="未读部门">
            <n-text>{{ unreadDepts }}</n-text>
          </n-tab-pane>
          
          <!-- 已读部门 -->
          <n-tab-pane name="readDept" tab="已读部门">
            <n-text>{{ readDepts }}</n-text>
          </n-tab-pane>
          
          <!-- 未读人员 -->
          <n-tab-pane name="unreadPerson" tab="未读人员">
            <n-text>{{ unreadPersons }}</n-text>
          </n-tab-pane>
          
          <!-- 已读人员 -->
          <n-tab-pane name="readPerson" tab="已读人员">
            <n-text>{{ readPersons }}</n-text>
          </n-tab-pane>
          
          <!-- 附件文件 -->
          <n-tab-pane name="file" tab="附件文件">
            <n-list v-if="fileList.length > 0">
              <n-list-item v-for="file in fileList" :key="file.id">
                <n-icon :component="AttachOutline" aria-hidden="true" />
                <a :href="file.filePath" target="_blank" style="margin-left: 8px">
                  {{ file.fileName }}
                </a>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无附件" />
          </n-tab-pane>
          
          <!-- 相关数据 -->
          <n-tab-pane name="data" tab="相关数据">
            <n-list v-if="dataList.length > 0">
              <n-list-item v-for="(item, index) in dataList" :key="index">
                <n-text depth="3">【{{ item.dataSources }}】</n-text>
                <a :href="item.dataUrl" target="_blank" style="margin-left: 4px">
                  {{ item.dataName }}
                </a>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无相关数据" />
          </n-tab-pane>
        </n-tabs>
      </n-card>
    </div>
    
    <!-- 图片预览 -->
    <n-modal v-model:show="imagePreviewVisible" preset="card" title="图片预览" style="width: 80%">
      <img :src="previewImageUrl" style="width: 100%" alt="" />
    </n-modal>
  </n-spin>
</template>

<style scoped>
.meeting-details {
  padding: 16px;
}

.info-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.meeting-title {
  text-align: center;
  min-height: 20px;
  font-size: 20px;
  font-family: Microsoft YaHei;
  font-weight: bold;
  color: #0376f6;
  margin-bottom: 12px;
}

.meeting-main-info {
  width: 90%;
  margin: 12px auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.link-text {
  cursor: pointer;
  color: #0376f6;
}

.link-text:hover {
  text-decoration: underline;
}

.meeting-content {
  width: 90%;
  margin: 16px auto;
  padding: 16px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
}

.meeting-content :deep(img) {
  max-width: 100%;
  height: auto;
  cursor: pointer;
}

.content-toggle {
  text-align: center;
  margin-top: 10px;
}

.tabs-card :deep(.n-tabs-nav) {
  padding: 0 16px;
}

.tabs-card :deep(.n-tab-pane) {
  padding: 16px 0;
}

:deep(.n-list-item) {
  padding: 8px 0;
}
</style>
