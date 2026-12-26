<script setup lang="ts">
/**
 * 用户中心 - User Center
 *
 * 功能：
 * 1. 个人信息展示
 * 2. 基本信息修改
 * 3. 账号与安全（与 /svc/basic 共用同一组件）
 * 4. 社交账号绑定
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import { CallOutline, CameraOutline, MailOutline, PersonOutline } from '@vicons/ionicons5';
import { type SocialAccount, getUserInfo, unbindSocialAccount, updateUserInfo } from '@/service/api/user';
import { createUploadRequest } from '@/service/api/unified-upload';
import { getLocale } from '@/utils/format';
import AccountSecurity from '@/views/_common/account-security/index.vue';

defineOptions({ name: 'UserCenter' });

const message = useMessage();
const dialog = useDialog();

// 状态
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

// 社交账号
const socialAccounts = ref<SocialAccount[]>([]);

// 后端扩展字段 description 未进公共类型，本地补上以免表单值被丢弃
type ProfileUser = Partial<Api.System.User> & { description?: string };
const userInfo = ref<ProfileUser | null>(null);

// 方法

/** 加载用户信息 */
async function loadUserInfo() {
  loading.value = true;
  try {
    // 请求层是扁平结构 { data, error }，getInfo 的资料在 data.user
    const { data: info, error } = await getUserInfo();
    if (error || !info?.user) {
      useMockData();
      return;
    }
    const data = info.user as ProfileUser;
    userInfo.value = data;
    userForm.value = {
      userName: data.userName || '',
      nickName: data.nickName || '',
      email: data.email || '',
      phoneNumber: data.phonenumber || '',
      sex: data.sex || '0',
      avatar: data.avatar || '',
      description: data.description || ''
    };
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
    userId: 1,
    userName: 'admin',
    nickName: '管理员',
    email: 'admin@example.com',
    phonenumber: '13800138000',
    sex: '0',
    avatar: '',
    status: '0',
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

  // 历史 mock 数据含 platform 字段（SocialAccount 类型未声明，模板仅用 platformName），
  // 用交叉类型断言保留运行时对象原样，不删除字段。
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
  ] as Array<SocialAccount & { platform: string }>;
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

/** 头像上传：custom-request 下 naive-ui 不填 file.response，统一由适配器上传并取 fileHref */
const handleAvatarUpload = createUploadRequest('avatar', result => {
  userForm.value.avatar = result.fileHref;
});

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
      } catch {
        message.error('解绑失败');
      }
    }
  });
}

/** 格式化时间 */
function formatTime(time: string) {
  if (!time) return '-';
  return new Date(time).toLocaleString(getLocale());
}

// 生命周期
onMounted(() => {
  loadUserInfo();
});
</script>

<template>
  <div class="user-center">
    <NGrid :cols="3" :x-gap="24">
      <!-- 左侧：个人信息卡片 -->
      <NGi :span="1">
        <NCard title="个人信息" size="small">
          <template #header-extra>
            <NTag v-if="userInfo?.status === '0'" type="success" size="small">正常</NTag>
            <NTag v-else type="error" size="small">停用</NTag>
          </template>

          <div class="profile-section">
            <!-- 头像 -->
            <div class="avatar-section">
              <NAvatar :src="userForm.avatar" :size="80" round>
                {{ userForm.userName?.slice(0, 1).toUpperCase() }}
              </NAvatar>
              <div class="avatar-overlay">
                <NUpload :custom-request="handleAvatarUpload" :show-file-list="false" accept="image/*">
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
              <NForm ref="userFormRef" :model="userForm" label-placement="left" label-width="100" class="mt-4">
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
                        <NRadio :checked="userForm.sex === '0'" @change="userForm.sex = '0'">男</NRadio>
                        <NRadio :checked="userForm.sex === '1'" @change="userForm.sex = '1'">女</NRadio>
                      </NSpace>
                    </NFormItem>
                  </NGi>
                </NGrid>

                <NDivider />

                <NSpace justify="end">
                  <NButton type="primary" :loading="submitting" @click="handleUpdateUserInfo">保存修改</NButton>
                </NSpace>
              </NForm>
            </NTabPane>

            <!-- 账号与安全：与 /svc/basic 共用同一实现，合并原修改密码 / 在线设备两页签 -->
            <NTabPane name="security" tab="账号与安全">
              <AccountSecurity class="mt-4" />
            </NTabPane>

            <!-- 社交账号 -->
            <NTabPane name="social" tab="社交账号">
              <div class="social-accounts mt-4">
                <template v-for="account in socialAccounts" :key="account.id">
                  <div v-if="account" class="account-item">
                    <div class="account-info">
                      <NTag :type="account.bound ? 'success' : 'default'" size="small">
                        {{ account.platformName }}
                      </NTag>
                      <div class="account-detail">
                        <div v-if="account.bound" class="account-bound">
                          <span class="nickname">{{ account.nickname }}</span>
                          <span class="bind-time">绑定于 {{ formatTime(account.bindTime) }}</span>
                        </div>
                        <div v-else class="account-unbound">未绑定</div>
                      </div>
                    </div>
                    <div class="account-action">
                      <NButton v-if="account.bound" type="error" size="small" @click="handleUnbindSocial(account)">
                        解绑
                      </NButton>
                      <NButton v-else type="primary" size="small">绑定</NButton>
                    </div>
                  </div>
                </template>
              </div>
            </NTabPane>
          </NTabs>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.user-center {
  /* 20261208-chenweihua：外层 padding/背景去掉，由父级 page-host 统一提供容器。
     原先的 padding:24px + hover-bg-color 让左侧个人信息卡被再包一层白边，
     与其他业务页面内容区视觉不一致；改成 0/transparent 后直接贴合父壳。 */
  padding: 0;
  background: transparent;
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
  color: var(--text-1);
  margin-bottom: 4px;
}

.user-account {
  font-size: 13px;
  color: var(--text-3);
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
  color: var(--text-2);
  min-width: 50px;
}

.info-value {
  color: var(--text-1);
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
  color: var(--text-1);
}

.account-bound .bind-time {
  font-size: 12px;
  color: var(--text-3);
}

.account-unbound {
  color: var(--text-3);
}
</style>
