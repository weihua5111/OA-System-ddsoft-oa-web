<script setup lang="ts">
/**
 * 会议详情页面
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NButton,
  NIcon,
  NSpace,
  NTag,
  NTabs,
  NTabPane,
  NDataTable,
  NList,
  NListItem,
  NAvatar,
  NEmpty,
  NSpin,
  NGrid,
  NGi,
  useMessage,
  NPopconfirm,
  NDescriptions,
  NDescriptionsItem
} from 'naive-ui';
;
import type { DataTableColumns } from 'naive-ui';
// 修复：显式使用 .vue 默认导入，避免目录级别导入在当前 Vite 配置下解析失败
import MeetingMinutesModal from '../minutes/index.vue';
// 修复：显式使用 .vue 默认导入，避免目录级别导入在当前 Vite 配置下解析失败
import MeetingSignupModal from '../signup/index.vue';
// 修复：显式使用 .vue 默认导入，避免目录级别导入在当前 Vite 配置下解析失败
import MeetingLogModal from './components/MeetingLogModal.vue';
// 修复：显式使用 .vue 默认导入，避免目录级别导入在当前 Vite 配置下解析失败
import MeetingShareModal from '../share/ShareMeeting.vue';
import type { MeetingDetail, MeetingPerson, MeetingDept, MeetingAgenda, MeetingMinutes } from '../types';
import {
  fetchMeetingDetail,
  fetchMeetingPerson,
  fetchMeetingDept,
  fetchMeetingDeptPerson,
  fetchMeetingAgenda,
  fetchMeetingMinutes,
  meetingSignIn,
  deleteMeeting
} from '../api';

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 会议详情 */
const meetingDetail = ref<MeetingDetail | null>(null);

/** 参与人列表 */
const personList = ref<MeetingPerson[]>([]);

/** 部门列表 */
const deptList = ref<MeetingDept[]>([]);

/** 部门人员列表 */
const deptPersonList = ref<any[]>([]);

/** 议程列表 */
const agendaList = ref<MeetingAgenda[]>([]);

/** 纪要列表 */
const minutesList = ref<MeetingMinutes[]>([]);

/** Tab页签 */
const activeTab = ref('agenda');

/** Tab配置 */
const tabList = [
  { key: 'agenda', tab: '会议议题' },
  { key: 'person', tab: '参与人' },
  { key: 'dept', tab: '参与单位' },
  { key: 'signup', tab: '单位报名' },
  { key: 'signin', tab: '签到列表' },
  { key: 'minutes', tab: '会议纪要' },
  { key: 'file', tab: '附件' }
];

/** 当前用户ID（TODO: 从用户信息获取） */
const currentUserId = 1;

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    '未开始': 'default',
    '即将开始': 'warning',
    '进行中': 'info',
    '已完成': 'success'
  };
  return map[status || ''] || 'default';
}

/** 获取状态颜色 */
function getStatusColor(status?: string): string {
  const map: Record<string, string> = {
    '未开始': '#8c8c8c',
    '即将开始': '#FF685E',
    '进行中': '#1890FF',
    '已完成': '#52C41A'
  };
  return map[status || ''] || '#8c8c8c';
}

/** 议程表格列 */
const agendaColumns: DataTableColumns<MeetingAgenda> = [
  { title: '序号', key: 'sort', width: 60 },
  { title: '议题名称', key: 'title', ellipsis: { tooltip: true } },
  { title: '汇报部门', key: 'reportDept.name', width: 120 },
  { title: '汇报人', key: 'reportUser.name', width: 100 }
];

/** 参与人表格列 */
const personColumns: DataTableColumns<MeetingPerson> = [
  { title: '姓名', key: 'user.name', width: 100 },
  { title: '部门', key: 'user.officeName', width: 150 },
  { title: '职位', key: 'user.positionName', width: 100 },
  { title: '联系方式', key: 'user.mobile', width: 120 },
  { title: '签到状态', key: 'signFlag', width: 100 }
];

/** 部门表格列 */
const deptColumns: DataTableColumns<MeetingDept> = [
  { title: '部门名称', key: 'dept.name', width: 200 },
  { title: '报名人数', key: 'joinCount', width: 100 },
  { title: '请假人数', key: 'leaveCount', width: 100 },
  { title: '备注', key: 'memo', ellipsis: { tooltip: true } }
];

/** 是否显示纪要弹窗 */
const showMinutesModal = ref(false);

/** 是否显示报名弹窗 */
const showSignupModal = ref(false);

/** 是否显示日志弹窗 */
const showLogModal = ref(false);

/** 是否显示分享弹窗 */
const showShareModal = ref(false);

