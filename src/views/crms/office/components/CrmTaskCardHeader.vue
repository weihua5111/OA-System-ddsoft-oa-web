<script setup lang="ts">
/**
 * 任务卡片统一表头
 *
 * 20261123-chenweihua：原先每张 CrmTaskCard 行内都自带一组字段标签
 * （开始时间/任务标题/…），重复且占高 —— 抽成统一表头在列表顶部渲染一次，
 * 卡片只留值。任务管理 / 订单详情任务面板 / 商机详情任务面板三处复用。
 *
 * 注意：列模板必须与 CrmTaskCard 的 grid-template-columns 保持一致，改一处要同步另一处。
 */
defineOptions({ name: 'CrmTaskCardHeader' });
</script>

<template>
  <div class="crm-task-card-header">
    <span>开始时间</span>
    <span>任务标题</span>
    <span>负责人员</span>
    <span>任务状态</span>
    <span>紧要程度</span>
    <span>完成进度</span>
    <span class="crm-task-card-header__action">操作</span>
  </div>
</template>

<style scoped>
.crm-task-card-header {
  display: grid;

  /* 与 CrmTaskCard 的列模板逐字一致，保证表头与每行各列对齐 */
  grid-template-columns: 160px minmax(180px, 1.4fr) 140px 200px 100px minmax(160px, 1fr) 80px;
  gap: 12px;
  align-items: center;
  padding: 10px 16px;
  font-size: 12px;
  color: var(--text-2);
  border-top: 1px solid var(--line-color);
  border-bottom: 1px solid var(--line-color);
}

/* 「操作」与卡片最右的详情按钮同侧对齐 */
.crm-task-card-header__action {
  justify-self: end;
}
</style>