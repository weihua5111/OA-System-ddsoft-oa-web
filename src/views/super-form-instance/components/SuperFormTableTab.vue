<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表格 tab
 * <p>
 * 不自建表格：直接复用 avue 的运行时组件 {@code @/views/avuetable/crud/index.vue}
 * （即 {@code /avue-config/preview/:id} 用的那一个），所以列定义、搜索栏、
 * 新增/编辑弹窗、导出等交互与 avue 表格页完全一致。
 * <p>
 * 唯一的差别是数据源：avue 组件只认 {@code CrudDataSource} 契约，
 * 这里注入超级表单实例的数据源实现（读写实例专属物理表
 * {@code /superform/instance/{instanceId}/table/{configId}/*}），
 * 因此只显示在这个实例里新建的行。
 * <p>
 * 20261108-chenweihua 重构：原先是给 avue 组件传 {@code instance-id}、
 * 由组件内部用 {@code isInstanceMode} 分支切换 —— 通用组件里写进了具体业务。
 * 现在组件侧零业务知识，实例侧只负责提供数据源。
 */
import { computed, ref } from 'vue';
import AvueTableCrud from '@/views/avuetable/crud/index.vue';
import { createSuperFormTableDataSource } from './superFormTableDataSource';

const props = defineProps<{
  /** 实例 ID */
  instanceId: string;
  /** 绑定的 avue 表格配置 ID（超级表单配置里的 table_id） */
  configId: string;
}>();

defineOptions({ name: 'SuperFormTableTab' });

/**
 * 数据源实例。
 * <p>
 * 用 computed 而不是直接调用：实例 ID / 配置 ID 变化时（如切换实例）要重建数据源，
 * 否则 avue 组件里缓存的旧闭包会继续指向老实例。
 */
const dataSource = computed(() => createSuperFormTableDataSource(props.instanceId, props.configId));

/** avue 运行时组件实例：页面顶部的操作条通过它触发表格的动作 */
const crudRef = ref<InstanceType<typeof AvueTableCrud> | null>(null);

/**
 * 20261108-chenweihua：把表格的动作暴露给外层。
 * <p>
 * 表格自己的工具栏（新增 / 刷新 / 导入 / 导出）已经回到表格右上角，
 * 与 avue 的刷新 / 列 / 搜索 / 网格图标按钮同一行，这里只是留一个对外入口，
 * 供将来页面级操作复用。
 */
defineExpose({
  /** 新增一行（走 avue 自己的新增弹窗） */
  openCreate: () => crudRef.value?.onAddRow?.(),
  /** 刷新当前页数据 */
  refresh: () => crudRef.value?.refresh?.(),
  /** 导出 */
  exportRows: () => crudRef.value?.onExport?.()
});
</script>

<template>
  <div class="super-form-table-tab">
    <!--
 20261108-chenweihua：show-title=false —— 表格名已经出现在左侧竖排 tab 上，
         工具栏里再显示一遍是重复的（浏览器批注 3：此处临时不显示）；
         工具栏保持 avue 原样 ——「新增 / 刷新 / 导入 / 导出」在表格右上角，与 avue 的刷新 / 列 / 搜索 / 网格图标按钮同一行、整体右对齐（浏览器批注 1、2：新建等操作按钮应该在表格的右上角，不要跑到页面顶部）
-->
    <AvueTableCrud ref="crudRef" :data-source="dataSource" :avue-config-id="configId" :show-title="false" embedded />
  </div>
</template>

<style scoped>
.super-form-table-tab {
  width: 100%;
  /* 20261108-chenweihua：页签内容区高度固定，表格块撑满并在区内滚动 */
  height: 100%;
  /* 20261108-chenweihua：底部只留 8px（浏览器批注：底部不要那么大的间距），各 tab 口径一致 */
  box-sizing: border-box;
  padding-bottom: 8px;
}
/*
20261108-chenweihua：avue 运行时组件默认有 min-height: 400px，内容区变矮后会溢出，
   这里放开下限并让整块在内容区里滚动；工具栏那一行 sticky，
   表格滚动时「新增/刷新/导出 + 图标」仍然看得见、点得到。
   要让 height: 100% 一路传下去，链上每一层都得有确定高度。
*/
.super-form-table-tab :deep(.avue-runtime-page),
.super-form-table-tab :deep(.n-card),
.super-form-table-tab :deep(.n-card-content),
.super-form-table-tab :deep(.n-spin-container),
.super-form-table-tab :deep(.n-spin-content) {
  height: 100%;
}
.super-form-table-tab :deep(.avue-crud-container) {
  min-height: 0;
  height: 100%;
  overflow: auto;
}
.super-form-table-tab :deep(.avue-crud__header) {
  position: sticky;
  top: 0;
  z-index: 2;
  /*
  背景不能写 var(--n-color)：在这个上下文里它是 naive 的**主色**（蓝色），
  会把整条工具栏染成蓝底。继承父级（el-card__body）的背景最稳，
  深色主题也跟着对。
  */
  background-color: inherit;
}
</style>
