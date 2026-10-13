<script setup lang="ts">
/**
 * 20261013-chenweihua: DDL 弹层的内容体（F4.2）
 *
 * <p>与 {@link DdlViewerDialog} 分开是因为 Naive UI 的 {@code NModal} 会把内容
 * Teleport 到 body —— 组件测试里一旦 stub 掉 NModal，内容跟着一起消失，
 * 断言就会得到「空文本」，看起来像接口没返回，实际是渲染位置的问题。
 * 拆出内容体后可以直接 mount 它做断言，弹层只管壳与开关。</p>
 *
 * <p>三条状态互斥且都必须可见：加载中 / 出错 / 空结果 / 正常 DDL。
 * 缺了「空结果」这一态最危险 —— 用户会把「后端没返回」误读成「这张表没建表语句」，
 * 而这两件事的排查方向完全相反。</p>
 */
import { NAlert, NButton, NCode, NSpace, NSpin } from 'naive-ui';

interface Props {
  loading?: boolean;
  ddl?: string;
  errorMsg?: string;
  copied?: boolean;
}

withDefaults(defineProps<Props>(), {
  loading: false,
  ddl: '',
  errorMsg: '',
  copied: false
});

const emit = defineEmits<{ (e: 'copy'): void }>();
</script>

<template>
  <NSpace vertical size="medium">
    <NAlert v-if="errorMsg" type="error" :show-icon="true">{{ errorMsg }}</NAlert>
    <NAlert v-else-if="!loading && !ddl" type="warning" :show-icon="true">
      没有可显示的建表语句（后端返回空）。若该表确实存在，可能是当前账号无权限，或表类型无法还原为 CREATE TABLE。
    </NAlert>
    <NSpin v-else :show="loading">
      <NCode :code="ddl" language="sql" :show-line-number="true" word-wrap />
    </NSpin>

    <NSpace justify="end">
      <NButton :disabled="!ddl" @click="emit('copy')">{{ copied ? '已复制' : '复制' }}</NButton>
    </NSpace>
  </NSpace>
</template>
