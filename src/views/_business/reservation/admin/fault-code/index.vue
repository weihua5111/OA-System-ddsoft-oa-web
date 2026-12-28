<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 故障分类页 /reservation/admin/fault-code：工单/报修场景的两级故障分类树。
 * 树接口返回根节点与 children；前端扁平化展示，新增/编辑/删除全部走 faultCodeApi。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NForm, NFormItem, NInput, NPopconfirm } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { faultCodeApi } from '@/service/api/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';
import RsvStat from '../../components/RsvStat.vue';

interface FlatNode {
  id: string;
  parentId?: string;
  name: string;
  level: 'root' | 'child';
  parentName: string;
}

const tree = ref<Api.Reservation.FaultCode[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const keyword = ref('');
const deletingId = ref('');
const showEditor = ref(false);
const editing = ref<Partial<Api.Reservation.FaultCode>>({});
const saving = ref(false);

const flatRows = computed<FlatNode[]>(() => {
  const out: FlatNode[] = [];
  tree.value.forEach(root => {
    out.push({ id: root.id, parentId: root.parentId, name: root.name, level: 'root', parentName: '—' });
    (root.children ?? []).forEach(child => {
      out.push({
        id: child.id,
        parentId: child.parentId ?? root.id,
        name: child.name,
        level: 'child',
        parentName: root.name
      });
    });
  });
  return out;
});
const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return flatRows.value;
  return flatRows.value.filter(row =>
    [row.id, row.name, row.parentName].some(v =>
      String(v ?? '')
        .toLowerCase()
        .includes(kw)
    )
  );
});
const hasFilter = computed(() => Boolean(keyword.value.trim()));
const stats = computed(() => {
  const roots = tree.value.length;
  const children = flatRows.value.filter(r => r.level === 'child').length;
  return { roots, children, total: roots + children };
});
const editorTitle = computed(() => (editing.value.id ? '编辑故障分类' : '新增故障分类'));
const parentLabel = computed(() => {
  const pid = editing.value.parentId;
  if (!pid) return '无（顶级分类）';
  const hit = flatRows.value.find(r => r.id === String(pid));
  return hit?.name ?? String(pid);
});
const formRules = {
  name: [{ required: true, message: '请填写分类名称', trigger: ['input', 'blur'] }]
};

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await faultCodeApi.tree();
    if (res?.error) {
      tree.value = [];
      loadFailed.value = true;
      return;
    }
    tree.value = res.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[fault-code] load failed:', e);
    tree.value = [];
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function openEdit(row: FlatNode) {
  editing.value = { id: row.id, parentId: row.parentId, name: row.name };
  showEditor.value = true;
}

function openCreate(parentId?: string) {
  editing.value = { parentId, name: '' };
  showEditor.value = true;
}

async function save() {
  if (saving.value) return;
  const name = String(editing.value.name ?? '').trim();
  if (!name) {
    window.$message?.warning('请填写分类名称');
    return;
  }
  saving.value = true;
  try {
    const res = await faultCodeApi.save({ ...editing.value, name });
    if (!res.error) {
      showEditor.value = false;
      editing.value = {};
      window.$message?.success('故障分类已保存');
      load();
    } else {
      window.$message?.error((res.error as Error).message || '保存失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[fault-code] save failed:', e);
    window.$message?.error((e as Error)?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

async function removeById(id: string) {
  if (deletingId.value) return;
  deletingId.value = id || '__deleting__';
  try {
    const res = await faultCodeApi.remove(id);
    if (!res.error) {
      window.$message?.success('分类已删除');
      load();
    } else {
      window.$message?.error((res.error as Error).message || '删除失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[fault-code] remove failed:', e);
    window.$message?.error((e as Error)?.message || '删除失败');
  } finally {
    deletingId.value = '';
  }
}

function renderOps(row: FlatNode) {
  const buttons = [
    h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) },
      { default: () => '编辑' }
    )
  ];
  if (row.level === 'root') {
    buttons.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openCreate(row.id) },
        { default: () => '新增子类' }
      )
    );
  }
  buttons.push(
    h(
      NPopconfirm,
      { onPositiveClick: () => removeById(row.id) },
      {
        trigger: () =>
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'error', loading: deletingId.value === row.id },
            { default: () => '删除' }
          ),
        default: () => '确认删除该分类？删除后其子分类与关联知识条目的分类信息将失效。'
      }
    )
  );
  return h('div', { class: 'fc__ops' }, buttons);
}

const columns = computed<DataTableColumns<FlatNode>>(() => [
  { title: '编码', key: 'id', width: 120, render: row => row.id || '--' },
  {
    title: '分类名称',
    key: 'name',
    render: row => h('span', { class: row.level === 'child' ? 'fc__child-name' : 'fc__root-name' }, row.name || '--')
  },
  { title: '上级分类', key: 'parentName', width: 160, render: row => row.parentName || '—' },
  {
    title: '层级',
    key: 'level',
    width: 100,
    render: row =>
      h(
        'span',
        { class: ['rsv-chip', row.level === 'root' ? 'rsv-chip--primary' : 'rsv-chip--info'] },
        row.level === 'root' ? '根分类' : '子分类'
      )
  },
  { title: '操作', key: '__ops', width: 200, render: (row: FlatNode) => renderOps(row) }
]);

onMounted(load);
</script>

