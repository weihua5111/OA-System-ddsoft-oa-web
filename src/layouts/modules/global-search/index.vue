<script lang="ts" setup>
/**
 * 顶栏搜索入口
 * 点击后直接进入门户搜索页（/portal/portal/search），不再弹出搜索弹框。
 * 之所以改成跳页：门户搜索页支持完整的筛选与结果列表，比弹框更能覆盖检索需求。
 */
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

defineOptions({ name: 'GlobalSearch' });

const router = useRouter();

function goSearch() {
  router.push({ name: 'portal_portal_search' });
}
</script>

<template>
  <ButtonIcon :tooltip-content="$t('common.search')" @click="goSearch">
    <icon-uil-search />
  </ButtonIcon>
</template>

<style lang="scss" scoped></style>
