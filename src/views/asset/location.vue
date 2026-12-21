<script setup lang="ts">
// 20261219-chenweihua：位置 / 存放地管理（位置树表 + 位置资产清单 + 停用校验）。
// 依赖：AsPage/AsPanel/AsTable、demo/index、demo/source、service/api/asset、components/cell。
// 被依赖：路由 /asset/location。
// 约束：资产必须挂末级位置；有资产时禁止停用；后台态读写走接口，失败不回退静态种子。
import { computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NEllipsis, useMessage } from 'naive-ui';
import { addLocation, setLocationStatus, updateLocation } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { LocationSaveDTO } from '@/types/api/asset';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import { numCell, tagCell, twoLineCell } from './components/cell';
import { assetStatusLabel, assetStatusTone, db } from './demo';
import { isBackendMode, reloadAssetData } from './demo/source';
import type { AssetLocation } from './demo/types';
import { ASSET_PERMS } from './perms';

defineOptions({ name: 'AssetLocation' });

// 20261220-chenweihua：写操作按钮按权限门控，读操作不门控。
const { hasAuth } = useAuth();
const message = useMessage();
/** 行内「编辑」属写操作，按位置修改权限过滤；「查看」是读操作始终保留 */
const rowActions = computed<('view' | 'edit')[]>(() =>
  hasAuth(ASSET_PERMS.locationEdit.code) ? ['view', 'edit'] : ['view']
);
const detail = ref<AssetLocation | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});
const createShow = ref(false);
/** 非空表示编辑：复用新增表单，但编码只读且必须带 revision 走乐观锁 */
const editingId = ref<string | null>(null);
const modalStyle = { width: '560px' };

const form = reactive({
  name: '',
  code: '',
  parentId: 'L03',
  type: '房间' as AssetLocation['type'],
  manager: '',
  capacity: 0,
  revision: 0
});

/** 扁平位置行（附资产数、完整路径），供树构建与总数统计 */
const flatRows = computed(() =>
  db.locations.map(l => ({
    ...l,
    assetCount: db.assets.filter(a => a.locationId === l.id).length,
    path: locationPath(l.id)
  }))
);

/**
 * 位置树行：按 parentId 把扁平位置挂成 园区 → 楼栋 → 楼层 → 房间 → 库位 的层级，
 * 供 NDataTable 树形展开（点箭头展开下级位置）。
 * 注意：TreeMate 会读取行上的 isLeaf 字段判断是否可展开，必须按实际子节点数校正，
 * 否则 isLeaf=false 但无 children 的节点会出现点了没反应的空气箭头。
 */
const rows = computed(() => {
  const nodes = new Map<string, any>();
  flatRows.value.forEach(r => nodes.set(r.id, { ...r, children: [] as any[] }));
  const roots: any[] = [];
  nodes.forEach(node => {
    const parent = node.parentId && node.parentId !== '0' ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  });
  const normalize = (node: any): any => {
    if (!node.children.length) {
      delete node.children;
      node.isLeaf = true;
    } else {
      node.isLeaf = false;
      node.children = node.children.map(normalize);
    }
    return node;
  };
  return roots.map(normalize);
});

function locationPath(id: string): string {
  const byId = new Map(db.locations.map(l => [l.id, l]));
  const parts: string[] = [];
  let curId: string | undefined = id;
  let guard = 0;
  while (curId && guard < 10) {
    const node = byId.get(curId);
    if (!node) break;
    parts.unshift(node.name);
    curId = node.parentId === '0' ? undefined : node.parentId;
    guard += 1;
  }
  return parts.join(' / ');
}

const columns: DataTableColumns<any> = [
  // 树表首列缩进已表达层级：只显示本节点名称，不再重复拼全路径（否则深层节点文字会穿过编码列）。
  // 完整路径在「查看」抽屉里展示，检索仍用 path 字段；NDataTable 的 ellipsis 对自定义 render 不生效，
  // 超长名称用 NEllipsis 截断并悬停看全。
  {
    title: '位置',
    key: 'name',
    width: 220,
    render: (r: any) =>
      h(
        NEllipsis,
        { tooltip: { placement: 'top-start' }, style: { maxWidth: '100%', verticalAlign: 'middle' } },
        { default: () => r.name }
      )
  },
  { title: '编码', key: 'code', width: 120 },
  { title: '类型', key: 'type', width: 72 },
  { title: '负责人', key: 'manager', width: 78 },
  { title: '容量', key: 'capacity', width: 64, render: (r: any) => (r.capacity ? numCell(r.capacity) : '—') },
  { title: '资产数', key: 'assetCount', width: 72, render: (r: any) => numCell(r.assetCount) },
  {
    title: '末级',
    key: 'isLeaf',
    width: 68,
    render: (r: any) => tagCell(r.isLeaf ? '末级' : '父级', r.isLeaf ? 'success' : 'default')
  },
  {
    title: '状态',
    key: 'status',
    width: 68,
    render: (r: any) => tagCell(r.status === '0' ? '启用' : '停用', r.status === '0' ? 'success' : 'warning')
  },
  {
    title: '虚拟',
    key: 'isVirtual',
    width: 60,
    render: (r: any) => (r.isVirtual ? tagCell('虚拟', 'info') : '—')
  }
];