<template>
  <div class="rsv-page fc">
    <!-- 20261228-chenweihua：搜索筛选条并入页头 actions 行，与标题、新增按钮同一行 -->
    <RsvPageHead
      class="fc__head"
      title="故障分类"
      icon="wrench"
      subtitle="维护报修与工单使用的故障分类树（根分类 + 子分类），分类是知识库检索与工单归档的维度"
    >
      <template #actions>
        <div class="fc__head-row">
          <div class="rsv-toolbar fc__toolbar">
            <NInput
              class="fc__search"
              :value="keyword"
              size="small"
              clearable
              placeholder="搜索编码、分类名称或上级分类"
              @update:value="(v: string) => (keyword = v)"
            >
              <template #prefix>
                <RsvIcon name="search" :size="14" />
              </template>
            </NInput>
            <NButton v-if="hasFilter" text type="primary" size="small" @click="keyword = ''">清空筛选</NButton>
            <span class="rsv-muted fc__count">共 {{ flatRows.length }} 个分类</span>
            <NButton secondary size="small" :loading="loading" @click="load">
              <template #icon>
                <RsvIcon name="refresh" :size="15" />
              </template>
              刷新
            </NButton>
          </div>
          <NButton class="fc__add" type="primary" size="small" @click="openCreate()">
            <template #icon>
              <RsvIcon name="plus" :size="15" />
            </template>
            新增根分类
          </NButton>
        </div>
      </template>
    </RsvPageHead>

    <div class="rsv-grid--stats">
      <RsvStat label="根分类" :value="stats.roots" hint="一级故障大类" icon="layers" />
      <RsvStat label="子分类" :value="stats.children" hint="具体故障现象" icon="tag" tone="info" />
      <RsvStat label="分类总数" :value="stats.total" hint="根分类 + 子分类" icon="wrench" tone="success" />
    </div>

    <section class="rsv-panel fc__panel">
      <div v-if="filteredRows.length" class="fc__table">
        <NDataTable
          :columns="columns"
          :data="filteredRows"
          :loading="loading"
          :row-key="(r: FlatNode) => r.id"
          size="small"
        />
      </div>
      <div v-else class="fc__state">
        <RsvEmpty
          v-if="loadFailed"
          icon="warn"
          title="故障分类加载失败"
          description="请检查网络或稍后重试，已有分类数据不会被修改。"
        >
          <NButton type="primary" size="small" :loading="loading" @click="load">重新加载</NButton>
        </RsvEmpty>
        <RsvEmpty v-else-if="loading" icon="refresh" title="正在加载故障分类…" description="正在读取分类树。" />
        <RsvEmpty
          v-else-if="hasFilter"
          icon="search"
          title="没有匹配的故障分类"
          description="换个关键词试试，或清空筛选查看全部分类。"
        >
          <NButton primary secondary size="small" @click="keyword = ''">清空筛选</NButton>
        </RsvEmpty>
        <RsvEmpty
          v-else
          icon="wrench"
          title="暂无故障分类"
          description="点击「新增根分类」创建第一个故障大类，再在行内添加子分类。"
        >
          <NButton type="primary" size="small" @click="openCreate()">新增根分类</NButton>
        </RsvEmpty>
      </div>
    </section>

    <NDrawer :show="showEditor" :width="420" @update:show="(v: boolean) => (showEditor = v)">
      <NDrawerContent :title="editorTitle" closable>
        <div class="fc__editor">
          <NForm :model="editing" :rules="formRules" label-placement="top" size="small">
            <NFormItem label="上级分类">
              <span class="fc__parent">{{ parentLabel }}</span>
            </NFormItem>
            <NFormItem label="分类名称" path="name">
              <NInput
                class="fc__editor-input"
                :value="editing.name ?? ''"
                placeholder="请输入分类名称"
                @update:value="(v: string) => (editing.name = v)"
              />
            </NFormItem>
          </NForm>
          <div class="fc__foot">
            <NButton size="small" @click="showEditor = false">取消</NButton>
            <NButton type="primary" size="small" :loading="saving" @click="save">保存</NButton>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.fc__panel {
  overflow: hidden;
}
/* 20261228-chenweihua：标题区不参与平分，右侧操作区承载搜索筛选条 + 新增按钮 */
.fc__head :deep(.rsv-head__main) {
  flex: 0 0 auto;
}
.fc__head :deep(.rsv-head__actions) {
  flex: 1 1 560px;
  min-width: 0;
}
.fc__head-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  width: 100%;
  min-width: 0;
}
.fc__toolbar {
  flex: 1 1 auto;
  flex-wrap: nowrap;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.fc__toolbar::-webkit-scrollbar {
  display: none;
}
.fc__search {
  flex: 0 1 260px;
  width: 260px;
  min-width: 140px;
}
.fc__count {
  flex: 0 0 auto;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.fc__add {
  flex: 0 0 auto;
}
.fc__table {
  padding: 0;
}
.fc__state {
  padding: 8px 16px 16px;
}
.fc__ops {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-wrap: wrap;
}
.fc__editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fc__parent {
  font-size: 13px;
  color: var(--pv-text-2);
}
.fc__foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.fc__table :deep(.fc__root-name) {
  font-weight: 600;
  color: var(--pv-text);
}
.fc__table :deep(.fc__child-name) {
  padding-left: 14px;
  color: var(--pv-text-2);
}
@media (max-width: 640px) {
  .fc__head-row {
    flex-wrap: wrap;
  }
  .fc__search {
    flex: 1 1 160px;
    width: auto;
    min-width: 0;
  }
}
</style>
