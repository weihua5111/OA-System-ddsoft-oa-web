<script setup lang="ts">
/**
 * 用户信息面板组件
 * 支持三种样式：styleOne(横向)、styleTwo(带待办统计)、styleThree(紧凑型)
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NProgress,
  NSpace,
  NTag,
  NTooltip,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { CreateOutline, QrCodeOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import PanelContainer from '../../components/PanelContainer.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({})
});
const emit = defineEmits<{
  (e: 'refresh'): void;
}>();
const message = useMessage();
const authStore = useAuthStore();

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

// 用户信息类型
interface UserInfo {
  id: string;
  name: string;
  photo?: string;
  position?: string;
  office?: string;
  company?: string;
}

// 样式类型
type UserInfoStyle = 'styleOne' | 'styleTwo' | 'styleThree';

// 状态
const loading = ref(false);
const currentTime = ref('');
const currentDay = ref('');
const timer = ref<number | null>(null);
const showEdit = ref(false);
const showQrCode = ref(false);
const qrCodeUrl = ref('');

// 背景样式
const backgroundStyle = computed(() => {
  const style = props.config?.backgroundType || 1;
  if (style === 1) {
    return props.config?.backgroundColor || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
  } else if (style === 2) {
    return `url('${props.config?.backgroundImg}')`;
  }
  return 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
});

// 字体颜色
const fontColor = computed(() => props.config?.fontColor || '#fff');

// 用户信息
// 登录用户类型未声明 position/companyName（历史后端字段），在视图内做精确交叉扩展
const userInfo = computed<UserInfo>(() => {
  const user = authStore.userInfo.user as
    | (NonNullable<typeof authStore.userInfo.user> & { position?: string; companyName?: string })
    | null
    | undefined;
  return {
    id: String(user?.userId ?? '1'),
    name: user?.nickName || user?.userName || '管理员',
    photo: user?.avatar || '',
    position: user?.position || '高级工程师',
    office: user?.deptName || '技术部',
    company: user?.companyName || 'FunNow科技'
  };
});

// 快捷应用
const appList = ref([
  { id: 1, name: '审批', icon: '/icons/approve.svg', url: '/workflow/todo' },
  { id: 2, name: '考勤', icon: '/icons/attendance.svg', url: '/attendance' },
  { id: 3, name: '日程', icon: '/icons/calendar.svg', url: '/calendar' },
  { id: 4, name: '邮件', icon: '/icons/mail.svg', url: '/mail' },
  { id: 5, name: '云盘', icon: '/icons/drive.svg', url: '/drive' },
  { id: 6, name: '会议', icon: '/icons/meeting.svg', url: '/meeting-center/dashboard' },
  { id: 7, name: '报表', icon: '/icons/report.svg', url: '/report' },
  { id: 8, name: '通讯录', icon: '/icons/contact.svg', url: '/contact' }
]);

// 流程统计数据 (用于styleTwo)
const flowStats = ref({
  daiBan: 12,
  daiYue: 5,
  yiBan: 28
});

// 背景样式类型
const currentStyle = computed<UserInfoStyle>(() => {
  return (props.config?.style as UserInfoStyle) || 'styleOne';
});

// 方法
function updateTime() {
  const now = new Date();
  const hh = now.getHours() < 10 ? `0${now.getHours()}` : now.getHours();
  const mm = now.getMinutes() < 10 ? `0${now.getMinutes()}` : now.getMinutes();
  const ss = now.getSeconds() < 10 ? `0${now.getSeconds()}` : now.getSeconds();
  currentTime.value = `${hh}:${mm}:${ss}`;

  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  currentDay.value = `星期${weeks[now.getDay()]}`;
}

function handleAvatarUpload(options: { file: UploadFileInfo }) {
  const { file } = options;
  if (file.file) {
    const formData = new FormData();
    formData.append('file', file.file as any);
    formData.append('userId', userInfo.value.id);

    // 模拟上传
    setTimeout(() => {
      message.success('头像上传成功');
      emit('refresh');
    }, 1000);
  }
  return false;
}

function viewQrCode() {
  // 模拟获取二维码
  qrCodeUrl.value = `/api/qrcode/${userInfo.value.id}`;
  showQrCode.value = true;
}

function editUser() {
  window.open(`/personnelManagement/personalFiles?id=${userInfo.value.id}`, '_blank');
}

function goToApp(app: { url: string }) {
  window.open(app.url, '_blank');
}

function goToFlow(key: number) {
  const routes: Record<number, string> = {
    1: '/workflow/todo',
    2: '/workflow/done',
    4: '/workflow/reading'
  };
  window.open(routes[key] || '/workflow/todo', '_blank');
}

function handleMouseOver() {
  showEdit.value = true;
}

function handleMouseLeave() {
  showEdit.value = false;
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    message.success('刷新成功');
    emit('refresh');
  }, 500);
}

onMounted(() => {
  updateTime();
  timer.value = window.setInterval(updateTime, 1000);
});

onBeforeUnmount(() => {
  if (timer.value) {
    clearInterval(timer.value);
  }
});
</script>

<template>
  <PanelContainer title="用户信息" icon="i-carbon:user" :loading="loading" @refresh="handleRefresh">
    <div class="user-info-panel">
      <!-- Style One - 横向布局 -->
      <div
        v-if="currentStyle === 'styleOne'"
        class="user-info-style1"
        :style="{ background: backgroundStyle }"
        @mouseover="handleMouseOver"
        @mouseleave="handleMouseLeave"
      >
        <div class="style1-header">
          <NIcon :component="QrCodeOutline" class="header-icon" aria-hidden="true" @click="viewQrCode" />
          <NIcon
            v-if="showEdit"
            :component="CreateOutline"
            class="header-icon edit-icon"
            aria-hidden="true"
            @click="editUser"
          />
        </div>
        <div class="style1-content">
          <div class="style1-left">
            <NUpload :show-file-list="false" :custom-request="handleAvatarUpload" accept="image/*">
              <div class="avatar-wrapper">
                <NAvatar :size="78" :src="userInfo.photo" round class="user-avatar" />
              </div>
            </NUpload>
          </div>
          <div class="style1-right">
            <div class="user-name-row">
              <span class="user-name" :style="{ color: fontColor }">{{ userInfo.name }}</span>
              <span class="user-time" :style="{ color: fontColor }">{{ currentTime }}</span>
            </div>
            <div class="user-info-row" :style="{ color: fontColor }">
              <span>{{ userInfo.office }}</span>
              <span v-if="userInfo.position">- {{ userInfo.position }}</span>
              <span class="user-day">{{ currentDay }}</span>
            </div>
            <div class="user-company" :style="{ color: fontColor }">
              {{ userInfo.company }}
            </div>
          </div>
        </div>
        <div class="style1-apps">
          <div
            v-for="app in appList"
            :key="app.id"
            class="app-icon"
            :title="app.name"
            role="button"
            tabindex="0"
            @click="goToApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <img v-if="app.icon" :src="app.icon" :alt="app.name" />
            <span v-else class="app-placeholder">{{ app.name[0] }}</span>
          </div>
        </div>
      </div>

      <!-- Style Two - 带待办统计 -->
      <div
        v-else-if="currentStyle === 'styleTwo'"
        class="user-info-style2"
        :style="{ background: backgroundStyle }"
        @mouseover="handleMouseOver"
        @mouseleave="handleMouseLeave"
      >
        <div class="style2-header">
          <NIcon :component="QrCodeOutline" class="header-icon" aria-hidden="true" @click="viewQrCode" />
          <span class="edit-wrapper">
            <NIcon
              v-if="showEdit"
              :component="CreateOutline"
              class="header-icon edit-icon"
              aria-hidden="true"
              @click="editUser"
            />
          </span>
        </div>
        <div class="style2-content">
          <div class="style2-left">
            <NUpload :show-file-list="false" :custom-request="handleAvatarUpload" accept="image/*">
              <div class="avatar-wrapper">
                <NAvatar :size="81" :src="userInfo.photo" round class="user-avatar" />
              </div>
            </NUpload>
          </div>
          <div class="style2-right">
            <div class="user-name-row">
              <span class="user-name" :style="{ color: fontColor }">{{ userInfo.name }}</span>
              <span class="user-time" :style="{ color: fontColor }">{{ currentTime }}</span>
            </div>
            <div class="user-info-row" :style="{ color: fontColor }">
              <span>{{ userInfo.office }} - {{ userInfo.position }}</span>
              <span class="user-day">{{ currentDay }}</span>
            </div>
            <div class="user-company" :style="{ color: fontColor }">
              {{ userInfo.company }}
            </div>
          </div>
        </div>
        <div class="style2-apps">
          <div
            v-for="app in appList"
            :key="app.id"
            class="app-icon"
            :title="app.name"
            role="button"
            tabindex="0"
            @click="goToApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <img v-if="app.icon" :src="app.icon" :alt="app.name" />
            <span v-else class="app-placeholder">{{ app.name[0] }}</span>
          </div>
        </div>

        <!-- 待办统计 -->
        <div class="flow-stats">
          <div
            class="stat-item"
            role="button"
            tabindex="0"
            @click="goToFlow(1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="stat-value" style="color: #3aa0ff">{{ flowStats.daiBan }}</span>
            <span class="stat-label">待办工作</span>
          </div>
          <div
            class="stat-item"
            role="button"
            tabindex="0"
            @click="goToFlow(4)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="stat-value" style="color: #36cbcb">{{ flowStats.daiYue }}</span>
            <span class="stat-label">待阅工作</span>
          </div>
          <div
            class="stat-item"
            role="button"
            tabindex="0"
            @click="goToFlow(2)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="stat-value" style="color: #4ecb73">{{ flowStats.yiBan }}</span>
            <span class="stat-label">已办工作</span>
          </div>
        </div>
        <div class="mini-pie-wrapper">
          <svg viewBox="0 0 100 100" class="mini-pie-chart">
            <circle
              cx="50"
              cy="50"
              r="30"
              fill="none"
              stroke="#3aa0ff"
              stroke-width="15"
              :stroke-dasharray="`${(flowStats.daiBan / (flowStats.daiBan + flowStats.daiYue + flowStats.yiBan)) * 188.5} 188.5`"
              stroke-dashoffset="0"
            />
            <circle
              cx="50"
              cy="50"
              r="30"
              fill="none"
              stroke="#4ecb73"
              stroke-width="15"
              :stroke-dasharray="`${(flowStats.yiBan / (flowStats.daiBan + flowStats.daiYue + flowStats.yiBan)) * 188.5} 188.5`"
              :stroke-dashoffset="`-${(flowStats.daiBan / (flowStats.daiBan + flowStats.daiYue + flowStats.yiBan)) * 188.5}`"
            />
            <circle
              cx="50"
              cy="50"
              r="30"
              fill="none"
              stroke="#36cbcb"
              stroke-width="15"
              :stroke-dasharray="`${(flowStats.daiYue / (flowStats.daiBan + flowStats.daiYue + flowStats.yiBan)) * 188.5} 188.5`"
              :stroke-dashoffset="`-${((flowStats.daiBan + flowStats.yiBan) / (flowStats.daiBan + flowStats.daiYue + flowStats.yiBan)) * 188.5}`"
            />
          </svg>
        </div>
      </div>

      <!-- Style Three - 紧凑型 -->
      <div
        v-else
        class="user-info-style3"
        :style="{ background: backgroundStyle }"
        @mouseover="handleMouseOver"
        @mouseleave="handleMouseLeave"
      >
        <div class="style3-header">
          <NIcon :component="QrCodeOutline" class="header-icon" aria-hidden="true" @click="viewQrCode" />
          <NIcon
            v-if="showEdit"
            :component="CreateOutline"
            class="header-icon edit-icon"
            aria-hidden="true"
            @click="editUser"
          />
        </div>
        <div class="style3-content">
          <div class="style3-left">
            <NUpload :show-file-list="false" :custom-request="handleAvatarUpload" accept="image/*">
              <div class="avatar-wrapper">
                <NAvatar :size="65" :src="userInfo.photo" round class="user-avatar" />
              </div>
            </NUpload>
          </div>
          <div class="style3-right">
            <div class="user-name-row">
              <span class="user-name" :style="{ color: fontColor }">{{ userInfo.name }}</span>
              <span class="user-time" :style="{ color: fontColor }">{{ currentTime }}</span>
            </div>
            <div class="user-info-row" :style="{ color: fontColor }">
              <span>{{ userInfo.office }} - {{ userInfo.position }}</span>
              <span class="user-day">{{ currentDay }}</span>
            </div>
            <div class="user-company" :style="{ color: fontColor }">
              {{ userInfo.company }}
            </div>
          </div>
        </div>
      </div>

      <!-- 二维码预览弹窗 -->
      <NImage v-if="qrCodeUrl" :src="qrCodeUrl" width="200" preview :show-toolbar="false" class="qrcode-preview" />
    </div>
  </PanelContainer>
</template>

<style scoped>
.user-info-panel {
  width: 100%;
}

/* 通用样式 */
.header-icon {
  color: #fff;
  font-size: 18px;
  cursor: pointer;
  transition: opacity 0.2s;
}

