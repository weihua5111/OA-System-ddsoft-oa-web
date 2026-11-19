<script lang="ts" setup>
/**
 * 顶栏搜索入口
 * 点击后直接进入门户搜索页（/portal/portal/search），不再弹出搜索弹框。
 * 之所以改成跳页：门户搜索页支持完整的筛选与结果列表，比弹框更能覆盖检索需求。
 */
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

// 20261119-chenweihua：宿主实例可选开关——应用中心页头搜索按钮点击后新浏览器标签页打开门户搜索页（用户要求）；
// 顶栏实例不传该 prop，保持原同标签页跳转
const props = defineProps<{ newTab?: boolean }>();

defineOptions({ name: 'GlobalSearch' });

const router = useRouter();

function goSearch() {
  // 20261119-chenweihua：newTab 时 resolve 出带 base 的完整 href 新标签打开（noopener 切断 opener）；否则原 push
  if (props.newTab) {
    window.open(router.resolve({ name: 'portal_portal_search' }).href, '_blank', 'noopener');
    return;
  }
  router.push({ name: 'portal_portal_search' });
}
</script>

<template>
  <ButtonIcon :tooltip-content="$t('common.search')" @click="goSearch">
    <icon-uil-search />
  </ButtonIcon>
</template>

<style lang="scss" scoped></style>
