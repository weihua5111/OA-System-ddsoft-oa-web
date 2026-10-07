<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 故障分类页 /reservation/admin/fault-code：树形分类维护（工单/报修场景知识库的检索维度）。
 * 树接口返回 FaultCode[]，编辑只改名称与父子关系；前端不做层级校验。
 *
 * 依赖：faultCodeApi.tree / save / remove。
 */
import { onMounted, ref } from 'vue';
import { NButton, NEmpty, NInput, NPopconfirm } from 'naive-ui';
import { faultCodeApi } from '@/service/api/reservation';

const tree = ref<Api.Reservation.FaultCode[]>([]);
const editing = ref<Partial<Api.Reservation.FaultCode>>({});
const saving = ref(false);

async function load() {
  const res = await faultCodeApi.tree();
  tree.value = res.data ?? [];
}

function edit(node: Api.Reservation.FaultCode) {
  editing.value = { ...node };
}

function create(parentId?: string) {
  editing.value = { parentId, name: '' };
}

async function save() {
  if (saving.value || !editing.value.name) return;
  saving.value = true;
  const res = await faultCodeApi.save(editing.value as Record<string, unknown>);
  saving.value = false;
  if (!res.error) {
    editing.value = {};
    load();
  }
}

async function remove(node: Api.Reservation.FaultCode) {
  const res = await faultCodeApi.remove(node.id);
  if (!res.error) load();
}

onMounted(load);
</script>

<template>
  <div class="fc">
    <div class="fc__toolbar">
      <NButton type="primary" size="small" @click="create(undefined)">+ root</NButton>
    </div>

    <div class="fc__tree">
      <template v-for="root in tree">
        <div :key="root.id" class="fc__node fc__node--root">
          <span>{{ root.name }}</span>
          <span class="fc__ops">
            <NButton quaternary type="primary" size="tiny" @click="edit(root)">edit</NButton>
            <NButton quaternary type="primary" size="tiny" @click="create(root.id)">+ child</NButton>
            <NPopconfirm @positive-click="() => remove(root)">
              <template #trigger>
                <NButton quaternary type="error" size="tiny">del</NButton>
              </template>
              confirm?
            </NPopconfirm>
          </span>
        </div>
        <div v-for="c in root.children ?? []" :key="c.id" class="fc__node fc__node--child">
          <span>{{ c.name }}</span>
          <span class="fc__ops">
            <NButton quaternary type="primary" size="tiny" @click="edit(c)">edit</NButton>
            <NPopconfirm @positive-click="() => remove(c)">
              <template #trigger>
                <NButton quaternary type="error" size="tiny">del</NButton>
              </template>
              confirm?
            </NPopconfirm>
          </span>
        </div>
      </template>
      <NEmpty v-if="!tree.length" description="no fault codes" class="fc__empty" />
    </div>

    <div v-if="editing.name !== undefined" class="fc__editor">
      <NInput
        :value="editing.name ?? ''"
        size="small"
        placeholder="name"
        class="fc__editor-input"
        @update:value="(v: string) => (editing.name = v)"
      />
      <NButton type="primary" size="small" :loading="saving" @click="save">save</NButton>
    </div>
  </div>
</template>

<style scoped>
.fc__toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}
.fc__node {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 14px;
  background: #fff;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 13px;
}
.fc__node--child {
  margin-left: 28px;
}
.fc__ops {
  display: flex;
  align-items: center;
  gap: 2px;
}
.fc__empty {
  padding: 40px 0;
}
.fc__editor {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: flex;
  gap: 8px;
  background: #fff;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  padding: 12px;
}
.fc__editor-input {
  width: 180px;
}
</style>
