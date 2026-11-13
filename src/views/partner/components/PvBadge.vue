<script setup lang="ts">
// 20261113-chenweihua：演示通用语义徽章（角色/等级/状态/资质/准入/黑名单/邀请）。
import { computed } from 'vue';
import { gradeColor, gradeLabel, roleColor, roleLabel, statusColor, statusLabel } from '../demo/theme';

const props = defineProps<{
  kind: 'role' | 'grade' | 'status' | 'qual' | 'admission' | 'blacklist' | 'invitation';
  value: string;
}>();

const map: Record<string, Record<string, [string, string, string]>> = {
  role: Object.fromEntries(Object.keys(roleLabel).map(k => [k, [roleLabel[k], roleColor[k], '']])),
  grade: Object.fromEntries(Object.keys(gradeLabel).map(k => [k, [gradeLabel[k], gradeColor[k], '']])),
  status: Object.fromEntries(Object.keys(statusLabel).map(k => [k, [statusLabel[k], statusColor[k], '']])),
  qual: {
    valid: ['有效', '#2FA36B', ''],
    expiring: ['临期', '#E0A030', ''],
    expired: ['已过期', '#D64545', ''],
    revoked: ['已吊销', '#9AA6A4', '']
  },
  admission: {
    draft: ['草稿', '#6B7A78', ''],
    submitted: ['待审核', '#E0A030', ''],
    approved: ['已通过', '#2FA36B', ''],
    rejected: ['已驳回', '#D64545', ''],
    cancelled: ['已取消', '#9AA6A4', '']
  },
  blacklist: {
    black: ['黑名单', '#D64545', ''],
    gray: ['灰名单', '#E0A030', ''],
    active: ['生效中', '#D64545', ''],
    released: ['已解禁', '#2FA36B', '']
  },
  invitation: {
    pending: ['待接受', '#2F6BFF', ''],
    accepted: ['已接受', '#2FA36B', ''],
    expired: ['已过期', '#9AA6A4', ''],
    cancelled: ['已取消', '#6B7A78', '']
  }
};

const conf = computed(() => map[props.kind]?.[props.value] ?? [props.value, '#6B7A78', '']);
</script>

<template>
  <span class="pv-badge" :style="{ color: conf[1], background: `${conf[1]}12`, borderColor: `${conf[1]}2E` }">
    {{ conf[0] }}
  </span>
</template>

<style scoped>
.pv-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.7;
  border: 1px solid;
  white-space: nowrap;
}
</style>
