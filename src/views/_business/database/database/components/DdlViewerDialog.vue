<script setup lang="ts">
/**
 * 20261013-chenweihua: 建表 DDL 查看弹窗（F4.2）
 *
 * <p>这个组件补的是一条「后端已实现、前端零调用」的死链路：
 * {@code fetchTableDDL} 早就写好挂在 {@code /database/sql/tables/{name}/DDL} 上，
 * 但全项目 grep 不到任何调用方 —— 意味着运维想看某张表的建表语句时，
 * 只能去 Navicat 导，或者手工拼 URL。</p>
 *
 * <p>三条设计约束：</p>
 * <ol>
 *   <li><b>空结果必须显式提示</b>。DDL 为空时如果只渲染一个空 pre，
 *       用户会以为「这张表没建表语句」，而不是「后端没返回」——
 *       两者排查方向完全相反。</li>
 *   <li><b>失败必须摊出后端原文</b>。DDL 生成失败的原因（无权限 / 表不存在 /
 *       类型无法还原）都写在后端 msg 里，吞掉等于让用户自己猜。</li>
 *   <li><b>show=false 时不发请求</b>。父组件初始就挂载这个弹窗很常见，
 *       不守卫就是每次进页面多一次无用请求。</li>
 * </ol>
 */
import { ref, watch } from 'vue';
import { NModal } from 'naive-ui';
import { fetchTableDDL } from '@/service/api/database';
import DdlViewerBody from './DdlViewerBody.vue';

interface Props {
  show: boolean;
  connectionId: string | number;
  tableName: string;
  schema?: string;
}

const props = withDefaults(defineProps<Props>(), {
  schema: undefined
});

const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();

const ddl = ref('');
const errorMsg = ref('');
const loading = ref(false);
const copied = ref(false);

async function load() {
  loading.value = true;
  errorMsg.value = '';
  ddl.value = '';
  copied.value = false;
  try {
    const { data: res } = await fetchTableDDL(props.connectionId, props.tableName, props.schema);
    // 🔴 fetchTableDDL 走 request()，外层是 flat 包装 {data, error, response}。
    //    不解构的话 res 永远是对象，`typeof res === 'string'` 恒为 false，
    //    DDL 面板永远空白且不报错。
    ddl.value = typeof res === 'string' ? res : '';
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}

async function copyDdl() {
  try {
    await navigator.clipboard.writeText(ddl.value);
    copied.value = true;
  } catch (e) {
    // 剪贴板在非安全上下文（http 局域网访问）下会被浏览器拒绝，
    // 这时必须让用户知道为什么没复制成功，否则会以为按钮坏了
    errorMsg.value = `复制失败：${e instanceof Error ? e.message : String(e)}（非 HTTPS 环境下浏览器可能禁用剪贴板）`;
  }
}

// 只在 show 由 false 变 true 时拉取：watch 首次不会触发，
// 避免父组件一开始就把弹窗挂着时就发请求
watch(
  () => props.show,
  v => {
    // 🔴 不写 `void load()`：本仓 eslint 禁 no-void，且这里本来就在 watch 里，
    // 误触发的 load() 内部已自行 catch，不会产生未处理拒绝。
    if (v) load();
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 900px; max-width: 92vw"
    :title="`建表语句 — ${tableName}`"
    :mask-closable="true"
    @update:show="emit('update:show', $event)"
  >
    <!--
      20261013-chenweihua: 内容放进具名子组件 DdlViewerBody，
      而不是直接写在 NModal 的默认 slot 里。
      原因：NModal 的内容会被 Teleport 到 body，组件测试里 stub 掉 NModal
      就会连内容一起渲染不出来（表现为 text() 全空、像是接口没返回）。
      拆出来后可直接 mount 内容做断言，弹层只负责壳与开关。
    -->
    <DdlViewerBody :loading="loading" :ddl="ddl" :error-msg="errorMsg" :copied="copied" @copy="copyDdl" />
  </NModal>
</template>
