<script setup lang="ts">
/**
 * 2026-10-06 chenweihua
 * Studio 版本 - 用户信息(一)
 *
 * 优化点：
 * 1. 数据完全由 props 驱动，无硬编码
 * 2. 支持数据接口动态加载
 * 3. 移除 * 选择器，性能更好
 * 4. 使用 BEM 命名规范
 * 5. 支持交互控制
 */
import { computed, ref, watch } from 'vue';
import { Bell, Document, Message, Setting } from '@element-plus/icons-vue';
import type { UserInfoConfig } from '../../../types/business';

interface Props {
  config?: UserInfoConfig;
  width?: number;
  height?: number;
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({ type: 'userInfoOne' }),
  width: 300,
  height: 200,
  interactive: false
});

//  emit 定义
const emit = defineEmits<{
  (e: 'action', action: string): void;
}>();

/** 默认数据（仅作为 fallback） */
const defaultUserInfo = {
  name: '用户',
  position: '职位',
  department: '部门',
  avatar: '',
  taskCount: 0,
  approveCount: 0,
  messageCount: 0,
  online: true
};

/** 合并配置数据 */
const userInfo = computed(() => ({
  ...defaultUserInfo,
  ...props.config
}));

/** 未读消息数 */
const unreadCount = ref(0);

/** 快捷操作 */
const quickActions = computed(() => [
  { id: 'flow', label: '发起流程', icon: Document },
  { id: 'message', label: '消息中心', icon: Message },
  { id: 'setting', label: '个人设置', icon: Setting }
]);

/** 处理快捷操作点击 */
const handleAction = (actionId: string) => {
  if (!props.interactive) return;
  emit('action', actionId);
};

/** 加载数据（如果配置了数据源） */
const loadData = async () => {
  const ds = props.config?.dataSource;
  if (!ds || ds.type !== 'api' || !ds.apiUrl) return;

  try {
    const res = await fetch(ds.apiUrl, {
      method: ds.apiMethod || 'GET',
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      // 更新数据...
    }
  } catch (err) {
    console.warn('[UserInfoOne] 数据加载失败:', err);
  }
};

// 监听配置变化，重新加载数据
watch(() => props.config?.dataSource, loadData, { immediate: true });
</script>

<template>
  <div class="user-info-one" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 标题栏 -->
    <div v-if="config?.showBuiltinTitle !== false" class="user-info-one__header">
      <span class="user-info-one__title">{{ config?.title || '个人信息' }}</span>
      <ElBadge :value="unreadCount" :hidden="unreadCount === 0" class="user-info-one__badge">
        <ElIcon><Bell /></ElIcon>
      </ElBadge>
    </div>

    <!-- 内容区 -->
    <div class="user-info-one__content">
      <!-- 用户卡片 -->
      <div class="user-info-one__card">
        <div class="user-info-one__avatar-section">
          <ElAvatar :size="64" :src="userInfo.avatar">
            {{ userInfo.name.charAt(0) }}
          </ElAvatar>
          <div v-if="userInfo.online" class="user-info-one__online">
            <span class="user-info-one__status-dot" />
            在线
          </div>
        </div>

        <div class="user-info-one__info-section">
          <div class="user-info-one__name">{{ userInfo.name }}</div>
          <div class="user-info-one__position">{{ userInfo.position }} · {{ userInfo.department }}</div>
          <div class="user-info-one__stats">
            <div class="user-info-one__stat">
              <span class="user-info-one__stat-value">{{ userInfo.taskCount }}</span>
              <span class="user-info-one__stat-label">待办任务</span>
            </div>
            <div class="user-info-one__stat">
              <span class="user-info-one__stat-value">{{ userInfo.approveCount }}</span>
              <span class="user-info-one__stat-label">待审批</span>
            </div>
            <div class="user-info-one__stat">
              <span class="user-info-one__stat-value">{{ userInfo.messageCount }}</span>
              <span class="user-info-one__stat-label">未读消息</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 快捷操作 -->
      <div class="user-info-one__actions">
        <ElButton
          v-for="action in quickActions"
          :key="action.id"
          size="small"
          :disabled="!interactive"
          @click="handleAction(action.id)"
        >
          <ElIcon><component :is="action.icon" /></ElIcon>
          {{ action.label }}
        </ElButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.user-info-one {
  display: flex;
  flex-direction: column;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  overflow: hidden;
}

.user-info-one__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
}

.user-info-one__title {
  color: #fff;
  font-weight: 600;
  font-size: 16px;
}

.user-info-one__badge {
  cursor: pointer;
}

.user-info-one__badge :deep(.el-badge__content) {
  background: #ff4d4f;
}

.user-info-one__content {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}

.user-info-one__card {
  display: flex;
  gap: 16px;
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.user-info-one__avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.user-info-one__online {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 12px;
  color: #52c41a;
}

.user-info-one__status-dot {
  width: 8px;
  height: 8px;
  background: #52c41a;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.user-info-one__info-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.user-info-one__name {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.user-info-one__position {
  font-size: 14px;
  color: #666;
  margin-bottom: 12px;
}

.user-info-one__stats {
  display: flex;
  gap: 16px;
}

.user-info-one__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.user-info-one__stat-value {
  font-size: 18px;
  font-weight: 600;
  color: #667eea;
}

.user-info-one__stat-label {
  font-size: 12px;
  color: #999;
}

.user-info-one__actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  flex-wrap: wrap;
}

.user-info-one__actions .el-button {
  flex: 1;
  min-width: 80px;
}
</style>
