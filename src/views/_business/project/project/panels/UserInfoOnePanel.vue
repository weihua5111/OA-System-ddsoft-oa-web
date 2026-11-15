<script setup lang="ts">
/**
 * 个人信息面板组件 One
 * j前端参考: PersonalDetails.vue
 *
 * 功能说明：
 * 1. 展示用户头像、姓名、职位、部门信息
 * 2. 支持未读消息徽章显示
 * 3. 简洁卡片风格布局
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NSpin, useMessage } from 'naive-ui';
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

// 状态
const loading = ref(false);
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
const unreadCount = ref(5);

// 头像错误处理
function handleAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/avatar/default.png';
}

// 刷新数据
function handleRefresh() {
  loading.value = true;
  // 模拟加载
  setTimeout(() => {
    loading.value = false;
    message.success('刷新成功');
    emit('refresh');
  }, 500);
}

// 加载用户信息
async function loadUserInfo() {
  loading.value = true;
  try {
    // 模拟从API获取数据
    // const res = await userApi.getUserInfo();
    // userInfo.value = res.data;
  } finally {
    loading.value = false;
  }
}

// 加载未读消息数
async function loadUnreadCount() {
  try {
    // 模拟从API获取
    // const res = await messageApi.getUnreadCount();
    // unreadCount.value = res.data.count;
  } catch (error) {
    console.error('获取未读消息数失败', error);
  }
}

onMounted(() => {
  loadUserInfo();
  loadUnreadCount();
});
</script>

<template>
  <PanelContainer title="个人信息" icon="i-carbon:user" :loading="loading" @refresh="handleRefresh">
    <div class="user-info-one-panel">
      <NCard :bordered="false" :body-style="{ padding: '20px' }">
        <div class="user-card">
          <!-- 用户信息区域 -->
          <div class="user-main">
            <!-- 头像区域 -->
            <div class="avatar-section">
              <NBadge :value="unreadCount" :max="99" :show="unreadCount > 0">
                <NAvatar :src="userInfo.photo" :size="72" round @error="handleAvatarError">
                  {{ userInfo.name?.charAt(0) || 'U' }}
                </NAvatar>
              </NBadge>
            </div>

            <!-- 信息区域 -->
            <div class="info-section">
              <div class="user-name">{{ userInfo.name || '未登录' }}</div>
              <div v-if="userInfo.positionName" class="user-position">
                {{ userInfo.positionName }}
              </div>
              <div v-if="userInfo.companyName || userInfo.officeName" class="user-department">
                {{ userInfo.companyName }}{{ userInfo.companyName && userInfo.officeName ? ' - ' : ''
                }}{{ userInfo.officeName }}
              </div>
            </div>
          </div>
        </div>
      </NCard>
    </div>
  </PanelContainer>
</template>

<style scoped>
.user-info-one-panel {
  width: 100%;
}

.user-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.user-main {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.avatar-section {
  position: relative;
}

.info-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.user-name {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.user-position {
  font-size: 14px;
  color: var(--text-2);
}

.user-department {
  font-size: 13px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-avatar) {
  border: 2px solid var(--line-color);
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 24px;
  font-weight: 600;
}

:deep(.n-badge) {
  cursor: pointer;
}
</style>
