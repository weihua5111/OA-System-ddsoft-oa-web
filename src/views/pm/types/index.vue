<script setup lang="ts">
// 20261127-chenweihua：类型配置页——类型表 CRUD + 发布（version+1）+ 六份配置编辑抽屉
import { computed, reactive, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { AddOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import { pmTypeApi } from '@/service/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import type { PmProjectType } from '@/types/api/pm';
import ConfigEditor from './components/ConfigEditor.vue';
import { defaultConfigJson } from './components/config/model';

const message = useMessage();
const dialog = useDialog();

const rows = ref<PmProjectType[]>([]);
const loading = ref(false);
const loadError = ref(false);
const keyword = ref('');
const statusFilter = ref<string | null>(null);
const statusOptions = [
  { label: '启用', value: '0' },
  { label: '停用', value: '1' }
];

const builtinCount = computed(() => rows.value.filter(r => r.isBuiltin === '1').length);

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = false;
  try {
    const data = await pmTypeApi.list({
      name: keyword.value.trim() || undefined,
      status: statusFilter.value ?? undefined
    });
    rows.value = data ?? [];
  } catch {
    // 业务错误全局已提示，这里只落错误态
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}
load();

/* ---------------- 配置编辑器 ---------------- */

const editorShow = ref(false);
const editorId = ref<string | null>(null);

function openEditor(row: PmProjectType): void {
  editorId.value = row.id;
  editorShow.value = true;
}

/* ---------------- 新建 / 编辑基本信息 ---------------- */

const metaShow = ref(false);
// 20261127-chenweihua：naive 弹框 teleport 到 body，scoped 类够不到，宽度走脚本常量绑定（同 admission.vue 口径）
const metaModalStyle = { width: '520px' };
const metaSaving = ref(false);
const editingId = ref<string | null>(null);
const editingVersion = ref<number | undefined>(undefined);
const formRef = ref<FormInst | null>(null);
const metaForm = reactive({ typeCode: '', name: '', icon: 'mdi:briefcase-outline', description: '', status: '0' });
const metaRules: FormRules = {
  typeCode: [
    { required: true, message: '请输入类型编码', trigger: ['input', 'blur'] },
    { max: 8, message: '类型编码最多 8 个字符', trigger: ['input', 'blur'] }
  ],
  name: { required: true, message: '请输入类型名称', trigger: ['input', 'blur'] }
};

function openCreate(): void {
  editingId.value = null;
  editingVersion.value = undefined;
  Object.assign(metaForm, { typeCode: '', name: '', icon: 'mdi:briefcase-outline', description: '', status: '0' });
  metaShow.value = true;
}

function openEdit(row: PmProjectType): void {
  editingId.value = row.id;
  editingVersion.value = row.version;
  Object.assign(metaForm, {
    typeCode: row.typeCode,
    name: row.name,
    icon: row.icon || 'mdi:briefcase-outline',
    description: row.description || '',
    status: row.status || '0'
  });
  metaShow.value = true;
}

async function submitMeta(): Promise<void> {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  metaSaving.value = true;
  try {
    if (editingId.value) {
      await pmTypeApi.update({
        id: editingId.value,
        name: metaForm.name,
        icon: metaForm.icon,
        description: metaForm.description,
        status: metaForm.status,
        version: editingVersion.value
      });
      message.success('类型已更新');
      metaShow.value = false;
      load();
    } else {
      // 后端要求 configJson 合法且含工作流/角色，新建即带默认骨架，随后可进抽屉细化
      const data = await pmTypeApi.create({
        typeCode: metaForm.typeCode.trim(),
        name: metaForm.name,
        icon: metaForm.icon,
        description: metaForm.description,
        configJson: defaultConfigJson(metaForm.typeCode.trim())
      });
      if (!data) return;
      message.success('类型已创建，可继续编辑配置');
      metaShow.value = false;
      await load();
      editorId.value = data;
      editorShow.value = true;
    }
  } catch {
    // 业务错误全局已提示（编码重复 / 乐观锁冲突等）
  } finally {
    metaSaving.value = false;
  }
}

/* ---------------- 发布 / 删除 ---------------- */

function publish(row: PmProjectType): void {
  const version = row.version ?? 1;
  dialog.warning({
    title: '发布类型',
    content: `发布后「${row.name}」版本 v${version} → v${version + 1}，仅影响此后新建的项目，存量项目配置不变。确认发布？`,
    positiveText: '发布',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await pmTypeApi.publish(row.id);
        message.success(`已发布 v${version + 1}`);
        load();
      } catch {
        // 业务错误全局已提示
      }
    }
  });
}

async function doRemove(row: PmProjectType): Promise<void> {
  try {
    await pmTypeApi.remove(row.id);
    message.success('类型已删除');
    load();
  } catch {
    // 内置类型禁删等业务错误全局已提示
  }
}
</script>

