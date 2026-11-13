<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import {
  createTeableTable,
  deleteTeableTable,
  duplicateTeableTable,
  fetchTeableBase,
  fetchTeableTables
} from '@/service/api/teable';
import type { TeableBase, TeableTable } from '@/service/api/teable';
import { useAuth } from '@/hooks/business/auth';
import { TEABLE_PERMS } from '../perms';

defineOptions({ name: 'TeableBase' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const baseId = String(route.params.baseId || '');

const loading = ref(false);
const base = ref<TeableBase | null>(null);
const tables = ref<TeableTable[]>([]);
const showCreate = ref(false);
const creating = ref(false);
const newName = ref('');

async function load() {
  loading.value = true;
  try {
    const [b, t] = await Promise.all([fetchTeableBase(baseId), fetchTeableTables(baseId)]);
    base.value = b.data;
    if (t.error) {
      message.error(t.error.message || '加载表列表失败');
      tables.value = [];
      return;
    }
    tables.value = Array.isArray(t.data) ? t.data : [];
  } finally {
    loading.value = false;
  }
}
async function submitCreate() {
  if (!newName.value.trim()) {
    message.warning('请输入表名');
    return;
  }
  creating.value = true;
  try {
    const { error } = await createTeableTable(baseId, { name: newName.value.trim() });
    if (error) {
      message.error(error.message || '创建失败');
      return;
    }
    message.success('表已创建');
    showCreate.value = false;
    newName.value = '';
    await load();
  } finally {
    creating.value = false;
  }
}
async function removeTable(t: TeableTable) {
  const { error } = await deleteTeableTable(baseId, t.id);
  if (error) {
    message.error(error.message || '删除失败');
    return;
  }
  message.success('已删除');
  await load();
}
async function duplicateTable(t: TeableTable) {
  const { error } = await duplicateTeableTable(baseId, t.id, { name: `${t.name} 副本` });
  if (error) {
    message.error(error.message || '复制失败');
    return;
  }
  message.success('已复制');
  await load();
}
function openTable(t: TeableTable) {
  router.push(`/teable/table/${t.id}`);
}

onMounted(load);
</script>

<template>
  <div class="teable-base">
    <div class="tb-header">
      <NSpace align="center">
        <NButton quaternary size="small" @click="router.push('/teable/workspace')">← 工作空间</NButton>
        <h2 class="tb-title">{{ base?.name || '数据库' }}</h2>
      </NSpace>
      <NButton v-if="hasAuth(TEABLE_PERMS.tableAdd.code)" type="primary" @click="showCreate = true">新建表</NButton>
    </div>
    <NSpin :show="loading">
      <NEmpty v-if="!loading && !tables.length" description="暂无数据表，点击右上角新建" class="tb-empty" />
      <div v-else class="tb-grid">
        <NCard v-for="t in tables" :key="t.id" class="tb-card" hoverable @click="openTable(t)">
          <div class="tb-name">{{ t.name }}</div>
          <div class="tb-desc">{{ t.description || '无描述' }}</div>
          <template #footer>
            <NSpace justify="end" @click.stop>
              <NButton v-if="hasAuth(TEABLE_PERMS.tableAdd.code)" size="tiny" quaternary @click="duplicateTable(t)">
                复制
              </NButton>
              <NPopconfirm v-if="hasAuth(TEABLE_PERMS.tableRemove.code)" @positive-click="removeTable(t)">
                <template #trigger><NButton size="tiny" quaternary type="error">删除</NButton></template>
                确认删除表「{{ t.name }}」？
              </NPopconfirm>
            </NSpace>
          </template>
        </NCard>
      </div>
    </NSpin>
    <NModal v-model:show="showCreate" preset="card" title="新建表" class="tb-modal" :mask-closable="false">
      <NForm label-placement="top">
        <NFormItem label="表名称">
          <NInput v-model:value="newName" placeholder="如：客户信息" maxlength="60" @keyup.enter="submitCreate" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" :loading="creating" @click="submitCreate">创建</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.teable-base {
  padding: 16px;
}
.tb-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.tb-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}
.tb-empty {
  padding: 64px 0;
}
.tb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.tb-card {
  cursor: pointer;
}
.tb-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 6px;
}
.tb-desc {
  font-size: 13px;
  color: var(--n-text-color-3, #999);
}
.tb-modal {
  width: 420px;
}
</style>
