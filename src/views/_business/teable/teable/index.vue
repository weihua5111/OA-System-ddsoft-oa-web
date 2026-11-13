<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import {
  createTeableBase,
  deleteTeableBase,
  fetchTeableBases,
  fetchTeableSpaces,
  fetchTeableStatus
} from '@/service/api/teable';
import type { TeableBase, TeableSpace, TeableStatus } from '@/service/api/teable';
import { useAuth } from '@/hooks/business/auth';
import { TEABLE_PERMS } from '../perms';

defineOptions({ name: 'TeableWorkspace' });

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const status = ref<TeableStatus | null>(null);
const bases = ref<TeableBase[]>([]);
const spaces = ref<TeableSpace[]>([]);
const showCreate = ref(false);
const creating = ref(false);
const createForm = ref<{ spaceId: string | null; name: string }>({ spaceId: null, name: '' });

async function loadStatus() {
  const { data } = await fetchTeableStatus();
  status.value = data;
}
async function loadBases() {
  loading.value = true;
  try {
    const { data, error } = await fetchTeableBases();
    if (error) {
      message.error(error.message || '加载数据库列表失败');
      bases.value = [];
      return;
    }
    bases.value = Array.isArray(data) ? data : [];
  } finally {
    loading.value = false;
  }
}
async function loadSpaces() {
  const { data } = await fetchTeableSpaces();
  spaces.value = Array.isArray(data) ? data : [];
}
function openCreate() {
  createForm.value = { spaceId: spaces.value[0]?.id ?? null, name: '' };
  showCreate.value = true;
  if (!spaces.value.length) loadSpaces();
}
async function submitCreate() {
  if (!createForm.value.spaceId) {
    message.warning('请选择空间');
    return;
  }
  creating.value = true;
  try {
    const { error } = await createTeableBase({
      spaceId: createForm.value.spaceId,
      name: createForm.value.name || undefined
    });
    if (error) {
      message.error(error.message || '创建失败');
      return;
    }
    message.success('数据库已创建');
    showCreate.value = false;
    await loadBases();
  } finally {
    creating.value = false;
  }
}
async function removeBase(base: TeableBase) {
  const { error } = await deleteTeableBase(base.id);
  if (error) {
    message.error(error.message || '删除失败');
    return;
  }
  message.success('已删除');
  await loadBases();
}
function openBase(base: TeableBase) {
  router.push(`/teable/base/${base.id}`);
}

onMounted(async () => {
  await loadStatus();
  if (status.value?.reachable) await Promise.all([loadBases(), loadSpaces()]);
});
</script>

<template>
  <div class="teable-workspace">
    <div class="tw-header">
      <div>
        <h2 class="tw-title">多维表格</h2>
        <p class="tw-subtitle">基于 Teable 的在线数据库，支持多视图、字段类型与分享嵌入</p>
      </div>
      <NButton
        v-if="hasAuth(TEABLE_PERMS.baseAdd.code)"
        type="primary"
        :disabled="!status?.reachable"
        @click="openCreate"
      >
        新建数据库
      </NButton>
    </div>
    <NCard v-if="status && !status.reachable" class="tw-status" :bordered="false">
      <NSpace align="center">
        <NTag type="warning" size="small">未就绪</NTag>
        <span v-if="!status.enabled">Teable 集成已禁用（flowengine.teable.enabled=false）</span>
        <span v-else-if="!status.configured">未配置 API key：请设置环境变量 TEABLE_API_KEY（服务端持有）</span>
        <span v-else>Teable 服务不可达（{{ status.apiUrl }}）{{ status.error ? '：' + status.error : '' }}</span>
      </NSpace>
    </NCard>
    <NSpin :show="loading">
      <NEmpty v-if="!loading && !bases.length" description="暂无数据库，点击右上角新建" class="tw-empty" />
      <div v-else class="tw-grid">
        <NCard v-for="base in bases" :key="base.id" class="tw-base-card" hoverable @click="openBase(base)">
          <div class="tw-base-name">{{ base.name || '未命名数据库' }}</div>
          <div class="tw-base-meta">
            <NTag size="tiny" :bordered="false">{{ base.role || '成员' }}</NTag>
            <span class="tw-base-id">{{ base.id }}</span>
          </div>
          <template #footer>
            <NSpace justify="end" @click.stop>
              <NPopconfirm v-if="hasAuth(TEABLE_PERMS.baseRemove.code)" @positive-click="removeBase(base)">
                <template #trigger><NButton size="tiny" quaternary type="error">删除</NButton></template>
                确认删除数据库「{{ base.name }}」？其中所有表与记录将被归档。
              </NPopconfirm>
            </NSpace>
          </template>
        </NCard>
      </div>
    </NSpin>
    <NModal v-model:show="showCreate" preset="card" title="新建数据库" class="tw-modal" :mask-closable="false">
      <NForm label-placement="top">
        <NFormItem label="所属空间">
          <NSelect
            v-model:value="createForm.spaceId"
            :options="spaces.map(s => ({ label: s.name, value: s.id }))"
            placeholder="选择空间"
          />
        </NFormItem>
        <NFormItem label="数据库名称">
          <NInput v-model:value="createForm.name" placeholder="留空则使用默认名称" maxlength="60" />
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
.teable-workspace {
  padding: 16px;
}
.tw-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}
.tw-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}
.tw-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--n-text-color-3, #999);
}
.tw-status {
  margin-bottom: 16px;
}
.tw-empty {
  padding: 64px 0;
}
.tw-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.tw-base-card {
  cursor: pointer;
}
.tw-base-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
}
.tw-base-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tw-base-id {
  font-size: 12px;
  color: var(--n-text-color-3, #999);
}
.tw-modal {
  width: 420px;
}
</style>
