<script setup lang="ts">
/**
 * 个人信息面板组件 Three
 * j前端参考: HomeTop03.vue
 * 
 * 功能说明：
 * 1. 紧凑型横向布局
 * 2. 简化显示用户核心信息
 * 3. 显示实时时间
 * 4. 适合空间有限的场景
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { 
  NCard, NAvatar, NIcon, NTooltip, useMessage 
} from 'naive-ui';
;
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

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
    return props.config?.backgroundColor || 'linear-gradient(135deg, #18a058 0%, #0d7a3d 100%)';
  } else if (style === 2) {
    return `url('${props.config?.backgroundImg}')`;
  }
  return 'linear-gradient(135deg, #18a058 0%, #0d7a3d 100%)';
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

// 更新时间
function updateTime() {
  const now = new Date();
  const hh = now.getHours() < 10 ? '0' + now.getHours() : now.getHours();
  const mm = now.getMinutes() < 10 ? '0' + now.getMinutes() : now.getMinutes();
  currentTime.value = `${hh}:${mm}`;

  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  currentDay.value = `周${weeks[now.getDay()]}`;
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
  window.open('/personnelManagement/personalFiles?id=' + userInfo.value.id, '_blank');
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
  <PanelContainer 
    :title="'个人信息'" 
    icon="i-carbon:user" 
    :loading="loading" 
    @refresh="handleRefresh"
  >
    <div class="user-info-three-panel">
      <div 
        class="user-card-style3"
        :style="{ background: backgroundStyle }"
        @mouseover="handleMouseOver"
        @mouseleave="handleMouseLeave"
      >
        <!-- 顶部操作区域 -->
        <div class="card-header">
          <NTooltip trigger="hover">
            <template #trigger>
              <NIcon 
                :component="QrCodeOutline" 
                class="header-icon" 
                @click="viewQrCode" aria-hidden="true"
              />
            </template>
            我的二维码
          </NTooltip>
          <NTooltip trigger="hover">
            <template #trigger>
              <NIcon 
                v-if="showEditIcon" 
                :component="EditOutline" 
                class="header-icon" 
                @click="editUser" aria-hidden="true"
              />
            </template>
            编辑资料
          </NTooltip>
        </div>

        <!-- 用户信息区域 -->
        <div class="user-content">
          <!-- 头像 -->
          <div class="user-avatar-wrapper">
            <NAvatar
              :src="userInfo.photo"
              :size="65"
              round
              @error="handleAvatarError"
            >
              {{ userInfo.name?.charAt(0) || 'U' }}
            </NAvatar>
          </div>

          <!-- 信息 -->
          <div class="user-info-detail">
            <div class="user-name-row">
              <span class="user-name" :style="{ color: fontColor }">
                {{ userInfo.name }}
              </span>
              <div class="time-badge" :style="{ color: fontColor }">
                <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
                <span>{{ currentTime }}</span>
              </div>
            </div>
            <div class="user-info-row" :style="{ color: fontColor }">
              <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
              <span>{{ userInfo.officeName || '部门' }} - {{ userInfo.positionName || '职位' }}</span>
              <span class="user-day">{{ currentDay }}</span>
            </div>
            <div class="user-company" :style="{ color: fontColor }">
              {{ userInfo.companyName }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.user-info-three-panel {
  width: 100%;
}

.user-card-style3 {
  border-radius: 9px;
  padding: 12px 16px;
  background-size: cover !important;
  min-height: 140px;
  position: relative;
}

.card-header {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 8px;
  height: 20px;
}

.header-icon {
  color: #fff;
  font-size: 16px;
  cursor: pointer;
  transition: opacity 0.2s;
  opacity: 0.7;
}

.header-icon:hover {
  opacity: 1;
}

.user-content {
  display: flex;
  gap: 12px;
}

.user-avatar-wrapper {
  flex-shrink: 0;
}

.user-avatar-wrapper :deep(.n-avatar) {
  border: 2px solid rgba(255, 255, 255, 0.3);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  background: linear-gradient(135deg, #18a058 0%, #0d7a3d 100%);
  color: #fff;
  font-size: 22px;
  font-weight: 600;
}

.user-info-detail {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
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

.time-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  opacity: 0.9;
  padding: 2px 8px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 4px;
}

.user-info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  opacity: 0.9;
}

.user-day {
  margin-left: 12px;
  padding: 2px 8px;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 4px;
  font-size: 12px;
}

.user-company {
  font-size: 13px;
  opacity: 0.85;
}
</style>
