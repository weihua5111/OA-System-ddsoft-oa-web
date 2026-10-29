<script lang="ts" setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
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

const router = useRouter();

const iconMap: Record<ExceptionType, string> = {
  '403': 'no-permission',
  '404': 'not-found',
  '500': 'service-error'
};

const icon = computed(() => iconMap[props.type]);

/**
 * 20261030-chenweihua-修复「点『访问系统』只回到光秃秃的 9527 端口，进不到 /wecom/workbench」。
 *
 * 原写法 `window.location.href = origin + pathname` 的问题：pathname 正是**当前这个坏掉的地址**
 * （异常页就是因为这个地址匹配不到路由才显示出来的），等于原地刷新 —— 刷完还是异常页，
 * 表现出来就是用户说的「只到了端口/9527，什么也没进去」。
 *
 * 「必须整页重载」这个前提是 20260830 的正确结论，本次保留：SPA 内部跳转不会重新初始化
 * token / 权限 / 路由表，冷启动路由未就绪时（20261009 的补充）即使 URL 变了组件也不渲染。
 * 要改的只是重载的**目标**。
 *
 * 目标取 router.resolve('/')：
 *   - 它是「应用根」而非某个页面路径，history / hash 模式和任意 VITE_BASE_URL 下都能算出正确 href，
 *     不用手工拼 origin（自己拼 base 前缀在子路径部署时要么多一层要么漏一层）；
 *   - 落到 '/' 之后由根路由的函数式 redirect（router/routes/builtin.ts 的 createRootRedirect）决定去向：
 *     dynamic 模式取后端菜单的第一个叶子，否则回退 VITE_ROUTE_HOME / '/wecom/workbench'，
 *     并按需补 _nav=1 带上后台框架 —— 即用户要的「访问 9527/wecom/workbench 这样的」。
 *
 * 用 location.replace 而非 href 赋值：把异常页从历史栈里换掉，之后点浏览器后退不会再撞回 404。
 * 另注：props.type 的联合只有 403/404/500 三个值，原先 `else routerPushByKey('root')` 是恒不可达的死分支，一并删掉。
 */
function handleAccessSystem() {
  window.location.replace(router.resolve('/').href);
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
