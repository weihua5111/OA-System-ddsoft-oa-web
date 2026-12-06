<script setup lang="ts">
/**
 * FlowEngine 用户详情抽屉组件
 * 企业级通讯录-用户详情展示组件
 * @author chenweihua
 */
import { computed } from 'vue';
import { NAvatar, NButton, NDivider, NDrawer, NDrawerContent, NImage, NSpace } from 'naive-ui';
import type { UserInfo } from '../types';
import { resolveImAvatarUrl } from '../../utils/media-url';

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 用户信息 */
  userInfo: UserInfo | null;
  /** 岗位映射 */
  positionMap?: Record<string, string>;
}

interface EmitProps {
  (e: 'update:visible', visible: boolean): void;
  (e: 'chat', user: UserInfo): void;
  (e: 'qrcode', userId: string): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  userInfo: null,
  positionMap: () => ({})
});

const emit = defineEmits<EmitProps>();

/** 默认头像 */
const defaultAvatar = '/image/touxiang.svg';

/** 格式化电话 */
function formatPhone(value?: string): string {
  return value || '-';
}

/** 处理头像加载失败 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = defaultAvatar;
}

/** 关闭抽屉 */
function handleClose() {
  emit('update:visible', false);
}

/** 发起聊天 */
function handleChat() {
  if (props.userInfo) {
    emit('chat', props.userInfo);
  }
}

/** 查看二维码 */
function handleQrCode() {
  if (props.userInfo?.id) {
    emit('qrcode', props.userInfo.id);
  }
}
</script>

<template>
  <NDrawer
    :show="props.visible"
    :width="320"
    placement="right"
    :trap-focus="true"
    :close-on-esc="true"
    @update:show="val => emit('update:visible', val)"
  >
    <NDrawerContent title="用户详情" closable>
      <template #header>
        <div class="drawer-header">
          <span>用户详情</span>
        </div>
      </template>

      <div v-if="props.userInfo" class="user-detail-content">
        <!-- 头像区域 -->
        <div class="user-profile">
          <div
            class="qr-code-btn"
            title="查看二维码"
            role="button"
            tabindex="0"
            @click="handleQrCode"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NImage src="/image/qr-icon.png" :width="20" :height="20" :preview-disabled="true" />
          </div>
          <NAvatar
            :src="props.userInfo.photo ? resolveImAvatarUrl(props.userInfo.photo) : defaultAvatar"
            :size="72"
            round
            class="user-avatar"
            @error="handleAvatarError"
          />
          <div class="user-name">{{ props.userInfo.name }}</div>
          <div class="user-position">
            {{ positionMap[props.userInfo.position as string] || props.userInfo.positionName || '-' }}
          </div>

          <!-- 快捷操作按钮 -->
          <NSpace justify="center" class="action-buttons">
            <NButton size="small" @click="handleChat">
              <template #icon>
                <i class="i-carbon-chat" />
              </template>
              发起聊天
            </NButton>
          </NSpace>
        </div>

        <NDivider />

        <!-- 联系信息 -->
        <div class="detail-section">
          <div class="section-title">联系信息</div>
          <div class="detail-item">
            <div class="detail-label">
              <i class="detail-icon i-carbon-email" />
              <span>邮箱</span>
            </div>
            <div class="detail-value">{{ formatPhone(props.userInfo.email) }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">
              <i class="detail-icon i-carbon-logo-wechat" />
              <span>微信</span>
            </div>
            <div class="detail-value">{{ formatPhone(props.userInfo.wechatId) }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">
              <i class="detail-icon i-carbon-phone" />
              <span>电话</span>
            </div>
            <div class="detail-value">{{ formatPhone(props.userInfo.phone) }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">
              <!-- 20261206-chenweihua：carbon 集里手机图标名是 mobile，mobile-phone 不存在（会触发 failed to load icon） -->
              <i class="detail-icon i-carbon-mobile" />
              <span>手机</span>
            </div>
            <div class="detail-value">{{ formatPhone(props.userInfo.mobile) }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">
              <i class="detail-icon i-carbon-location" />
              <span>地址</span>
            </div>
            <div class="detail-value">{{ formatPhone(props.userInfo.address) }}</div>
          </div>
        </div>

        <NDivider />

        <!-- 岗位信息 -->
        <div class="detail-section">
          <div class="section-title">岗位信息</div>
          <div class="detail-item">
            <div class="detail-label">岗位</div>
            <div class="detail-value">
              {{ positionMap[props.userInfo.position as string] || props.userInfo.positionName || '-' }}
            </div>
          </div>
          <div class="detail-item">
            <div class="detail-label">部门</div>
            <div class="detail-value">{{ props.userInfo.officeName || '-' }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">用户角色</div>
            <div class="detail-value">{{ props.userInfo.roleName || '-' }}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">公司</div>
            <div class="detail-value">{{ props.userInfo.companyName || '-' }}</div>
          </div>
        </div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">关闭</NButton>
          <NButton type="primary" @click="handleChat">发起聊天</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.drawer-header {
  font-weight: 600;
  font-size: 16px;
}

.user-detail-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.user-profile {
  text-align: center;
  position: relative;
  padding-top: 16px;
}

.qr-code-btn {
  position: absolute;
  top: 16px;
  right: 0;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.qr-code-btn:hover {
  background-color: var(--hover-bg-color);
}

.user-avatar {
  margin-bottom: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.user-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.user-position {
  font-size: 14px;
  color: var(--text-3);
  margin-bottom: 16px;
}

.action-buttons {
  margin-top: 8px;
}

.detail-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.detail-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #f6f5fa;
}

.detail-item:last-child {
  border-bottom: none;
}

.detail-label {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 80px;
  color: var(--text-3);
  font-size: 13px;
}

.detail-icon {
  font-size: 16px;
  color: var(--text-1);
}

.detail-value {
  flex: 1;
  color: var(--text-1);
  font-size: 13px;
  word-break: break-all;
}
</style>
