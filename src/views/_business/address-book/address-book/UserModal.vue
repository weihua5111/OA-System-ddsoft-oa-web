<script setup lang="tsx">
/**
 * 用户详情弹窗组件
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NCard, NDivider, NGrid, NGridItem, NModal, NSpace, NTag, useMessage } from 'naive-ui';
import type { AddressBookUser } from '@/service/api/address-book';
import { useDict } from '@/hooks/business/dict';
import { getDefaultAvatarBySex } from '@/utils/avatar';
import { $t } from '@/locales';
import DictTag from '@/components/custom/dict-tag.vue';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'edit', user: AddressBookUser): void;
  (e: 'close'): void;
}>();

defineOptions({ name: 'UserModal' });

const { record: sexRecord } = useDict('sys_user_sex');

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 用户数据 */
  userData?: AddressBookUser | null;
}

const message = useMessage();

/** 计算用户头像URL */
function getUserAvatarSrc(user: AddressBookUser | null): string {
  if (!user) return '';
  const photo = user.photo;
  const avatar = user.avatar;
  if (photo) return photo.startsWith('http') ? photo : `/api${photo}`;
  if (avatar) return avatar.startsWith('http') ? avatar : `/api${avatar}`;
  return getDefaultAvatarBySex(user);
}

/** 计算用户显示名称 */
function getDisplayName(user: AddressBookUser | null): string {
  if (!user) return '-';
  return user.nickName || user.userName || user.name || '-';
}

/** 计算用户部门 */
function getDisplayDept(user: AddressBookUser | null): string {
  if (!user) return '-';
  return user.deptName || user.officeName || '-';
}

/** 计算用户岗位 */
function getDisplayPosition(user: AddressBookUser | null): string {
  if (!user) return '-';
  return user.position || user.positionName || user.post || '-';
}

/** 计算用户在职状态 */
function getJobStatus(user: AddressBookUser | null): { text: string; type: 'success' | 'warning' | 'error' } {
  if (!user) return { text: '未知', type: 'warning' };
  // 历史后端可能返回数字状态码，联合类型保留两种运行时形态
  const status = user.onTheJob as string | number | undefined;
  if (status === '1' || status === 1) {
    return { text: '在职', type: 'success' };
  } else if (status === '2' || status === 2) {
    return { text: '挂起', type: 'warning' };
  } else if (status === '0' || status === 0) {
    return { text: '离职', type: 'error' };
  }
  return { text: '未知', type: 'warning' };
}

/** 性别文案：优先字典映射，缺字典时回退原始值 */
function getSexText(user: AddressBookUser | null): string {
  if (!user?.sex) return '-';
  return sexRecord.value[user.sex] || user.sex;
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
  emit('close');
}

/** 编辑用户 */
function handleEdit() {
  if (props.userData) {
    emit('edit', props.userData);
  }
  handleClose();
}

/** 监听visible变化 */
watch(
  () => props.visible,
  newVal => {
    if (!newVal) {
      // 弹窗关闭时的清理操作
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :z-index="2000"
    preset="card"
    title="用户详情"
    class="user-modal"
    :style="{ width: '480px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div v-if="userData" class="user-modal-content">
      <!-- 用户基本信息 -->
      <div class="user-header">
        <NAvatar :src="getUserAvatarSrc(userData) || undefined" :size="80" round class="user-avatar">
          {{ getDisplayName(userData).charAt(0) }}
        </NAvatar>
        <div class="user-name">{{ getDisplayName(userData) }}</div>
        <div class="user-position">{{ getDisplayPosition(userData) }}</div>
        <div class="user-header-tags">
          <DictTag :value="userData.sex" dict-code="sys_user_sex" />
          <NTag :type="getJobStatus(userData).type" size="small">
            {{ getJobStatus(userData).text }}
          </NTag>
        </div>
      </div>

      <NDivider />

      <!-- 联系方式 -->
      <div class="section">
        <div class="section-title">{{ $t('basics.contact') || '联系方式' }}</div>
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:mail" />
                {{ $t('basics.email') || '邮箱' }}
              </div>
              <div class="info-value">{{ userData.email || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:phone" />
                {{ $t('basics.phone') || '手机' }}
              </div>
              <div class="info-value">{{ userData.phonenumber || userData.mobile || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:brand-wechat" />
                {{ $t('basics.we_chat') || '微信' }}
              </div>
              <div class="info-value">{{ userData.wechatId || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:phone-call" />
                {{ $t('basics.landline') || '座机' }}
              </div>
              <div class="info-value">{{ userData.phone || '-' }}</div>
            </div>
          </NGridItem>
        </NGrid>
      </div>

      <NDivider />

      <!-- 职位信息 -->
      <div class="section">
        <div class="section-title">{{ $t('basics.position_info') || '职位信息' }}</div>
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:building" />
                {{ $t('basics.department') || '部门' }}
              </div>
              <div class="info-value">{{ getDisplayDept(userData) }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:building-warehouse" />
                {{ $t('basics.company') || '公司' }}
              </div>
              <div class="info-value">{{ userData.companyName || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:user" />
                {{ $t('basics.user_role') || '用户角色' }}
              </div>
              <div class="info-value">{{ userData.roleName || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:id-badge-2" />
                {{ $t('basics.job_no') || '工号' }}
              </div>
              <div class="info-value">{{ userData.no || '-' }}</div>
            </div>
          </NGridItem>
        </NGrid>
      </div>

      <NDivider />

      <!-- 其他信息 -->
      <div class="section">
        <div class="section-title">{{ $t('basics.basic_info') || '基本信息' }}</div>
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:gender-male" />
                {{ $t('basics.sex') || '性别' }}
              </div>
              <div class="info-value">{{ getSexText(userData) }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:calendar" />
                {{ $t('basics.birthday') || '生日' }}
              </div>
              <div class="info-value">{{ userData.birthday || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:map-pin" />
                {{ $t('basics.native_place') || '籍贯' }}
              </div>
              <div class="info-value">{{ userData.nativePlace || '-' }}</div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <div class="info-label">
                <i class="i-tabler:home" />
                {{ $t('basics.current_address') || '现住址' }}
              </div>
              <div class="info-value">{{ userData.currentAddress || '-' }}</div>
            </div>
          </NGridItem>
        </NGrid>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton type="primary" @click="handleEdit">
          <template #icon>
            <i class="i-tabler:edit" />
          </template>
          编辑
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.user-modal-content {
  padding: 8px 0;
}

.user-header {
  text-align: center;
  padding: 16px 0;

  .user-avatar {
    margin-bottom: 12px;
  }

  .user-name {
    font-size: 20px;
    font-weight: 600;
    color: #34365f;
    margin-bottom: 6px;
  }

  .user-position {
    color: var(--text-2);
    margin-bottom: 10px;
  }
}

.section {
  padding: 8px 0;

  .section-title {
    font-size: 14px;
    font-weight: 600;
    color: #34365f;
    margin-bottom: 12px;
    padding-left: 8px;
    border-left: 3px solid #18a058;
  }
}

.info-item {
  .info-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--text-3);
    margin-bottom: 4px;

    i {
      font-size: 14px;
    }
  }

  .info-value {
    font-size: 13px;
    color: var(--text-2);
    word-break: break-all;
  }
}
</style>