const filters = [
  {
    key: 'type',
    label: '类型',
    options: ['园区', '楼栋', '楼层', '房间', '库位', '虚拟'].map(v => ({ label: v, value: v }))
  },
  {
    key: 'status',
    label: '状态',
    options: [
      { label: '启用', value: '0' },
      { label: '停用', value: '1' }
    ]
  }
];

const detailAssets = computed(() => (detail.value ? db.assets.filter(a => a.locationId === detail.value!.id) : []));

const assetColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: any) => twoLineCell(r.name, r.assetNo) },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: any) =>
      tagCell(
        assetStatusLabel[r.status as keyof typeof assetStatusLabel],
        assetStatusTone[r.status as keyof typeof assetStatusTone]
      )
  },
  { title: '责任人', key: 'owner', width: 96 },
  { title: '使用人', key: 'user', width: 96, render: (r: any) => r.user ?? '—' }
];

const LOCATION_TYPE_ENUM: Record<AssetLocation['type'], NonNullable<LocationSaveDTO['locationType']>> = {
  园区: 'park',
  楼栋: 'building',
  楼层: 'floor',
  房间: 'room',
  库位: 'bin',
  虚拟: 'virtual'
};

async function toggleStatus(loc: AssetLocation): Promise<void> {
  const next = loc.status === '0' ? '1' : '0';
  if (isBackendMode()) {
    try {
      await setLocationStatus(loc.id, { status: next });
      await reloadAssetData();
      message.success(`「${loc.name}」已${next === '0' ? '启用' : '停用'}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误（含引用资产数），此处不叠加通用文案
    }
    return;
  }
  const count = db.assets.filter(a => a.locationId === loc.id).length;
  if (loc.status === '0' && count > 0) {
    message.error(`「${loc.name}」下仍有 ${count} 件资产，禁止停用（01 册 R-MD-041）`);
    return;
  }
  loc.status = next;
  message.success(`「${loc.name}」已${next === '0' ? '启用' : '停用'}`);
}

function openCreate(): void {
  editingId.value = null;
  // 用默认值对象一次性覆盖，避免编辑残留到新增表单
  Object.assign(form, {
    name: '',
    code: '',
    parentId: 'L03',
    type: '房间' as AssetLocation['type'],
    manager: '',
    capacity: 0,
    revision: 0
  });
  createShow.value = true;
}

function openEdit(loc: AssetLocation): void {
  editingId.value = loc.id;
  Object.assign(form, {
    name: loc.name,
    code: loc.code,
    parentId: loc.parentId,
    type: loc.type,
    manager: loc.manager === '—' ? '' : loc.manager,
    capacity: loc.capacity ?? 0,
    revision: loc.revision ?? 0
  });
  createShow.value = true;
}

function locationPayload(editing: boolean): LocationSaveDTO {
  return {
    locationCode: form.code.trim(),
    locationName: form.name.trim(),
    parentId: form.parentId,
    locationType: LOCATION_TYPE_ENUM[form.type],
    capacity: form.capacity || undefined,
    isVirtual: form.type === '虚拟' ? '1' : '0',
    managerUserId: form.manager.trim() || undefined,
    // 乐观锁只在编辑时携带，新增时带 revision 会被后端当成非法参数
    ...(editing ? { id: editingId.value ?? undefined, revision: form.revision } : {})
  };
}

function validateForm(editing: boolean): string | null {
  if (!form.name.trim() || !form.code.trim()) return '位置名称与编码为必填项';
  if (!editing && db.locations.some(l => l.code === form.code.trim())) {
    return '位置编码已存在，编码全局唯一且创建后不可修改';
  }
  if (form.parentId === editingId.value) return '上级位置不能是自己';
  return null;
}

async function submitForm(): Promise<void> {
  const editing = editingId.value !== null;
  const error = validateForm(editing);
  if (error) {
    message.warning(error);
    return;
  }
  const payload = locationPayload(editing);
  if (isBackendMode()) {
    try {
      if (editing) await updateLocation(editingId.value!, payload);
      else await addLocation(payload);
      await reloadAssetData();
      createShow.value = false;
      message.success(editing ? '位置已更新并同步后台' : '位置已同步后台');
    } catch {
      // 请求层已原样弹出后端错误（含乐观锁冲突），本地不新增/修改假数据
    }
    return;
  }
  if (editing) {
    const loc = db.locations.find(l => l.id === editingId.value);
    if (loc) {
      Object.assign(loc, {
        name: form.name.trim(),
        parentId: form.parentId,
        type: form.type,
        manager: form.manager || '—',
        capacity: form.capacity || undefined,
        isVirtual: form.type === '虚拟'
      });
    }
    message.success('位置已更新（演示数据仅存于当前会话）');
  } else {
    const parent = db.locations.find(l => l.id === form.parentId);
    db.locations.push({
      id: `L${Date.now()}`,
      code: form.code.trim(),
      name: form.name.trim(),
      parentId: form.parentId,
      level: (parent?.level ?? 0) + 1,
      isLeaf: true,
      type: form.type,
      manager: form.manager || '—',
      capacity: form.capacity || undefined,
      isVirtual: form.type === '虚拟',
      status: '0'
    });
    message.success('位置已创建（演示数据仅存于当前会话）');
  }
  createShow.value = false;
}

const parentOptions = computed(() => db.locations.filter(l => !l.isLeaf).map(l => ({ label: l.name, value: l.id })));
</script>

<template>
  <AsPage
    title="位置管理"
    desc="位置树：园区 → 楼栋 → 楼层 → 房间 → 库位；资产必须挂末级位置；虚拟位置（在途/外借）不参与实地盘点。"
  >
    <template #actions>
      <NButton v-if="hasAuth(ASSET_PERMS.locationAdd.code)" size="small" type="primary" @click="openCreate">
        ＋ 新增位置
      </NButton>
    </template>

    <AsPanel title="位置清单" :extra="`${flatRows.length} 个位置 · 「查看」看该位置资产`">
      <AsTable
        :rows="rows"
        :columns="columns"
        :search-keys="['name', 'code', 'manager', 'path']"
        search-placeholder="搜索位置名称 / 编码 / 负责人"
        :filters="filters"
        :actions="rowActions"
        :page-size="12"
        @view="(r: any) => (detail = r)"
        @edit="(r: any) => openEdit(r)"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="720" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.name} · ${detail.code}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="路径" :span="2">{{ locationPath(detail.id) }}</NDescriptionsItem>
          <NDescriptionsItem label="类型">{{ detail.type }}</NDescriptionsItem>
          <NDescriptionsItem label="负责人">{{ detail.manager }}</NDescriptionsItem>
          <NDescriptionsItem label="层级 / 末级">
            {{ detail.level }} / {{ detail.isLeaf ? '是' : '否' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="容量">{{ detail.capacity ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="虚拟位置">{{ detail.isVirtual ? '是（不参与盘点）' : '否' }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">{{ detail.status === '0' ? '启用' : '停用' }}</NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">当前位置资产（{{ detailAssets.length }}）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="assetColumns"
          :data="detailAssets"
          :row-key="(r: any) => r.id"
        />
        <NEmpty v-if="!detailAssets.length" description="该位置暂无资产" size="small" />

        <NSpace>
          <NButton v-if="hasAuth(ASSET_PERMS.locationEdit.code)" size="small" @click="toggleStatus(detail)">
            {{ detail.status === '0' ? '停用位置' : '启用位置' }}
          </NButton>
          <NButton v-if="hasAuth(ASSET_PERMS.locationEdit.code)" size="small" type="primary" @click="openEdit(detail)">
            编辑位置
          </NButton>
        </NSpace>

        <div class="rule-note">
          规则：位置有资产时禁止停用；位置删除需无子位置、无资产、无历史单据引用；位置路径为冗余字段，真源是位置 ID。
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="createShow"
      preset="card"
      :title="editingId ? '编辑位置' : '新增位置'"
      :style="modalStyle"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="上级位置">
          <NSelect v-model:value="form.parentId" :options="parentOptions" />
        </NFormItem>
        <NFormItem label="位置名称"><NInput v-model:value="form.name" placeholder="如：机房 303" /></NFormItem>
        <NFormItem label="位置编码">
          <NInput v-model:value="form.code" placeholder="如：PA-B1-F3-303" :disabled="!!editingId" />
          <template #feedback>编码全局唯一，创建后不可修改；编辑时携带 revision 走乐观锁</template>
        </NFormItem>
        <NFormItem label="类型">
          <NSelect
            v-model:value="form.type"
            :options="['园区', '楼栋', '楼层', '房间', '库位', '虚拟'].map(v => ({ label: v, value: v }))"
          />
        </NFormItem>
        <NFormItem label="负责人"><NInput v-model:value="form.manager" /></NFormItem>
        <NFormItem label="容量（库位）"><NInputNumber v-model:value="form.capacity" :min="0" /></NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="createShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitForm">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </AsPage>
</template>

<style scoped>
.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
