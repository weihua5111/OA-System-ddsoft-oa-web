<script lang="ts" setup>
import { computed } from 'vue';
import { useRouterPush } from '@/hooks/common/router';
import { $t } from '@/locales';

const props = defineProps<Props>();

defineOptions({ name: 'ExceptionBase' });

type ExceptionType = '403' | '404' | '500';

interface Props {
  /**
   * Exception type
   *
   * - 403: no permission
   * - 404: not found
   * - 500: service error
   */
  type: ExceptionType;
}

const { routerPushByKey } = useRouterPush();

const iconMap: Record<ExceptionType, string> = {
  '403': 'no-permission',
  '404': 'not-found',
  '500': 'service-error'
};

const icon = computed(() => iconMap[props.type]);

/**
 * 20260830-陈伟华-修复：403/500 异常页点击「访问系统」时使用浏览器原生刷新跳转，
 * 避免 SPA 路由跳转时权限状态未同步导致再次 403。
 * 原因：SPA 内部路由跳转不会重新加载应用，token/权限状态可能已过期但未刷新；
 * 回车/刷新后浏览器重新初始化，从 storage 重新读取 token，状态同步，因此正常。
 */
function handleAccessSystem() {
  if (props.type === '403' || props.type === '500') {
    // 强制刷新回首页，确保权限状态重新同步
    window.location.href = window.location.origin + window.location.pathname;
  } else {
    routerPushByKey('root');
  }
}
</script>

<template>
  <div class="size-full min-h-520px flex-col-center gap-24px overflow-hidden">
    <div class="flex text-400px text-primary">
      <SvgIcon :local-icon="icon" />
    </div>
    <NButton type="primary" @click="handleAccessSystem">{{ $t('common.accessSystem') }}</NButton>
  </div>
</template>

<style scoped></style>
