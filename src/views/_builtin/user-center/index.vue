<script setup lang="ts">
/**
 * 用户中心 - User Center
 *
 * 功能：
 * 1. 个人信息展示
 * 2. 基本信息修改
 * 3. 修改密码
 * 4. 社交账号绑定
 * 5. 在线设备管理
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, computed, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NAvatar,
  NTabs,
  NTabPane,
  NAlert,
  NTag,
  NDivider,
  NImage,
  NUpload,
  NSpin,
  useMessage,
  useDialog
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  PersonOutline,
  CameraOutline,
  MailOutline,
  CallOutline
} from '@vicons/ionicons5';;
import {
  getUserInfo,
  updateUserInfo,
  updatePassword,
  getSocialAccounts,
  getOnlineDevices,
  unbindSocialAccount,
  logoutDevice
} from '@/service/api/user';
import type { UserInfo, SocialAccount, OnlineDevice } from '@/service/model/user';

defineOptions({ name: 'UserCenter' });

const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================
const loading = ref(false);
const submitting = ref(false);
const activeTab = ref('info');

// 用户信息表单
const userFormRef = ref();
const userForm = ref({
  userName: '',
  nickName: '',
  email: '',
  phoneNumber: '',
  sex: '0',
  avatar: '',
  description: ''
});

// 密码表单
const passwordFormRef = ref();
const passwordForm = ref({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
});

// 社交账号
const socialAccounts = ref<SocialAccount[]>([]);

// 在线设备
const onlineDevices = ref<OnlineDevice[]>([]);

// 用户信息
const userInfo = ref<UserInfo | null>(null);

// ==================== 校验规则 ====================
const passwordRules = {
  oldPassword: [
    { required: true, message: '请输入原密码', trigger: 'blur' }
  ],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '密码长度不能少于6位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    {
      validator: (rule: any, value: string) => {
        return value === passwordForm.value.newPassword;
      },
      message: '两次输入的密码不一致',
      trigger: 'blur'
    }
  ]
};

// ==================== 计算属性 ====================
const isCurrentDevice = (device: OnlineDevice) => device.isCurrent;

// ==================== 方法 ====================

/** 加载用户信息 */
async function loadUserInfo() {
  loading.value = true;
  try {
    const res = await getUserInfo();
    if (res) {
      userInfo.value = res as UserInfo;
      const data = (res as any).data || res;
      userForm.value = {
        userName: data.userName || '',
        nickName: data.nickName || '',
        email: data.email || '',
        phoneNumber: data.phonenumber || '',
        sex: data.sex || '0',
        avatar: data.avatar || '',
        description: data.description || ''
      };
    } else {
      useMockData();
    }
  } catch (error) {
    console.error('加载用户信息失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟数据 */
function useMockData() {
  userInfo.value = {
    userId: '1',
    userName: 'admin',
    nickName: '管理员',
    email: 'admin@example.com',
    phoneNumber: '13800138000',
    sex: '0',
    avatar: '',
    description: '系统管理员账号'
  };

  userForm.value = {
    userName: 'admin',
    nickName: '管理员',
    email: 'admin@example.com',
    phoneNumber: '13800138000',
    sex: '0',
    avatar: '',
    description: '系统管理员账号'
  };

  socialAccounts.value = [
    {
      id: '1',
      platform: 'wechat',
      platformName: '微信',
      nickname: '用户微信',
      bindTime: new Date(Date.now() - 86400000 * 30).toISOString(),
      bound: true
    },
    {
      id: '2',
      platform: 'dingtalk',
      platformName: '钉钉',
      nickname: '',
      bindTime: '',
      bound: false
    },
    {
      id: '3',
      platform: 'feishu',
      platformName: '飞书',
      nickname: '',
      bindTime: '',
      bound: false
    }
  ];

  onlineDevices.value = [
    {
      id: '1',
      deviceType: 'desktop',
      deviceName: 'Windows Chrome',
      browser: 'Chrome 120.0',
      os: 'Windows 11',
      ip: '192.168.1.100',
      location: '广东省深圳市',
      loginTime: new Date(Date.now() - 3600000).toISOString(),
      isCurrent: true
    },
    {
      id: '2',
      deviceType: 'mobile',
      deviceName: 'iOS Safari',
      browser: 'Safari 17.2',
      os: 'iOS 17.2',
      ip: '192.168.1.101',
      location: '广东省深圳市',
      loginTime: new Date(Date.now() - 86400000).toISOString(),
      isCurrent: false
    }
  ];
}

/** 更新用户信息 */
async function handleUpdateUserInfo() {
  submitting.value = true;
  try {
    await userFormRef.value?.validate();
    await updateUserInfo(userForm.value);
    message.success('更新成功');
  } catch (error) {
    console.error('更新失败:', error);
    message.error('更新失败');
  } finally {
    submitting.value = false;
  }
}

/** 修改密码 */
async function handleChangePassword() {
  try {
    await passwordFormRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    await updatePassword({
      oldPassword: passwordForm.value.oldPassword,
      newPassword: passwordForm.value.newPassword
    });
    message.success('密码修改成功');
    // 重置表单
    passwordForm.value = {
      oldPassword: '',
      newPassword: '',
      confirmPassword: ''
    };
  } catch (error) {
    console.error('修改密码失败:', error);
    message.error('修改密码失败');
  } finally {
    submitting.value = false;
  }
}

/** 头像上传 */
function handleAvatarUpload({ file }: { file: UploadFileInfo }) {
  if (file.status === 'finished') {
    const response = file.response;
    if (response && response.data) {
      userForm.value.avatar = response.data.url;
    }
  }
  return false;
}

/** 解绑社交账号 */
function handleUnbindSocial(account: SocialAccount) {
  dialog.warning({
    title: '确认解绑',
    content: `确定要解除与${account.platformName}的绑定吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await unbindSocialAccount(account.id);
        account.bound = false;
        account.nickname = '';
        account.bindTime = '';
        message.success('解绑成功');
      } catch (error) {
        message.error('解绑失败');
      }
    }
  });
}

/** 踢出设备 */
function handleLogoutDevice(device: OnlineDevice) {
  if (device.isCurrent) {
    message.warning('不能踢出当前设备');
    return;
  }

  dialog.warning({
    title: '确认踢出',
    content: `确定要将该设备（${device.deviceName}）踢出吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await logoutDevice(device.id);
        onlineDevices.value = onlineDevices.value.filter(d => d.id !== device.id);
        message.success('设备已踢出');
      } catch (error) {
        message.error('操作失败');
      }
    }
  });
}

/** 获取设备图标名称 */
function getDeviceIcon(deviceType: string) {
  return deviceType === 'mobile' ? 'ion:phone-portrait-outline' : 'ion:desktop-outline';
}

/** 获取设备图标颜色 */
function getDeviceColor(device: OnlineDevice) {
  return device.isCurrent ? '#52c41a' : '#666';
}

/** 格式化时间 */
function formatTime(time: string) {
  if (!time) return '-';
  return new Date(time).toLocaleString(getLocale());
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadUserInfo();
});

