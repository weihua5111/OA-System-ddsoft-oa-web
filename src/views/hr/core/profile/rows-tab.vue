<script setup lang="ts">
// 20261115-chenweihua：档案行项目页签通用件（教育/履历/家庭）。HrCrudTable 只读展示，
// 有编辑权时经 NModal+HrForm rows 整套编辑该员工的记录；持久化与留痕由父级统一收口（emit save）。
// 依赖：共享组件 hr-crud-table/hr-form。被依赖：profile.vue。
import { computed, ref, watch } from 'vue';
import HrCrudTable from '../../components/hr-crud-table.vue';
import type { HrColumn } from '../../components/hr-crud-table.vue';
import HrForm from '../../components/hr-form.vue';
import type { HrRowColumn, HrSection } from '../../components/hr-form.vue';

const props = defineProps<{
  rows: Record<string, any>[];
  columns: HrColumn[];
  searchKeys: string[];
  rowColumns: HrRowColumn[];
  title: string;
  canEdit: boolean;
}>();
const emit = defineEmits<{ (e: 'save', rows: Record<string, any>[]): void }>();

// 20261115-chenweihua：编辑态持克隆而非 hdb 共享行——取消即丢弃，避免受控表单半成品污染真源。
const editing = ref<Record<string, any>[] | null>(null);
// 20261115-chenweihua：R29——授权收回兜底：行项目编辑模态开着时编辑权被收回即丢弃克隆关闭，
// 与基本信息页签/薪酬页签的授权收回回退同口径。
watch(
  () => props.canEdit,
  v => {
    if (!v) editing.value = null;
  }
);
const sections = computed<HrSection[]>(() => [
  {
    title: `${props.title}（可增删行）`,
    fields: [{ key: 'items', label: props.title, type: 'rows', rowColumns: props.rowColumns }]
  }
]);
const model = computed(() => ({ items: editing.value ?? [] }));
function startEdit() {
  editing.value = props.rows.map(r => ({ ...r }));
}
function setModel(v: Record<string, any>) {
  editing.value = v.items ?? [];
}
function onShow(v: boolean) {
  if (!v) editing.value = null;
}
function save() {
  emit('save', editing.value ?? []);
  editing.value = null;
}
</script>

<template>
  <div class="pf-rows">
    <!-- 20261119-chenweihua：页签内嵌列表，搜索行原地保留，不汇入页框标题行 -->
    <HrCrudTable :rows="rows" :columns="columns" :search-keys="searchKeys" inline-toolbar>
      <template #toolbar>
        <NButton v-if="canEdit" size="small" type="primary" @click="startEdit">编辑{{ title }}</NButton>
      </template>
    </HrCrudTable>
    <NModal :show="editing !== null" preset="card" :title="`编辑${title}`" style="width: 760px" @update:show="onShow">
      <HrForm v-if="editing !== null" :sections="sections" :model-value="model" @update:model-value="setModel" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="editing = null">取消</NButton>
          <NButton type="primary" @click="save">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.pf-rows {
  display: flex;
  flex-direction: column;
}
</style>