/** 加载会议详情 */
async function loadMeetingDetail() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  loading.value = true;

  try {
    const res = await fetchMeetingDetail(meetingId);
    if (res?.code === '0' || res?.code === 0) {
      meetingDetail.value = res.data;
    }
  } catch (error) {
    console.error('加载会议详情失败:', error);
    message.error('加载会议详情失败');
  } finally {
    loading.value = false;
  }
}

/** 加载参与人 */
async function loadPersonList() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  try {
    const res = await fetchMeetingPerson(meetingId);
    if (res?.code === '0' || res?.code === 0) {
      personList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载参与人失败:', error);
  }
}

/** 加载部门 */
async function loadDeptList() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  try {
    const res = await fetchMeetingDept(meetingId);
    if (res?.code === '0' || res?.code === 0) {
      deptList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载部门失败:', error);
  }
}

/** 加载议程 */
async function loadAgendaList() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  try {
    const res = await fetchMeetingAgenda(meetingId);
    if (res?.code === '0' || res?.code === 0) {
      agendaList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载议程失败:', error);
  }
}

/** 加载纪要 */
async function loadMinutesList() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  try {
    const res = await fetchMeetingMinutes(meetingId);
    if (res?.code === '0' || res?.code === 0) {
      minutesList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载纪要失败:', error);
  }
}

/** 签到 */
async function handleSignIn() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  try {
    await meetingSignIn(meetingId);
    message.success('签到成功');
    await loadMeetingDetail();
  } catch (error) {
    console.error('签到失败:', error);
    message.error('签到失败');
  }
}

