<!--
  GroupInviteJoinDialog - 群邀请落地确认框（20261206-chenweihua）
  场景：群成员分享的群二维码 / 邀请链接形如 /wecom?inviteToken=xxx，
        打开后进入本组件：拉取邀请信息 → 展示群资料 → 确认后调接口入群。
  为什么独立成组件：/wecom 主容器已经很大，入群流程（加载/失败/确认/入群）
  是一块完整且可复用的交互，放主容器里只会让首屏逻辑继续膨胀。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NModal, useMessage } from 'naive-ui';
import { formatDateTime } from '@/utils/format';
import { $t } from '@/locales';
import { resolveImAvatarUrl } from '@/views/_business/im/im/utils/media-url';
import { fetchGroupInviteInfo, fetchJoinGroupByInvite } from '../api';
import type { ImGroupInvite } from '../types/im';

interface Props {
  /** 邀请令牌：来自路由 query，为空时不弹窗 */
  token: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  /** 入群成功：主容器据此刷新群列表并打开该群会话 */
  (e: 'joined', payload: { groupId: string; groupName: string }): void;
  /** 关闭/暂不加入：主容器据此清掉地址栏里的 inviteToken */
  (e: 'dismiss'): void;
}>();

const message = useMessage();

const visible = ref(false);
const loading = ref(false);
const joining = ref(false);
const errorText = ref('');
const info = ref<ImGroupInvite | null>(null);

/** 群头像：只有路径/完整链接才当图片渲染，其余（空值、附件ID）用群名首字色块 */
const avatarUrl = computed(() => {
  const raw = String(info.value?.groupAvatar || '').trim();
  return /^(https?:\/\/|\/)/.test(raw) ? resolveImAvatarUrl(raw) : '';
});

const avatarText = computed(() => (info.value?.groupName || '群').charAt(0));

const expireText = computed(() => (info.value?.expireTime ? formatDateTime(info.value.expireTime) : ''));

/** token 变化即拉取邀请信息（首次打开链接、或同一页面切换链接都会触发） */
watch(
  () => props.token,
  async token => {
    if (!token) {
      visible.value = false;
      return;
    }
    visible.value = true;
    loading.value = true;
    errorText.value = '';
    info.value = null;
    try {
      const res: any = await fetchGroupInviteInfo(token);
      // flatRequest 断网/超时只 resolve 出 error，不抛错，必须显式判定
      if (res?.error) throw res.error;
      const data: any = res?.data ?? res;
      if (!data?.groupId) throw new Error($t('wecom.groupInviteInvalid'));
      info.value = data as ImGroupInvite;
    } catch (err: any) {
      // 后端 R.fail 的业务文案在 response.data.msg；err.message 只是通用英文串
      errorText.value = err?.response?.data?.msg || err?.message || $t('wecom.groupInviteInvalid');
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

/** 确认入群：成功后把群信息交给主容器打开会话 */
async function join() {
  const token = props.token;
  if (!token || joining.value) return;
  joining.value = true;
  try {
    const res: any = await fetchJoinGroupByInvite(token);
    if (res?.error) throw res.error;
    // 群资料在加载阶段已校验过，这里直接复用，避免再次解析响应里的同名字段
    const target = info.value;
    if (!target) throw new Error($t('wecom.groupInviteJoinFailed'));
    message.success($t('wecom.groupInviteJoined'));
    visible.value = false;
    emit('joined', { groupId: target.groupId, groupName: target.groupName });
  } catch (err: any) {
    message.error(err?.response?.data?.msg || err?.message || $t('wecom.groupInviteJoinFailed'));
  } finally {
    joining.value = false;
  }
}

/** 关闭弹窗（暂不加入）：通知主容器清理地址栏 token，避免刷新后重复弹窗 */
function dismiss() {
  visible.value = false;
  emit('dismiss');
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="$t('wecom.groupInviteTitle')"
    :style="{ width: '380px' }"
    :mask-closable="false"
    @update:show="show => !show && dismiss()"
  >
    <!-- 加载中 -->
    <div v-if="loading" class="gi-loading">{{ $t('wecom.groupInviteLoading') }}</div>

    <!-- 链接无效 / 过期 / 群已解散 -->
    <div v-else-if="errorText" class="gi-error">{{ errorText }}</div>

    <!-- 群资料 + 确认入群 -->
    <div v-else-if="info" class="gi-body">
      <div class="gi-avatar">
        <span class="gi-avatar-text">{{ avatarText }}</span>
        <img v-if="avatarUrl" :src="avatarUrl" :alt="info.groupName" class="gi-avatar-img" />
      </div>
      <div class="gi-name" :title="info.groupName">{{ info.groupName || '群聊' }}</div>
      <div class="gi-meta">
        {{ $t('wecom.groupInviteMemberCount', { count: info.memberCount || 0 }) }}
      </div>
      <div v-if="info.inviterName" class="gi-meta">
        {{ $t('wecom.groupInviteInviter', { name: info.inviterName }) }}
      </div>
      <div v-if="expireText" class="gi-tip">{{ $t('wecom.groupInviteExpireAt', { time: expireText }) }}</div>
    </div>

    <template #footer>
      <div class="gi-footer">
        <NButton size="small" @click="dismiss">{{ $t('wecom.groupInviteCancel') }}</NButton>
        <NButton size="small" type="primary" :loading="joining" :disabled="!info || !!errorText" @click="join">
          {{ $t('wecom.groupInviteJoin') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.gi-loading,
.gi-error {
  padding: 32px 8px;
  font-size: 13px;
  text-align: center;
  color: var(--text-2, #666);
}

.gi-error {
  color: var(--error-color, #d03050);
}

.gi-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 8px 0 4px;
}

/* 群头像：图片加载失败时图片隐藏后仍露出首字色块，不出现破图 */
.gi-avatar {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color));
  color: #fff;
  font-size: 22px;
  font-weight: 600;
}

.gi-avatar-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gi-name {
  max-width: 100%;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-color, #333);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gi-meta {
  font-size: 12px;
  color: var(--text-2, #666);
}

.gi-tip {
  font-size: 12px;
  color: var(--text-3, #999);
}

.gi-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
