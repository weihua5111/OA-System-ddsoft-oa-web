<script setup lang="ts">
/**
 * 个人信息面板组件 Two
 * j前端参考: HomeTop.vue, HomeTop02.vue
 *
 * 功能说明：
 * 1. 横向布局，展示用户信息
 * 2. 支持快捷操作入口图标
 * 3. 显示实时时间
 * 4. 渐变背景样式
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NIcon, NTooltip, useMessage } from 'naive-ui';
import { QrCodeOutline } from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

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
  positionName?: string;
  office?: string;
  officeName?: string;
  company?: string;
  companyName?: string;
}

// 快捷应用类型
interface QuickApp {
  id: string;
  name: string;
  icon: string;
  url: string;
}

// 状态
const loading = ref(false);
const currentTime = ref('');
const currentDay = ref('');
const timer = ref<number | null>(null);
const showEditIcon = ref(false);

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
const userInfo = ref<UserInfo>({
  id: '1',
  name: '张三',
  photo: '',
  position: '',
  positionName: '高级工程师',
  office: '',
  officeName: '技术部',
  company: '',
  companyName: '科技有限公司'
});

// 快捷应用列表
const quickApps = ref<QuickApp[]>([
  { id: '1', name: '审批', icon: 'i-carbon:task-complete', url: '/workflow/todo' },
  { id: '2', name: '考勤', icon: 'i-carbon:time-clock', url: '/attendance' },
  { id: '3', name: '日程', icon: 'i-carbon:calendar', url: '/schedule' },
  { id: '4', name: '邮件', icon: 'i-carbon:email', url: '/mail' },
  { id: '5', name: '云盘', icon: 'i-carbon:folder-details', url: '/drive' },
  { id: '6', name: '会议', icon: 'i-carbon:calendar', url: '/meeting' }
]);

// 更新时间
function updateTime() {
  const now = new Date();
  const hh = now.getHours() < 10 ? `0${now.getHours()}` : now.getHours();
  const mm = now.getMinutes() < 10 ? `0${now.getMinutes()}` : now.getMinutes();
  const ss = now.getSeconds() < 10 ? `0${now.getSeconds()}` : now.getSeconds();
  currentTime.value = `${hh}:${mm}:${ss}`;

  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  currentDay.value = `星期${weeks[now.getDay()]}`;
}

// 头像错误处理
function handleAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/avatar/default.png';
}

// 刷新
function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    message.success('刷新成功');
    emit('refresh');
  }, 500);
}

// 查看二维码
function viewQrCode() {
  message.info('二维码功能开发中');
}

// 编辑用户信息
function editUser() {
  window.open(`/personnelManagement/personalFiles?id=${userInfo.value.id}`, '_blank');
}

// 跳转到应用
function goToApp(app: QuickApp) {
  window.open(app.url, '_blank');
}

// 鼠标悬停
function handleMouseOver() {
  showEditIcon.value = true;
}

function handleMouseLeave() {
  showEditIcon.value = false;
}

// 加载用户信息
async function loadUserInfo() {
  loading.value = true;
  try {
    // const res = await userApi.getUserInfo();
    // userInfo.value = res.data;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  updateTime();
  timer.value = window.setInterval(updateTime, 1000);
  loadUserInfo();
});

onBeforeUnmount(() => {
  if (timer.value) {
    clearInterval(timer.value);
  }
});
</script>

<template>
  <PanelContainer title="个人信息" icon="i-carbon:user" :loading="loading" @refresh="handleRefresh">
    <div class="user-info-two-panel">
      <div
        class="user-card-style2"
        :style="{ background: backgroundStyle }"
        @mouseover="handleMouseOver"
        @mouseleave="handleMouseLeave"
      >
        <!-- 顶部操作区域 -->
        <div class="card-header">
          <NIcon :component="QrCodeOutline" class="header-icon" aria-hidden="true" @click="viewQrCode" />
          <NIcon
            v-if="showEditIcon"
            :component="EditOutline"
            class="header-icon edit-icon"
            aria-hidden="true"
            @click="editUser"
          />
        </div>

        <!-- 用户信息区域 -->
        <div class="user-content">
          <!-- 头像 -->
          <div class="user-avatar-wrapper">
            <NAvatar :src="userInfo.photo" :size="81" round @error="handleAvatarError">
              {{ userInfo.name?.charAt(0) || 'U' }}
            </NAvatar>
          </div>

          <!-- 信息 -->
          <div class="user-info-detail">
            <div class="user-name-row">
              <span class="user-name" :style="{ color: fontColor }">
                {{ userInfo.name }}
              </span>
              <span class="user-time" :style="{ color: fontColor }">
                {{ currentTime }}
              </span>
            </div>
            <div class="user-info-row" :style="{ color: fontColor }">
              <span>{{ userInfo.officeName || '部门' }}</span>
              <span v-if="userInfo.positionName">- {{ userInfo.positionName }}</span>
              <span class="user-day">{{ currentDay }}</span>
            </div>
            <div class="user-company" :style="{ color: fontColor }">
              {{ userInfo.companyName }}
            </div>
          </div>
        </div>

        <!-- 快捷应用入口 -->
        <div class="quick-apps">
          <div
            v-for="app in quickApps"
            :key="app.id"
            class="app-icon"
            :title="app.name"
            role="button"
            tabindex="0"
            @click="goToApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div :class="app.icon" class="app-icon-inner"></div>
          </div>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.user-info-two-panel {
  width: 100%;
}

.user-card-style2 {
  border-radius: 9px;
  padding: 12px 16px;
  background-size: cover !important;
  min-height: 180px;
  position: relative;
}

.card-header {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 4px;
}

.header-icon {
  color: #fff;
  font-size: 18px;
  cursor: pointer;
  transition: opacity 0.2s;
  opacity: 0.8;
}

.header-icon:hover {
  opacity: 1;
}

.edit-icon {
  position: absolute;
  right: 16px;
}

.user-content {
  display: flex;
  gap: 17px;
  padding-bottom: 12px;
}

.user-avatar-wrapper {
  flex-shrink: 0;
}

.user-avatar-wrapper :deep(.n-avatar) {
  border: 2px solid rgba(255, 255, 255, 0.3);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 28px;
  font-weight: 600;
}

.user-info-detail {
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

.user-name {
  font-size: 18px;
  font-weight: 600;
}

.user-time {
  font-size: 14px;
  opacity: 0.9;
}

.user-info-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-day {
  margin-left: 16px;
  letter-spacing: 2px;
}

.user-company {
  font-size: 14px;
  opacity: 0.9;
}

.quick-apps {
  min-height: 15px;
  display: flex;
  gap: 8px;
}

.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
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
}

.app-icon:hover {
  background: rgba(255, 255, 255, 0.35);
  transform: scale(1.1);
}

.app-icon-inner {
  font-size: 18px;
  color: #fff;
}
</style>
