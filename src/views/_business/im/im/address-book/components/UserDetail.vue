<script setup lang="ts">
/**
 * FlowEngine IM 用户详情组件
 * 通讯录用户详情展示
 * @author chenweihua
 */
import { ref } from 'vue';
import { NAvatar, NButton, NDivider, NImage, NSpace, NTag, useMessage } from 'naive-ui';
import { resolveImAvatarUrl } from '../../utils/media-url';
import UserQRCode from './UserQRCode.vue';

interface AddressUser {
  id: string;
  name: string;
  photo?: string;
  mobile?: string;
  phone?: string;
  email?: string;
  wechatId?: string;
  officeName?: string;
  viceOfficeName?: string;
  companyName?: string;
  roleName?: string;
  position?: { name?: string };
  address?: string;
  post?: { name?: string };
}

interface Props {
  user: AddressUser;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'chat', user: AddressUser): void;
}>();

const message = useMessage();

// 默认头像
const defaultAvatar = '/image/touxiang.svg';

// 头像加载失败
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = defaultAvatar;
}

// 显示二维码
const showQRCode = ref(false);

// 发起聊天
function handleChat() {
  emit('chat', props.user);
}

// 复制到剪贴板
function copyToClipboard(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => {
    message.success(`${label}已复制`);
  });
}
</script>

<template>
  <div class="user-detail">
    <!-- 用户头像和信息 -->
    <div class="user-header">
      <div class="avatar-wrapper">
        <NImage
          :src="user.photo ? resolveImAvatarUrl(user.photo) : defaultAvatar"
          :img-props="{ onerror: handleAvatarError }"
          width="80"
          height="80"
          round
        />
        <NTag v-if="user.position?.name" type="info" size="small" class="position-tag">
          {{ user.position.name }}
        </NTag>
      </div>
      <div class="user-name">{{ user.name }}</div>
      <div v-if="user.companyName" class="user-company">{{ user.companyName }}</div>
      <div v-if="user.officeName" class="user-dept">{{ user.officeName }}</div>
    </div>

    <NDivider />

    <!-- 操作按钮 -->
    <div class="user-actions">
      <NSpace justify="center" :size="16">
        <NButton type="primary" @click="handleChat">
          <i class="i-carbon-chat mr-1" />
          发起聊天
        </NButton>
        <NButton @click="showQRCode = true">
          <i class="i-carbon-qr-code mr-1" />
          二维码
        </NButton>
      </NSpace>
    </div>

    <NDivider />

    <!-- 联系方式 -->
    <div class="detail-section">
      <div class="section-title">联系方式</div>
      <div v-if="user.mobile" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-phone" />
        </div>
        <div class="item-content">
          <div class="item-label">手机</div>
          <div class="item-value">{{ user.mobile }}</div>
        </div>
        <div
          class="item-action"
          role="button"
          tabindex="0"
          @click="copyToClipboard(user.mobile || '', '手机号')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-copy" />
        </div>
      </div>

      <div v-if="user.phone" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-phone" />
        </div>
        <div class="item-content">
          <div class="item-label">电话</div>
          <div class="item-value">{{ user.phone }}</div>
        </div>
        <div
          class="item-action"
          role="button"
          tabindex="0"
          @click="copyToClipboard(user.phone || '', '电话号码')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-copy" />
        </div>
      </div>

      <div v-if="user.email" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-email" />
        </div>
        <div class="item-content">
          <div class="item-label">邮箱</div>
          <div class="item-value">{{ user.email }}</div>
        </div>
        <div
          class="item-action"
          role="button"
          tabindex="0"
          @click="copyToClipboard(user.email || '', '邮箱')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-copy" />
        </div>
      </div>

      <div v-if="user.wechatId" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-logo-wechat" />
        </div>
        <div class="item-content">
          <div class="item-label">微信</div>
          <div class="item-value">{{ user.wechatId }}</div>
        </div>
        <div
          class="item-action"
          role="button"
          tabindex="0"
          @click="copyToClipboard(user.wechatId || '', '微信号')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-copy" />
        </div>
      </div>

      <div v-if="user.address" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-location" />
        </div>
        <div class="item-content">
          <div class="item-label">地址</div>
          <div class="item-value">{{ user.address }}</div>
        </div>
      </div>
    </div>

    <NDivider />

    <!-- 职位信息 -->
    <div class="detail-section">
      <div class="section-title">职位信息</div>
      <div v-if="user.position?.name" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-event" />
        </div>
        <div class="item-content">
          <div class="item-label">岗位</div>
          <div class="item-value">{{ user.position.name }}</div>
        </div>
      </div>

      <div v-if="user.officeName" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-building" />
        </div>
        <div class="item-content">
          <div class="item-label">部门</div>
          <div class="item-value">{{ user.officeName }}</div>
        </div>
      </div>

      <div v-if="user.viceOfficeName" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-folder" />
        </div>
        <div class="item-content">
          <div class="item-label">副部门</div>
          <div class="item-value">{{ user.viceOfficeName }}</div>
        </div>
      </div>

      <div v-if="user.roleName" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-user-role" />
        </div>
        <div class="item-content">
          <div class="item-label">用户角色</div>
          <div class="item-value">{{ user.roleName }}</div>
        </div>
      </div>

      <div v-if="user.companyName" class="detail-item">
        <div class="item-icon">
          <i class="i-carbon-building" />
        </div>
        <div class="item-content">
          <div class="item-label">公司</div>
          <div class="item-value">{{ user.companyName }}</div>
        </div>
      </div>
    </div>

    <!-- 二维码弹窗 -->
    <UserQRCode v-model:visible="showQRCode" :user-id="user.id" :user-name="user.name" />
  </div>
</template>

<style scoped>
.user-detail {
  padding: 0 8px;
}

.user-header {
  text-align: center;
  padding: 16px 0;
}

.avatar-wrapper {
  position: relative;
  display: inline-block;
  margin-bottom: 12px;
}

.position-tag {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
}

.user-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.user-company {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 2px;
}

.user-dept {
  font-size: 13px;
  color: var(--text-3);
}

.user-actions {
  padding: 8px 0;
}

.detail-section {
  margin-bottom: 8px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-3);
  margin-bottom: 12px;
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}

.detail-item {
  display: flex;
  align-items: center;
  padding: 10px 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.detail-item:hover {
  background: var(--hover-bg-color);
}

.item-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--fill-3);
  border-radius: 6px;
  margin-right: 12px;
  color: var(--text-2);
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 2px;
}

.item-value {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-action {
  padding: 6px;
  cursor: pointer;
  color: var(--text-3);
  transition: color 0.2s;
}

.item-action:hover {
  color: rgb(var(--primary-color));
}
</style>