/** 删除会议 */
async function handleDelete() {
  const meetingId = route.query.id as string;
  if (!meetingId) return;

  try {
    await deleteMeeting(meetingId);
    message.success('删除成功');
    router.back();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 返回 */
function handleBack() {
  router.back();
}

/** 判断是否显示按钮 */
function canShow(type: string): boolean {
  const meeting = meetingDetail.value;
  if (!meeting) return false;

  switch (type) {
    case 'minutes':
      return meeting.logUser?.id === currentUserId && minutesList.value.length === 0;
    case 'signup':
      return new Date(meeting.deadline || '') > new Date();
    case 'signin':
      return new Date(meeting.endDate || '') > new Date();
    case 'edit':
      return meeting.createBy?.id === currentUserId;
    case 'delete':
      return meeting.createBy?.id === currentUserId;
    default:
      return false;
  }
}

/** 获取签到列表 */
const signinList = computed(() =>
  personList.value.filter(p => p.signFlag === '1')
);

/** 获取已报名列表 */
const signupList = computed(() =>
  personList.value.filter(p => p.joinFlag === '1')
);

onMounted(async () => {
  await Promise.all([
    loadMeetingDetail(),
    loadPersonList(),
    loadDeptList(),
    loadAgendaList(),
    loadMinutesList()
  ]);
});
</script>

<template>
  <div class="meeting-detail-page">
    <NSpin :show="loading">
      <!-- 顶部操作栏 -->
      <NCard :bordered="false" class="toolbar-card">
        <div class="toolbar">
          <NSpace>
            <NButton quaternary @click="handleBack">
              <template #icon>
                <NIcon :component="ArrowBackOutline" aria-hidden="true" />
              </template>
              返回
            </NButton>
          </NSpace>

          <NSpace>
            <NButton @click="showLogModal = true">日志</NButton>
            <NButton @click="showShareModal = true">分享</NButton>
            <NButton v-if="canShow('minutes')" type="primary" @click="showMinutesModal = true">
              纪要
            </NButton>
            <NButton v-if="canShow('signin')" type="primary" @click="handleSignIn">
              {{ meetingDetail?.signFlag === '1' ? '已签到' : '签到' }}
            </NButton>
            <NButton v-if="canShow('signup')" type="primary" @click="showSignupModal = true">
              {{ meetingDetail?.joinFlag === '1' ? '已报名' : '报名' }}
            </NButton>
            <NPopconfirm @positive-click="handleDelete">
              <template #trigger>
                <NButton v-if="canShow('delete')" type="error">删除</NButton>
              </template>
              确定要删除该会议吗？
            </NPopconfirm>
          </NSpace>
        </div>
      </NCard>

      <!-- 会议信息卡片 -->
      <NCard :bordered="false" class="info-card">
        <div class="meeting-title">{{ meetingDetail?.title }}</div>

        <NGrid :cols="4" :x-gap="16" :y-gap="12">
          <NGi>
            <div class="info-item">
              <span class="label">会议状态：</span>
              <NTag :type="getStatusType(meetingDetail?.status)" size="small">
                {{ meetingDetail?.status }}
              </NTag>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">会议类型：</span>
              <span>{{ meetingDetail?.typeName || meetingDetail?.type }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">开始时间：</span>
              <span>{{ meetingDetail?.beginDate }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">结束时间：</span>
              <span>{{ meetingDetail?.endDate }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">报名截止：</span>
              <span>{{ meetingDetail?.deadline }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">会议室：</span>
              <span>{{ meetingDetail?.room?.name }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">主持人：</span>
              <span>{{ meetingDetail?.hostUser?.name }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="info-item">
              <span class="label">记录人：</span>
              <span>{{ meetingDetail?.logUser?.name }}</span>
            </div>
          </NGi>
        </NGrid>

        <div class="meeting-content">
          <div class="content-label">会议内容：</div>
          <div class="content-body" v-html="meetingDetail?.content"></div>
        </div>
      </NCard>

      <!-- Tab区域 -->
      <NCard :bordered="false" class="tab-card">
        <NTabs v-model:value="activeTab" type="line">
          <NTabPane
            v-for="tab in tabList"
            :key="tab.key"
            :name="tab.key"
            :tab="tab.tab"
          >
            <!-- 议程列表 -->
            <NDataTable
              v-if="tab.key === 'agenda'"
              :columns="agendaColumns"
              :data="agendaList"
              :pagination="false"
            />

            <!-- 参与人列表 -->
            <NDataTable
              v-else-if="tab.key === 'person'"
              :columns="personColumns"
              :data="personList"
              :pagination="false"
            />

            <!-- 部门列表 -->
            <NDataTable
              v-else-if="tab.key === 'dept'"
              :columns="deptColumns"
              :data="deptList"
              :pagination="false"
            />

            <!-- 单位报名 -->
            <NDataTable
              v-else-if="tab.key === 'signup'"
              :columns="deptColumns"
              :data="deptList.filter(d => d.joinCount > 0)"
              :pagination="false"
            />

            <!-- 签到列表 -->
            <NDataTable
              v-else-if="tab.key === 'signin'"
              :columns="personColumns"
              :data="signinList"
              :pagination="false"
            />

            <!-- 会议纪要 -->
            <div v-else-if="tab.key === 'minutes'">
              <NEmpty v-if="minutesList.length === 0" description="暂无会议纪要" />
              <NList v-else>
                <NListItem v-for="item in minutesList" :key="item.id">
                  <div class="minutes-item">
                    <span class="minutes-title">{{ item.title || '会议纪要' }}</span>
                    <span class="minutes-info">
                      记录人：{{ item.createBy?.name }} |
                      时间：{{ item.createDate }}
                    </span>
                  </div>
                </NListItem>
              </NList>
            </div>

            <!-- 附件列表 -->
            <NList v-else-if="tab.key === 'file'">
              <NEmpty v-if="!meetingDetail?.dataFileList?.length" description="暂无附件" />
              <NListItem v-else v-for="file in meetingDetail?.dataFileList" :key="file.id">
                <a :href="file.filePath" target="_blank">{{ file.fileName }}</a>
              </NListItem>
            </NList>
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>

    <!-- 纪要弹窗 -->
    <MeetingMinutesModal
      v-model:visible="showMinutesModal"
      :meeting-id="route.query.id as string"
      @success="loadMinutesList"
    />

    <!-- 报名弹窗 -->
    <MeetingSignupModal
      v-model:visible="showSignupModal"
      :meeting-id="route.query.id as string"
    />

    <!-- 日志弹窗 -->
    <MeetingLogModal
      v-model:visible="showLogModal"
      :meeting-id="route.query.id as string"
    />

    <!-- 分享弹窗 -->
    <MeetingShareModal
      v-model:visible="showShareModal"
      :meeting-id="route.query.id as string"
    />
  </div>
</template>

<style scoped lang="scss">
.meeting-detail-page {
  padding: 16px;
  min-height: 100%;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.info-card {
  margin-bottom: 16px;
  border-radius: 8px;

  .meeting-title {
    text-align: center;
    font-size: 20px;
    font-weight: bold;
    color: #0376f6;
    margin-bottom: 16px;
  }

  .info-item {
    display: flex;
    align-items: center;
    gap: 8px;

    .label {
      color: #666;
    }
  }

  .meeting-content {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px dashed #e8e8e8;

    .content-label {
      font-weight: 600;
      margin-bottom: 8px;
    }

    .content-body {
      padding: 12px;
      background: var(--hover-bg-color);
      border-radius: 4px;
      min-height: 100px;
    }
  }
}

.tab-card {
  border-radius: 8px;
}

.minutes-item {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .minutes-title {
    font-weight: 600;
    color: #333;
  }

  .minutes-info {
    font-size: 12px;
    color: #999;
  }
}
</style>
