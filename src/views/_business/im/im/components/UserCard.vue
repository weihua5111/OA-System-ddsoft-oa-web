<script setup lang="ts">
/**
 * FlowEngine IM 用户信息卡片组件
 * 用于会话列表好友头像悬浮时显示用户基本信息
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDivider, NImage, NSpin } from 'naive-ui';
import { request } from '@/service/request';
// IM模块样式 - 与j前端 userInfo.vue 100% 对齐
import '../styles/im-module.scss';
import { resolveImAvatarUrl } from '../utils/media-url';

interface Props {
  /** 用户ID */
  userId: string | number;
  /** 是否显示发消息按钮 */
  showChatButton?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showChatButton: true
});

const emit = defineEmits<{
  (e: 'chat', userInfo: any): void;
}>();

// ========== 响应式数据 ==========

/** 用户详情 */
const userInfo = ref<any>(null);

/** 加载状态 */
const loading = ref(false);

// ========== 计算属性 ==========

/** 头像URL */
const avatarUrl = computed(() => {
  const avatar = userInfo.value?.photo || userInfo.value?.avatar || '';
  if (!avatar) return '/image/touxiang.svg';
  return resolveImAvatarUrl(avatar);
});

/** 在线状态文本 */
const onlineStatusText = computed(() => {
  const status = userInfo.value?.status;
  if (status === 'online' || status === '1') return '在线';
  return '离线';
});

/** 是否在线 */
const isOnline = computed(() => {
  const status = userInfo.value?.status;
  return status === 'online' || status === '1';
});

// ========== API 请求 ==========

/** 获取用户详情 */
async function fetchUserDetail() {
  if (!props.userId) return;

  loading.value = true;
  try {
    // 20260807-修正错位 URL：/system/user/detail 受数据权限限制且 IM 场景取不到人，
    // 迁移到 V2：GET /fe/im/session/userInfo?userId（IM 场景拉取对端资料）。
    const res = await request({
      url: '/fe/im/session/userInfo',
      method: 'get',
      params: { userId: props.userId }
    });

    if (res?.code === 0 || res?.code === '0') {
      userInfo.value = res.data;
    } else {
      userInfo.value = null;
    }
  } catch {
    userInfo.value = null;
  } finally {
    loading.value = false;
  }
}

// ========== 事件处理 ==========

/** 头像加载失败 */
function handleAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/image/touxiang.svg';
}

/** 发消息 */
function handleChat() {
  emit('chat', userInfo.value);
}

// ========== 监听器 ==========

watch(
  () => props.userId,
  newVal => {
    if (newVal) {
      fetchUserDetail();
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="user-card">
    <!-- 加载状态 -->
    <NSpin :show="loading" description="加载中...">
      <!-- 用户信息 -->
      <template v-if="userInfo">
        <div class="card-header">
          <div class="avatar-wrapper">
            <NImage
              :src="avatarUrl"
              width="64"
              height="64"
              :img-props="{
                style: 'border-radius: 8px;',
                onerror: handleAvatarError
              }"
            />
            <span class="online-badge" :class="[{ online: isOnline }]">
              {{ onlineStatusText }}
            </span>
          </div>
        </div>

        <div class="user-name">{{ userInfo.name || userInfo.userName || '未知用户' }}</div>

        <div class="user-dept">
          <template v-if="userInfo.dept">
            {{ userInfo.dept }}
            <template v-if="userInfo.position">· {{ userInfo.position }}</template>
          </template>
          <template v-else-if="userInfo.position">
            {{ userInfo.position }}
          </template>
        </div>

        <NDivider />

        <div class="user-info-list">
          <div v-if="userInfo.company" class="info-item">
            <span class="info-label">公司</span>
            <span class="info-value">{{ userInfo.company }}</span>
          </div>
          <div v-if="userInfo.roleName" class="info-item">
            <span class="info-label">角色</span>
            <span class="info-value">{{ userInfo.roleName }}</span>
          </div>
          <div v-if="userInfo.phone" class="info-item">
            <span class="info-label">电话</span>
            <span class="info-value">{{ userInfo.phone }}</span>
          </div>
        </div>

        <div v-if="showChatButton" class="card-actions">
          <NButton type="primary" block @click="handleChat">
            <i class="i-carbon-chat mr-1" />
            发消息
          </NButton>
        </div>
      </template>

      <!-- 无数据 -->
      <template v-else>
        <div class="empty-tip">暂无用户信息</div>
      </template>
    </NSpin>
  </div>
</template>

<style scoped>
.user-card {
  width: 240px;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.card-header {
  text-align: center;
  margin-bottom: 12px;
}

.avatar-wrapper {
  position: relative;
  display: inline-block;
}

.online-badge {
  position: absolute;
  bottom: -4px;
  left: 50%;
  transform: translateX(-50%);
  background: #d9d9d9;
  color: #fff;
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
}

.online-badge.online {
  background: #52c41a;
}

.user-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  text-align: center;
  margin-bottom: 4px;
}

.user-dept {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}

.user-info-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
}

.info-label {
  color: var(--text-3);
  flex-shrink: 0;
  width: 36px;
}

.info-value {
  color: var(--text-1);
  word-break: break-all;
}

.card-actions {
  margin-top: 12px;
}

.empty-tip {
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
  padding: 20px 0;
}
</style>
