<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Coin } from '@element-plus/icons-vue';
import { type AvueFieldVO, fetchMetaFields } from '@/service/api/avue/binding';

const props = defineProps<{
  /** 表单 key（fd_<formId>） */
  formKey: string;
  /** 物理表名；空串表示表单尚未发布 */
  tableName: string;
  /** 当前选中字段的 prop（fc-designer @active 事件的 rule.field） */
  activeProp: string | null;
}>();

/** 字段缓存：prop → 物理列元数据（同一表单同一物理表只拉一次） */
const fieldMap = ref<Record<string, AvueFieldVO>>({});
let loadedFormKey = '';

/**
 * 20261003-chenweihua：formKey 切换、或 tableName 由空变有值（首次发布/换物理表）
 * 时懒加载一次字段映射。仅依赖 formKey 会让"发布成功后预览不刷新"，故同时监听
 * tableName（发布动作必然改变它）；未发布（tableName 为空）不拉取。
 */
watch(
  [() => props.formKey, () => props.tableName],
  ([key]) => {
    fieldMap.value = {};
    loadedFormKey = '';
    if (!key || !props.tableName) return;
    fetchMetaFields({ source: 'form', formKey: key })
      .then(({ data, error }) => {
        if (error || !data || key !== props.formKey) return; // 响应到达时校验仍是当前表单，防慢请求覆盖新表单
        fieldMap.value = Object.fromEntries(data.map(f => [f.prop, f]));
        loadedFormKey = key;
      })
      .catch(() => undefined); // 拉取失败仅降级为不显示映射，不打扰设计器
  },
  { immediate: true }
);

const mapped = computed<AvueFieldVO | null>(() => {
  if (!props.activeProp || !props.formKey || loadedFormKey !== props.formKey) return null;
  const f = fieldMap.value[props.activeProp];
  return f && f.physicalColumn ? f : null;
});
</script>

<template>
  <!--
 20261003-chenweihua：字段属性面板"物理列映射预览"挂件（计划 C1）
       展示当前选中字段发布后对应的物理列：fe_frm_xxx.f_yyy | VARCHAR(255) | 必填
       数据来源 B3 /avue/meta/fields（只读，懒加载并缓存，不写任何后端）；
       未发布（父级未拿到物理表名）时提示"发布后生成"，不打断设计器。 
-->
  <span v-if="tableName" class="physical-column-preview" title="字段物理列映射预览">
    <ElIcon><Coin /></ElIcon>
    <template v-if="activeProp">
      <span v-if="mapped" class="pc-map">
        {{ tableName }}.{{ mapped.physicalColumn }}&nbsp;|&nbsp;{{ mapped.dbType }}&nbsp;|&nbsp;{{
          mapped.required ? '必填' : '选填'
        }}
      </span>
      <span v-else class="pc-pending">该字段发布后生成物理列</span>
    </template>
    <span v-else class="pc-hint">选中字段查看物理列映射</span>
  </span>
  <span v-else-if="activeProp" class="physical-column-preview pc-pending" title="尚未发布，发布后自动生成物理表">
    <ElIcon><Coin /></ElIcon>
    发布后生成物理列
  </span>
</template>

<style scoped>
.physical-column-preview {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 8px;
  font-size: 12px;
  color: #909399;
  vertical-align: middle;
}
.physical-column-preview .el-icon {
  font-size: 12px;
}
.pc-map {
  font-family: Consolas, Monaco, monospace;
  color: #606266;
}
.pc-pending {
  color: #e6a23c;
}
.pc-hint {
  color: #c0c4cc;
}
</style>