.edit-icon {
  position: absolute;
  right: 16px;
}

.avatar-wrapper {
  cursor: pointer;
}

.user-avatar {
  border: 2px solid rgba(255, 255, 255, 0.3);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.user-name {
  font-size: 18px;
  font-weight: 600;
}

.user-time {
  font-size: 14px;
  opacity: 0.9;
}

.user-day {
  margin-left: 16px;
  letter-spacing: 2px;
}

.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.2);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  margin-right: 10px;
}

.app-icon:hover {
  background: rgba(255, 255, 255, 0.3);
  transform: scale(1.1);
}

.app-icon img {
  width: 22px;
  height: 22px;
}

.app-placeholder {
  font-size: 12px;
  color: #fff;
}

/* Style One */
.user-info-style1 {
  border-radius: 9px;
  padding: 12px 16px;
  background-size: cover !important;
  min-height: 180px;
}

.style1-header {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 8px;
}

.style1-content {
  display: flex;
  gap: 17px;
  margin-bottom: 18px;
}

.style1-left {
  flex-shrink: 0;
}

.style1-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: #fff;
}

.user-name-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.user-info-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-company {
  font-size: 14px;
  opacity: 0.9;
}

.style1-apps {
  min-height: 15px;
}

/* Style Two */
.user-info-style2 {
  border-radius: 9px 9px 0 0;
  padding: 12px 16px 0;
  background-size: cover !important;
  min-height: 180px;
  position: relative;
}

.style2-header {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 4px;
}

.edit-wrapper {
  position: relative;
  width: 20px;
  height: 20px;
}

.style2-content {
  display: flex;
  gap: 17px;
  padding-bottom: 12px;
}

.style2-left {
  flex-shrink: 0;
}

.style2-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: #fff;
}

.style2-apps {
  min-height: 15px;
  padding-bottom: 12px;
}

.flow-stats {
  display: flex;
  justify-content: space-around;
  background: rgb(var(--container-bg-color));
  border-radius: 9px;
  padding: 15px;
  cursor: pointer;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 35px;
}

.stat-label {
  font-size: 14px;
  color: rgba(31, 31, 31, 1);
}

.mini-pie-wrapper {
  position: absolute;
  bottom: 70px;
  right: 20px;
  width: 60px;
  height: 60px;
}

.mini-pie-chart {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

/* Style Three */
.user-info-style3 {
  border-radius: 9px;
  padding: 12px 16px;
  background-size: cover !important;
  min-height: 140px;
}

.style3-header {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 8px;
}

.style3-content {
  display: flex;
  gap: 12px;
}

.style3-left {
  flex-shrink: 0;
}

.style3-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: #fff;
}

.qrcode-preview {
  display: none;
}
</style>
