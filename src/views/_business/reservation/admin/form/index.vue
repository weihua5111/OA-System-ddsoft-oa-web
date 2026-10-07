<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 表单设计页 /reservation/admin/form：三段表单（申请/服务/评价）分开编辑。
 * 项目现有 form-create 设计器接入点在 form-create-designer 组件；
 * 当前以规则 JSON 编辑器承载，保存时后端版本号 +1（版本由后端维护，前端只提交 rules）。
 *
 * 依赖：formDefApi。
 */
import { onMounted, ref } from 'vue';
import { NButton, NInput, NPopconfirm } from 'naive-ui';
import { formDefApi } from '@/service/api/reservation';

const rows = ref<Api.Reservation.ConfigRow[]>([]);
const editing = ref<{ id?: string; name: string; rules: string }>({ name: '', rules: '[]' });
const saving = ref(false);

async function load() {
  const res = await formDefApi.page({ pageNum: 1, pageSize: 50 });
  rows.value = res.data?.rows ?? [];
}

function edit(row: Api.Reservation.ConfigRow) {
  editing.value = { id: row.id, name: row.name, rules: row.remark ?? '[]' };
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  // rules 字段合法性在这里做一次 JSON 解析兜底，真正的 schema 校验在后端保存时进行
  let rules: unknown = [];
  try {
    rules = JSON.parse(editing.value.rules || '[]');
  } catch {
    saving.value = false;
    return;
  }
  const res = await formDefApi.save({ id: editing.value.id, name: editing.value.name, rules });
  saving.value = false;
  if (!res.error) {
    editing.value = { name: '', rules: '[]' };
    load();
  }
}

async function remove(row: Api.Reservation.ConfigRow) {
  const res = await formDefApi.remove(row.id);
  if (!res.error) load();
}

onMounted(load);
</script>

<template>
  <div class="fd">
    <div class="fd__list">
      <div v-for="r in rows" :key="r.id" class="fd__row">
        <span class="fd__name">{{ r.name }}</span>
        <span class="fd__ops">
          <NButton quaternary type="primary" size="tiny" @click="edit(r)">edit</NButton>
          <NPopconfirm @positive-click="() => remove(r)">
            <template #trigger>
              <NButton quaternary type="error" size="tiny">del</NButton>
            </template>
            confirm?
          </NPopconfirm>
        </span>
      </div>
    </div>

    <div class="fd__editor">
      <NInput
        :value="editing.name ?? ''"
        size="small"
        placeholder="name"
        @update:value="(v: string) => (editing.name = v)"
      />
      <NInput
        class="fd__rules"
        :value="editing.rules ?? '[]'"
        type="textarea"
        :rows="12"
        :input-props="{ spellcheck: false }"
        @update:value="(v: string) => (editing.rules = v)"
      />
      <NButton type="primary" size="small" :loading="saving" @click="save">save (+version)</NButton>
    </div>
  </div>
</template>

<style scoped>
.fd {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
}
.fd__row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: #fff;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 13px;
}
.fd__ops button {
  border: none;
  background: transparent;
  color: var(--rsv-primary, #0ea5e9);
  cursor: pointer;
  font-size: 12px;
  padding: 0 4px;
}
.fd__ops .is-danger {
  color: #dc2626;
}
.fd__editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #fff;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  padding: 16px;
}
.fd__editor input {
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  padding: 7px 10px;
}
.fd__editor textarea {
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  padding: 10px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  resize: vertical;
}
.fd__editor button {
  align-self: flex-end;
  border: none;
  background: var(--rsv-primary, #0ea5e9);
  color: #fff;
  border-radius: 6px;
  padding: 8px 20px;
  cursor: pointer;
}
</style>