// 导入h函数
import { h } from 'vue';
import { getLocale } from '@/utils/format';
</script>

<template>
  <div class="user-center">
    <NGrid :cols="3" :x-gap="24">
      <!-- 左侧：个人信息卡片 -->
      <NGi :span="1">
        <NCard title="个人信息" size="small">
          <template #header-extra>
            <NTag v-if="userInfo?.status === '0'" type="success" size="small">
              正常
            </NTag>
            <NTag v-else type="error" size="small">
              停用
            </NTag>
          </template>

          <div class="profile-section">
            <!-- 头像 -->
            <div class="avatar-section">
              <NAvatar
                :src="userForm.avatar"
                :size="80"
                round
              >
                {{ userForm.userName?.slice(0, 1).toUpperCase() }}
              </NAvatar>
              <div class="avatar-overlay">
                <NUpload
                  :custom-request="handleAvatarUpload"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <NButton size="tiny" circle>
                    <template #icon>
                      <NIcon aria-hidden="true"><CameraOutline /></NIcon>
                    </template>
                  </NButton>
                </NUpload>
              </div>
            </div>

            <!-- 用户名 -->
            <div class="user-name">{{ userForm.nickName || userForm.userName }}</div>
            <div class="user-account">账号: {{ userForm.userName }}</div>
          </div>

          <NDivider />

          <!-- 详细信息 -->
          <div class="info-list">
            <div class="info-item">
              <NIcon aria-hidden="true"><PersonOutline /></NIcon>
              <span class="info-label">姓名:</span>
              <span class="info-value">{{ userForm.nickName || '-' }}</span>
            </div>
            <div class="info-item">
              <NIcon aria-hidden="true"><MailOutline /></NIcon>
              <span class="info-label">邮箱:</span>
              <span class="info-value">{{ userForm.email || '-' }}</span>
            </div>
            <div class="info-item">
              <NIcon aria-hidden="true"><CallOutline /></NIcon>
              <span class="info-label">手机:</span>
              <span class="info-value">{{ userForm.phoneNumber || '-' }}</span>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧：标签页 -->
      <NGi :span="2">
        <NCard>
          <NTabs v-model:value="activeTab" type="line">
            <!-- 基本信息 -->
            <NTabPane name="info" tab="基本信息">
              <NForm
                ref="userFormRef"
                :model="userForm"
                label-placement="left"
                label-width="100"
                class="mt-4"
              >
                <NGrid :cols="2" :x-gap="24">
                  <NGi>
                    <NFormItem label="用户名称" path="userName">
                      <NInput v-model:value="userForm.userName" disabled />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="用户昵称" path="nickName">
                      <NInput v-model:value="userForm.nickName" placeholder="请输入用户昵称" />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="手机号码" path="phoneNumber">
                      <NInput v-model:value="userForm.phoneNumber" placeholder="请输入手机号码" />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="邮箱" path="email">
                      <NInput v-model:value="userForm.email" placeholder="请输入邮箱" />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="性别" path="sex">
                      <NSpace>
                        <NRadio
                          :checked="userForm.sex === '0'"
                          @change="userForm.sex = '0'"
                        >
                          男
                        </NRadio>
                        <NRadio
                          :checked="userForm.sex === '1'"
                          @change="userForm.sex = '1'"
                        >
                          女
                        </NRadio>
                      </NSpace>
                    </NFormItem>
                  </NGi>
                </NGrid>

                <NDivider />

                <NSpace justify="end">
                  <NButton type="primary" @click="handleUpdateUserInfo" :loading="submitting">
                    保存修改
                  </NButton>
                </NSpace>
              </NForm>
            </NTabPane>

            <!-- 修改密码 -->
            <NTabPane name="password" tab="修改密码">
              <NForm
                ref="passwordFormRef"
                :model="passwordForm"
                :rules="passwordRules"
                label-placement="left"
                label-width="120"
                class="mt-4"
              >
                <NFormItem label="原密码" path="oldPassword">
                  <NInput
                    v-model:value="passwordForm.oldPassword"
                    type="password"
                    placeholder="请输入原密码"
                    show-password-on="click"
                  />
                </NFormItem>
                <NFormItem label="新密码" path="newPassword">
                  <NInput
                    v-model:value="passwordForm.newPassword"
                    type="password"
                    placeholder="请输入新密码"
                    show-password-on="click"
                  />
                </NFormItem>
                <NFormItem label="确认密码" path="confirmPassword">
                  <NInput
                    v-model:value="passwordForm.confirmPassword"
                    type="password"
                    placeholder="请再次输入新密码"
                    show-password-on="click"
                  />
                </NFormItem>

                <NDivider />

                <NSpace justify="end">
                  <NButton @click="passwordForm = { oldPassword: '', newPassword: '', confirmPassword: '' }">
                    重置
                  </NButton>
                  <NButton type="primary" @click="handleChangePassword" :loading="submitting">
                    确定修改
                  </NButton>
                </NSpace>
              </NForm>

              <NAlert type="info" class="mt-4">
                <template #header>密码安全提示</template>
                <ul class="password-tips">
                  <li>密码长度至少为6位</li>
                  <li>建议包含大小写字母、数字和特殊字符</li>
                  <li>不要使用与其他网站相同的密码</li>
                  <li>定期更换密码有助于账户安全</li>
                </ul>
              </NAlert>
            </NTabPane>

            <!-- 社交账号 -->
            <NTabPane name="social" tab="社交账号">
              <div class="social-accounts mt-4">
                <template v-for="account in socialAccounts" :key="account.id">
                  <div
                    v-if="account"
                    class="account-item"
                  >
                    <div class="account-info">
                      <NTag :type="account.bound ? 'success' : 'default'" size="small">
                        {{ account.platformName }}
                      </NTag>
                      <div class="account-detail">
                        <div v-if="account.bound" class="account-bound">
                          <span class="nickname">{{ account.nickname }}</span>
                          <span class="bind-time">绑定于 {{ formatTime(account.bindTime) }}</span>
                        </div>
                        <div v-else class="account-unbound">
                          未绑定
                        </div>
                      </div>
                    </div>
                    <div class="account-action">
                      <NButton
                        v-if="account.bound"
                        type="error"
                        size="small"
                        @click="handleUnbindSocial(account)"
                      >
                        解绑
                      </NButton>
                      <NButton v-else type="primary" size="small">
                        绑定
                      </NButton>
                    </div>
                  </div>
                </template>
              </div>
            </NTabPane>

            <!-- 在线设备 -->
            <NTabPane name="devices" tab="在线设备">
              <div class="devices-list mt-4">
                <template v-for="device in onlineDevices" :key="device.id">
                  <div
                    v-if="device"
                    class="device-item"
                    :class="{ current: device.isCurrent }"
                  >
                    <div class="device-icon">
                      <Icon :icon="getDeviceIcon(device.deviceType)" :size="32" :color="getDeviceColor(device)" aria-hidden="true" />
                    </div>
                    <div class="device-info">
                      <div class="device-name">
                        {{ device.deviceName }}
                        <NTag v-if="device.isCurrent" type="success" size="small">
                          当前设备
                        </NTag>
                      </div>
                      <div class="device-detail">
                        <span>{{ device.browser }}</span>
                        <span>{{ device.os }}</span>
                        <span>{{ device.ip }}</span>
                        <span>{{ device.location }}</span>
                      </div>
                      <div class="device-time">
                        登录时间: {{ formatTime(device.loginTime) }}
                      </div>
                    </div>
                    <div class="device-action">
                      <NButton
                        v-if="!device.isCurrent"
                        type="error"
                        size="small"
                        @click="handleLogoutDevice(device)"
                      >
                        踢出
                      </NButton>
                    </div>
                  </div>
                </template>
              </div>

              <NAlert type="warning" class="mt-4" v-if="onlineDevices.length > 1">
                <template #header>安全提示</template>
                如果发现陌生设备，请立即点击"踢出"按钮将其移除，并建议修改密码。
              </NAlert>
            </NTabPane>
          </NTabs>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.user-center {
  padding: 24px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.mt-4 {
  margin-top: 16px;
}

.profile-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 0;
}

.avatar-section {
  position: relative;
  margin-bottom: 16px;
}

.avatar-overlay {
  position: absolute;
  bottom: 0;
  right: 0;
  opacity: 0;
  transition: opacity 0.3s;
}

.avatar-section:hover .avatar-overlay {
  opacity: 1;
}

.user-name {
  font-size: 18px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.user-account {
  font-size: 13px;
  color: #999;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.info-label {
  color: #666;
  min-width: 50px;
}

.info-value {
  color: #333;
}

.social-accounts {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.account-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.account-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.account-detail {
  display: flex;
  flex-direction: column;
}

.account-bound .nickname {
  font-weight: 500;
  color: #333;
}

.account-bound .bind-time {
  font-size: 12px;
  color: #999;
}

.account-unbound {
  color: #999;
}

.devices-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.device-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border: 1px solid transparent;
}

.device-item.current {
  background: #f6ffed;
  border-color: #b7eb8f;
}

.device-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.device-info {
  flex: 1;
}

.device-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.device-detail {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
}

.device-time {
  font-size: 12px;
  color: #999;
}

.password-tips {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.8;
}

.password-tips li {
  margin-bottom: 4px;
}
</style>
