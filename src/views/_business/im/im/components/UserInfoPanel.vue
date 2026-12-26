<script setup lang="ts">
/**
 * FlowEngine IM 用户信息右侧面板组件
 * 完整实现：用户详细信息展示、发消息/加关注/收藏等操作
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NBadge, NButton, NDivider, NGi, NGrid, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { isOk } from '@/utils/response';
// IM模块样式 - 与j前端 userInfo.vue 100% 对齐
import '../styles/im-module.scss';
import { resolveImStaticUrl } from '../utils/media-url';
import UserQRCode from '../address-book/components/UserQRCode.vue';

interface Props {
  userInfo?: any;
  isRobot?: boolean;
  appList?: any[];
  isOpenColumn?: boolean;
  columnName?: string;
  aticleList?: any[];
  isHistory?: boolean;
  historyList?: any[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'changeHistory', data: string): void;
  (e: 'clearHistory'): void;
}>();

const systemDesignStore = useSystemDesignStore();
const message = useMessage();

const userDetail = ref<any>(null);
const loading = ref(false);
const isFollowing = ref(false);
const isFav = ref(false);
const avatarLoaded = ref(false);

function getAvatarUrl(): string {
  const user = userDetail.value || props.userInfo;
  const avatar = user?.photo || user?.avatar || '';
  if (!avatar) return '/image/touxiang.svg';
  return resolveImStaticUrl(avatar);
}

function getUserRoles(): string {
  const user = userDetail.value || props.userInfo;
  if (!user) return '';
  if (user.roleName) return user.roleName;
  if (user.roleIdList && user.allRoleMap) {
    const roleNames: string[] = [];
    for (const roleId of user.roleIdList) {
      if (user.allRoleMap[roleId]) roleNames.push(user.allRoleMap[roleId]);
    }
    return roleNames.join('、');
  }
  return '';
}

function getDetailField(key: string): string {
  const val = userDetail.value?.[key] || props.userInfo?.[key];
  if (key === 'position' && typeof val === 'object') return val?.name || '';
  return val || '';
}

async function fetchUserDetail() {
  if (!props.userInfo?.id) return;
  loading.value = true;
  try {
    // 20260807-修正错位 URL：/system/user/detail 受数据权限限制且 IM 场景取不到人，
    // 迁移到 V2：GET /fe/im/session/userInfo?userId（IM 场景拉取对端资料）。
    const res = await request({ url: '/fe/im/session/userInfo', method: 'get', params: { userId: props.userInfo.id } });
    if (isOk(res)) {
      const detail = res.data as { isFollow?: number; isfav?: number } | null;
      userDetail.value = res.data ?? props.userInfo;
      isFollowing.value = detail?.isFollow === 1;
      isFav.value = detail?.isfav === 1;
    }
  } catch {
    userDetail.value = props.userInfo;
  } finally {
    loading.value = false;
  }
}

function handleChat() {
  const user = userDetail.value || props.userInfo;
  if (!user) return;
  systemDesignStore.changeTab('1');
  systemDesignStore.clickChat({
    id: user.id,
    toUserId: user.id,
    fromId: user.id,
    type: 'friend',
    name: user.name || user.userName,
    avatar: user.photo || user.avatar,
    dept: user.dept,
    position: user.position
  });
  emit('close');
}

async function handleFollow() {
  try {
    const res = await request({ url: '/fe/im/attention/add', method: 'post', data: { toUserId: props.userInfo.id } });
    if (isOk(res)) {
      isFollowing.value = true;
      message.success('关注成功');
    }
  } catch {
    message.error('关注失败');
  }
}

async function handleUnfollow() {
  try {
    const res = await request({
      url: '/fe/im/attention/remove',
      method: 'delete',
      params: { toUserId: props.userInfo.id }
    });
    if (isOk(res)) {
      isFollowing.value = false;
      message.success('已取消关注');
    }
  } catch {
    message.error('操作失败');
  }
}

async function handleFav() {
  try {
    const obj = isFav.value ? { deluserids: [props.userInfo.id] } : { adduserids: [props.userInfo.id] };
    // 20260807-修正错位 URL：/system/user/setFavcate → POST /admin/userselector/setfavuser {adduserids,deluserids}
    const res = await request({ url: '/admin/userselector/setfavuser', method: 'post', data: obj });
    if (isOk(res)) {
      isFav.value = !isFav.value;
      message.success(isFav.value ? '收藏成功' : '已取消收藏');
    }
  } catch {
    message.error('操作失败');
  }
}

const showUserQr = ref(false);
const qrUserId = ref('');
const qrUserName = computed(() => props.userInfo?.name || props.userInfo?.nickName || '用户');

async function viewQrCode(userId: string) {
  if (!userId) {
    message.warning('用户信息缺失');
    return;
  }
  qrUserId.value = String(userId);
  showUserQr.value = true;
}

const onImgLoad = () => {
  avatarLoaded.value = true;
};
const onImgError = (e: Event) => {
  avatarLoaded.value = false;
  (e.target as HTMLImageElement).style.display = 'none';
};
const handleChangeHistory = (content: string) => emit('changeHistory', content);
const handleClearHistory = () => emit('clearHistory');
const goToDetail = (infoId: string) => window.open(`/article/${infoId}`, '_blank');

function getAppDetails(id: string) {
  request({ url: '/bazaar/app/findNoToken', method: 'get', params: { id } }).then((res: any) => {
    if (isOk(res)) {
      const url = res.appUrl || res.link || '#';
      if (url !== '#') window.open(url, '_blank');
    }
  });
}

watch(
  () => props.userInfo?.id,
  () => {
    avatarLoaded.value = false;
    if (props.userInfo?.id) fetchUserDetail();
  },
  { immediate: true }
);
</script>

<template>
  <div class="user-info-panel">
    <!-- 小助手视图 -->
    <template v-if="props.isRobot">
      <template v-if="props.appList?.length">
        <NGrid :cols="4" :x-gap="12" :y-gap="12" class="app-grid">
          <NGi v-for="(item, idx) in props.appList" :key="idx" class="app-item" @click="getAppDetails(item.id)">
            <NBadge :value="item.num" :max="99">
              <NAvatar :size="42" shape="square" :src="item.webIcon ? resolveImStaticUrl(item.webIcon) : ''" />
            </NBadge>
            <div class="app-name" :title="item.appName || item.name">{{ item.appName || item.name }}</div>
          </NGi>
        </NGrid>
      </template>
      <template v-if="props.isOpenColumn">
        <div class="section-title">{{ props.columnName || '栏目文章' }}</div>
        <div
          v-for="item in props.aticleList"
          :key="item.infoId"
          class="article-item"
          role="button"
          tabindex="0"
          @click="goToDetail(item.infoId)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ item.articleTitle }}
        </div>
      </template>
      <template v-if="props.isHistory && props.historyList?.length">
        <div class="section-title">
          历史输入
          <span
            class="clear-btn"
            role="button"
            tabindex="0"
            @click="handleClearHistory"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            清除
          </span>
        </div>
        <div
          v-for="item in props.historyList"
          :key="item.id"
          class="article-item history-item"
          role="button"
          tabindex="0"
          @click="handleChangeHistory(item.content)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          v-html="sanitizeRichTextHtml(item.content)"
        ></div>
      </template>
    </template>

    <!-- 普通用户视图 -->
    <template v-else>
      <div
        class="qr-code"
        role="button"
        tabindex="0"
        @click="viewQrCode(userInfo?.id)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <i class="i-carbon-qr-code" />
      </div>
      <div class="user-header">
        <div class="avatar-wrap">
          <div class="avatar-bg">
            <img
              v-if="getAvatarUrl()"
              :src="getAvatarUrl()"
              class="avatar-img"
              :class="[{ 'avatar-loaded': avatarLoaded }]"
              alt=""
              @load="onImgLoad"
              @error="onImgError"
            />
          </div>
          <span v-if="userDetail?.status === 'online'" class="online-badge">在线</span>
        </div>
        <div class="user-name">{{ userDetail?.name || userInfo?.name || '未知用户' }}</div>
        <div class="user-dept">
          {{ userDetail?.dept || userInfo?.dept || '' }}
          <template v-if="userDetail?.position">· {{ userDetail?.position }}</template>
        </div>
      </div>

      <div class="user-actions">
        <NButton type="primary" @click="handleChat">
          <i class="i-carbon-chat mr-1" />
          发消息
        </NButton>
        <NButton v-if="!isFollowing" @click="handleFollow">
          <i class="i-carbon-user-follow mr-1" />
          关注
        </NButton>
        <NButton v-else @click="handleUnfollow">
          <i class="i-carbon-user-multiple mr-1" />
          已关注
        </NButton>
        <NButton v-if="!isFav" @click="handleFav">
          <i class="i-carbon-star mr-1" />
          收藏
        </NButton>
        <NButton v-else type="warning" @click="handleFav">
          <i class="i-carbon-star-filled mr-1" />
          已收藏
        </NButton>
      </div>

      <NDivider />

      <div class="user-detail">
        <div class="detail-section">
          <div class="section-title">联系方式</div>
          <div v-if="getDetailField('email')" class="detail-item">
            <span class="detail-label">邮箱</span>
            <span class="detail-value">{{ getDetailField('email') }}</span>
          </div>
          <div v-if="getDetailField('phone')" class="detail-item">
            <span class="detail-label">电话</span>
            <span class="detail-value">{{ getDetailField('phone') }}</span>
          </div>
          <div v-if="getDetailField('mobile')" class="detail-item">
            <span class="detail-label">手机</span>
            <span class="detail-value">{{ getDetailField('mobile') }}</span>
          </div>
          <div v-if="getDetailField('currentAddress')" class="detail-item">
            <span class="detail-label">地址</span>
            <span class="detail-value">{{ getDetailField('currentAddress') }}</span>
          </div>
        </div>
        <div class="detail-section">
          <div class="section-title">职位信息</div>
          <div v-if="getDetailField('no')" class="detail-item">
            <span class="detail-label">工号</span>
            <span class="detail-value">{{ getDetailField('no') }}</span>
          </div>
          <div v-if="getDetailField('position')" class="detail-item">
            <span class="detail-label">职位</span>
            <span class="detail-value">{{ getDetailField('position') }}</span>
          </div>
          <div v-if="getDetailField('officeName')" class="detail-item">
            <span class="detail-label">部门</span>
            <span class="detail-value">{{ getDetailField('officeName') }}</span>
          </div>
          <div v-if="getUserRoles()" class="detail-item">
            <span class="detail-label">角色</span>
            <span class="detail-value">{{ getUserRoles() }}</span>
          </div>
          <div v-if="getDetailField('companyName')" class="detail-item">
            <span class="detail-label">公司</span>
            <span class="detail-value">{{ getDetailField('companyName') }}</span>
          </div>
        </div>
      </div>
    </template>

    <UserQRCode v-model:visible="showUserQr" :user-id="qrUserId" :user-name="qrUserName" />
  </div>
</template>

<style scoped>
.user-info-panel {
  padding: 24px 16px;
  height: 100%;
  overflow-y: auto;
}

.qr-code {
  text-align: right;
  font-size: 20px;
  cursor: pointer;
  margin-bottom: 8px;
}

.qr-code:hover {
  color: rgb(var(--primary-color));
}

.user-header {
  text-align: center;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.avatar-wrap {
  position: relative;
  display: inline-block;
  margin-bottom: 16px;
}

.avatar-bg {
  display: inline-block;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background-image: url('/image/touxiang.jpg');
  background-size: 70%;
  background-position: center;
  background-repeat: no-repeat;
  background-color: var(--hover-bg-color);
  overflow: hidden;
  border: 3px solid #fff;
  box-shadow: 0 0 6px 1px #ddd;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.2s ease-in-out;
}

.avatar-img.avatar-loaded {
  opacity: 1;
}

.online-badge {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  background: #52c41a;
  color: #fff;
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 10px;
}

.user-name {
  font-size: 15px;
  font-weight: bold;
  color: var(--text-1);
  margin-top: 6px;
}

.user-dept {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 4px;
}

.user-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-top: 20px;
}

.user-detail {
  display: flex;
  flex-direction: column;
}

.detail-section {
  margin-bottom: 16px;
}

.detail-section:not(:last-child) {
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 16px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.detail-item {
  display: flex;
  padding: 10px 0;
  border-bottom: 1px solid var(--line-color);
}

.detail-item:last-child {
  border-bottom: none;
}

.detail-label {
  font-size: 13px;
  color: var(--text-3);
  flex-shrink: 0;
  min-width: 50px;
}

.detail-value {
  font-size: 13px;
  color: var(--text-1);
  word-break: break-all;
}

.app-grid {
  padding: 16px 0;
}

.app-item {
  text-align: center;
  cursor: pointer;
  padding: 8px 0;
}

.app-item:hover {
  background: var(--fill-2);
  border-radius: 8px;
}

.app-name {
  margin-top: 5px;
  font-size: 12px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.article-item {
  padding: 10px 0;
  font-size: 14px;
  color: #479fff;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-item:hover {
  color: rgb(var(--primary-color));
}

.history-item {
  color: var(--text-1);
  position: relative;
}

.clear-btn {
  position: absolute;
  right: 0;
  font-size: 13px;
  font-weight: normal;
  color: var(--text-3);
  cursor: pointer;
}

.clear-btn:hover {
  color: #ff4d4f;
}
</style>