<template>
  <PvPage title="类型配置" desc="项目类型聚合六份配置；发布 version+1，建项时拷贝实例化并锁定版本">
    <template #actions>
      <NButton type="primary" size="small" @click="openCreate">
        <template #icon>
          <NIcon :size="15"><AddOutline /></NIcon>
        </template>
        新建类型
      </NButton>
    </template>

    <div class="pv-panel">
      <div class="panel-head">
        <h3 class="panel-title">类型列表</h3>
        <span class="panel-extra">共 {{ rows.length }} 个 · 内置 {{ builtinCount }} 个</span>
      </div>
      <div class="toolbar">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="按名称搜索"
          clearable
          class="kw"
          @keyup.enter="load"
          @clear="load"
        >
          <template #prefix>
            <NIcon :size="14"><SearchOutline /></NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="statusFilter"
          size="small"
          clearable
          placeholder="状态"
          :options="statusOptions"
          class="status"
        />
        <NButton size="small" @click="load">
          <template #icon>
            <NIcon :size="14"><RefreshOutline /></NIcon>
          </template>
          查询
        </NButton>
      </div>

      <NSpin :show="loading">
        <NResult v-if="loadError" status="error" title="加载类型失败" description="请检查网络或稍后重试" size="small">
          <template #footer>
            <NButton size="small" @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!rows.length && !loading" description="暂无类型，点击右上角新建">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">新建类型</NButton>
          </template>
        </NEmpty>
        <table v-else class="pm-table">
          <thead>
            <tr>
              <th class="c-icon">图标</th>
              <th class="c-code">编码</th>
              <th>名称</th>
              <th class="c-ver">版本</th>
              <th class="c-src">来源</th>
              <th class="c-status">状态</th>
              <th class="c-ops">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td class="c-icon">
                <Icon :icon="row.icon || 'mdi:briefcase-outline'" class="type-icon" />
              </td>
              <td class="c-code mono">{{ row.typeCode }}</td>
              <td>
                <div class="name-cell">
                  <span class="name-main">{{ row.name }}</span>
                  <span v-if="row.description" class="name-sub">{{ row.description }}</span>
                </div>
              </td>
              <td class="c-ver">v{{ row.version ?? 1 }}</td>
              <td class="c-src">
                <NTag v-if="row.isBuiltin === '1'" size="small" :bordered="false" type="warning">内置</NTag>
                <span v-else class="custom-src">自定义</span>
              </td>
              <td class="c-status">
                <NTag size="small" :bordered="false" :type="row.status === '1' ? 'default' : 'success'">
                  {{ row.status === '1' ? '停用' : '启用' }}
                </NTag>
              </td>
              <td class="c-ops">
                <NButton size="tiny" text type="primary" @click="openEditor(row)">配置</NButton>
                <NButton size="tiny" text type="primary" @click="openEdit(row)">编辑</NButton>
                <NButton size="tiny" text type="primary" @click="publish(row)">发布</NButton>
                <NTooltip v-if="row.isBuiltin === '1'">
                  <template #trigger>
                    <span class="del-wrap">
                      <NButton size="tiny" text disabled>删除</NButton>
                    </span>
                  </template>
                  内置类型不可删除
                </NTooltip>
                <NPopconfirm v-else @positive-click="doRemove(row)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  删除后新建项目将无法选择该类型，确认删除「{{ row.name }}」？
                </NPopconfirm>
              </td>
            </tr>
          </tbody>
        </table>
      </NSpin>
    </div>

    <NModal
      v-model:show="metaShow"
      preset="card"
      :title="editingId ? '编辑类型' : '新建类型'"
      :style="metaModalStyle"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="metaForm" :rules="metaRules" label-placement="left" label-width="80" size="small">
        <NFormItem label="类型编码" path="typeCode">
          <NInput v-model:value="metaForm.typeCode" :disabled="!!editingId" placeholder="如 RD，最多 8 字符" />
        </NFormItem>
        <NFormItem label="名称" path="name">
          <NInput v-model:value="metaForm.name" placeholder="如 软件研发" />
        </NFormItem>
        <NFormItem label="图标">
          <NInput v-model:value="metaForm.icon" placeholder="iconify 名，如 mdi:code-braces">
            <template #suffix>
              <Icon :icon="metaForm.icon || 'mdi:briefcase-outline'" class="type-icon" />
            </template>
          </NInput>
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="metaForm.description" type="textarea" :rows="2" placeholder="类型用途说明" />
        </NFormItem>
        <NFormItem v-if="editingId" label="状态">
          <NRadioGroup v-model:value="metaForm.status" size="small">
            <NRadio value="0">启用</NRadio>
            <NRadio value="1">停用</NRadio>
          </NRadioGroup>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end" :size="8">
          <NButton size="small" @click="metaShow = false">取消</NButton>
          <NButton size="small" type="primary" :loading="metaSaving" @click="submitMeta">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <ConfigEditor v-model:show="editorShow" :type-id="editorId" @saved="load" />
  </PvPage>
</template>

<style scoped>
/* 20261127-chenweihua：.pv-panel 全局类仅定义在 partner-shell 的 .pv-app 作用域下，
   PM 走 layout.base 取不到，这里按同一口径（表面色/细边/6px 圆角）就地兜底 */
.pv-panel {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}
.panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
}
.panel-extra {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.kw {
  max-width: 240px;
}
.status {
  width: 120px;
}
.pm-table {
  width: 100%;
  border-collapse: collapse;
}
.pm-table th {
  padding: 0 12px;
  height: 36px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
}
.pm-table td {
  padding: 0 12px;
  height: 46px;
  font-size: 13px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.pm-table tbody tr:hover {
  background: var(--hover-bg-color);
}
.c-icon {
  width: 56px;
}
.c-code {
  width: 90px;
}
.c-ver {
  width: 70px;
}
.c-src {
  width: 80px;
}
.c-status {
  width: 80px;
}
.c-ops {
  width: 190px;
}
.c-ops .n-button + .n-button {
  margin-left: 10px;
}
.type-icon {
  font-size: 18px;
  color: var(--text-2);
  vertical-align: middle;
}
.mono {
  font-family: var(--font-family-mono, monospace);
}
.name-cell {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.name-main {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.name-sub {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.custom-src {
  font-size: 12px;
  color: var(--text-2);
}
.del-wrap {
  display: inline-flex;
  margin-left: 10px;
}
</style>
