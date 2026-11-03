<script setup lang="ts">
/**
 * 《报告详情》的兼容入口
 *
 * 20261029-chenweihua：原型的《报告详情》只有**一份**实现，现在放在统计域
 * （/crms/stat/report/work-report-detail —— 版式贴原型：页头一行、批阅/抄送人员、
 * 批阅记录是卡片列表、编辑复用共享弹窗 WorkReportFormModal）。
 *
 * 这个路径保留下来只为兼容**已经发出去的旧链接**（老版本办公域「工作报告」列表
 * 跳的就是这里）：直接转跳到规范页，不在这里维护第二份页面逻辑。
 *
 * 为什么必须留着这个文件：`pnpm gen-route` 是增量生成路由的，
 * 文件一删，生成文件里的 `view.crms_office_work-report_detail` 引用就解析不到，
 * gen-route 的交叉校验会直接失败（构建挂掉）。
 */
import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';

defineOptions({ name: 'CrmOfficeWorkReportDetail' });

const route = useRoute();
const router = useRouter();

onMounted(() => {
  const raw = route.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  router.replace({
    path: '/crms/stat/report/work-report-detail',
    query: typeof id === 'string' && id ? { id } : {}
  });
});
</script>

<template>
  <div class="crm-work-report-detail__redirect">
    <NSpin :show="true" />
    <NText depth="3">《报告详情》已迁到统计报表域，正在跳转…</NText>
  </div>
</template>

<style scoped>
.crm-work-report-detail__redirect {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 24px;
}
</style>
