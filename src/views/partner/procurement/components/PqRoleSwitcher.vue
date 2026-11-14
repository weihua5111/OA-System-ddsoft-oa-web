<script setup lang="ts">
// 20261115-mavis：全局演示身份切换器（九类门户身份下拉、当前身份高亮、按权限给出「进入工作台」入口）。
// 依赖：demo/identity.ts（currentIdentity / ROLE_LABEL / ROLE_LANDING / switchIdentity / can）。
// 被依赖：PqSiteHeader（对外站顶栏）与内部作业台顶栏。
// 约束：身份状态只在 demo/identity.ts 写入；切换后的落点由 switchIdentity 内部负责跳转，本组件不再自行 push，
// 避免切换与落点两处跳转打架；文案显式标注「演示身份切换」，避免与真实登录混淆。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LABEL, ROLE_LANDING, can, currentIdentity, switchIdentity } from '../../demo/identity';
import type { PortalRole } from '../../demo/identity';

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });

const emit = defineEmits<{
  change: [role: PortalRole];
}>();

const router = useRouter();

/** 下拉顺序按「访客 → 外部企业角色 → 外部个人角色 → 内部角色」排列，便于演示时按视角递进 */
const ROLE_ORDER: PortalRole[] = [
  'guest',
  'supplier',
  'dealer',
  'partner',
  'expert',
  'judge',
  'agent',
  'buyer',
  'supervisor'
];

const options = computed(() => ROLE_ORDER.map(role => ({ label: ROLE_LABEL[role], key: role })));

const currentLabel = computed(() => ROLE_LABEL[currentIdentity.value]);

/**
 * 「进入工作台」可见性：外部角色（供应商/渠道商/生态伙伴/专家/评委）落到对外工作台区才有该入口，
 * 内部角色（代理/采购方/监督）落到 OA 作业台，不在此处暴露对外工作台入口。
 * 判定优先取数据层 can()，并叠加落点前缀兜底，避免权限表尚未收录该动作时入口被误隐藏。
 */
const canEnterWorkbench = computed(
  () =>
    can(currentIdentity.value, 'workbench') || ROLE_LANDING[currentIdentity.value].startsWith('/procurement/workbench')
);

function onSelect(key: string | number): void {
  const role = String(key) as PortalRole;
  if (role === currentIdentity.value) return;
  switchIdentity(role);
  emit('change', role);
}

function goWorkbench(): void {
  router.push(ROLE_LANDING[currentIdentity.value]);
}
</script>

<template>
  <div class="pq-role" :class="{ compact: props.compact }">
    <span v-if="!props.compact" class="role-hint">演示身份切换</span>
    <NDropdown :options="options" :value="currentIdentity" trigger="click" @select="onSelect">
      <NButton size="small" class="role-trigger" title="演示身份切换">
        <span class="role-name">{{ currentLabel }}</span>
        <svg
          class="role-caret"
          viewBox="0 0 24 24"
          width="12"
          height="12"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </NButton>
    </NDropdown>
    <NButton v-if="canEnterWorkbench" size="small" type="primary" ghost @click="goWorkbench">进入工作台</NButton>
  </div>
</template>

<style scoped>
.pq-role {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.role-hint {
  font-size: 11px;
  color: var(--pv-faint);
  white-space: nowrap;
}
.role-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  color: var(--pv-text-2);
  font-size: 13px;
  transition:
    color 0.15s,
    border-color 0.15s,
    background-color 0.15s;
}
.role-trigger:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.role-name {
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.role-caret {
  color: var(--pv-faint);
}
.compact .role-name {
  max-width: 72px;
}
</style>
