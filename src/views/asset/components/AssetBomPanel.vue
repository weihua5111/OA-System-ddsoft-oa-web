<script setup lang="ts">
// M2：资产组件清单（BOM）面板——版本列表 + 当前版本明细 + 新建版本弹框。
// 依赖：@/service/api/asset、demo/m2-map、demo/index、demo/source。被依赖：AsAssetDrawer.vue。
// 约束：同一资产只有一个 PUBLISHED 版本；发布/删除草稿必须二次确认；后台失败不回退演示数据。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { addBom, getAssetBoms, getBom, publishBom, removeBom } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { BomSaveDTO, BomVO } from '@/types/api/asset';
import { db } from '../demo';
import { mapBomVO } from '../demo/m2-map';
import { isBackendMode } from '../demo/source';
import type { Bom, BomItem } from '../demo/types';
import { ASSET_M2_PERMS } from '../perms';
import BomVersionModal from './BomVersionModal.vue';

const props = defineProps<{ assetId: string }>();
const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：新建/发布/删除分属不同权限码，按权限隐藏对应按钮。
const { hasAuth } = useAuth();
const canAdd = computed(() => hasAuth(ASSET_M2_PERMS.bomAdd.code));
const canPublish = computed(() => hasAuth(ASSET_M2_PERMS.bomPublish.code));
const canRemove = computed(() => hasAuth(ASSET_M2_PERMS.bomRemove.code));

const versions = ref<Bom[]>([]);
const selected = ref<Bom | null>(null);
const modalShow = ref(false);

const STATUS_LABEL: Record<Bom['status'], string> = {
  DRAFT: '草稿',
  PUBLISHED: '已发布',
  OBSOLETE: '已作废'
};
const STATUS_TONE: Record<Bom['status'], 'default' | 'info' | 'success'> = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  OBSOLETE: 'info'
};

const itemColumns: DataTableColumns<BomItem> = [
  { title: '层级', key: 'level', width: 72, render: (r: BomItem) => `L${r.level}` },
  { title: '零件号', key: 'partNo', width: 150 },
  { title: '名称', key: 'partName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '每父级用量', key: 'qtyPerParent', width: 110, render: (r: BomItem) => `${r.qtyPerParent} ${r.unit}` },
  {
    title: '自制/采购',
    key: 'makeBuy',
    width: 100,
    render: (r: BomItem) => (r.makeBuy === 'MAKE' ? '自制' : '采购')
  },
  {
    title: '关键性',
    key: 'criticality',
    width: 88,
    render: (r: BomItem) => `${r.criticality}${r.isCritical ? ' · 关键' : ''}`
  },
  { title: '供应商', key: 'supplier', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '提前期', key: 'leadTimeDays', width: 88, render: (r: BomItem) => `${r.leadTimeDays} 天` },
  { title: '替代件', key: 'substitute', width: 120, render: (r: BomItem) => r.substitute || '—' }
];

function selectVersion(version: Bom): void {
  selected.value = version;
  if (!isBackendMode()) return;
  // 版本列表只带摘要，明细必须走详情接口
  getBom(version.id)
    .then(vo => {
      if (selected.value?.id === version.id) selected.value = mapBomVO(vo);
    })
    .catch(() => {
      // 请求层已原样弹出后端错误，保留列表版本避免面板空白
    });
}

async function load(): Promise<void> {
  if (!props.assetId) {
    versions.value = [];
    selected.value = null;
    return;
  }
  if (!isBackendMode()) {
    versions.value = db.boms.filter(b => b.assetId === props.assetId);
  } else {
    try {
      versions.value = (await getAssetBoms(props.assetId)).map(mapBomVO);
    } catch {
      // 请求层已原样弹出后端错误，此处只置空态
      versions.value = [];
    }
  }
  const preferred = versions.value.find(v => v.status === 'PUBLISHED') ?? versions.value[0];
  if (preferred) selectVersion(preferred);
  else selected.value = null;
}

watch(() => props.assetId, load, { immediate: true });

async function saveVersion(data: BomSaveDTO): Promise<void> {
  if (isBackendMode()) {
    try {
      const vo = await addBom(props.assetId, data);
      await load();
      const created = versions.value.find(v => v.id === vo.id);
      if (created) selectVersion(created);
      modalShow.value = false;
      message.success(`BOM V${vo.revisionNo ?? ''} 已创建（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误，弹框保持打开供修改
    }
    return;
  }
  const nextNo = Math.max(0, ...versions.value.map(v => v.revisionNo)) + 1;
  const bom: Bom = {
    id: `BM${Date.now()}`,
    assetId: props.assetId,
    revisionNo: nextNo,
    status: 'DRAFT',
    changeReason: data.changeReason ?? '',
    effectiveDate: data.effectiveDate ?? '',
    items: data.items.map((item, index) => ({
      level: item.level ?? 0,
      partNo: item.partNo ?? '',
      partName: item.partName ?? '',
      qtyPerParent: item.qtyPerParent ?? 1,
      unit: item.unit ?? '',
      makeBuy: item.makeBuy === 'MAKE' ? 'MAKE' : 'BUY',
      isCritical: item.isCritical === '1',
      criticality: (item.criticality ?? 'C') as BomItem['criticality'],
      supplier: item.supplier ?? '',
      leadTimeDays: item.leadTimeDays ?? 0,
      substitute: item.substitute ?? '',
      remark: item.remark,
      sortOrder: index
    }))
  };
  db.boms.unshift(bom);
  await load();
  modalShow.value = false;
  message.success(`BOM V${nextNo} 已创建（演示数据仅存于当前会话）`);
}

function publish(): void {
  const bom = selected.value;
  if (!bom) return;
  if (bom.status === 'PUBLISHED') {
    message.warning('当前版本已发布');
    return;
  }
  dialog.warning({
    title: '发布 BOM 版本',
    content: `确认发布 V${bom.revisionNo}？同资产其他已发布版本将自动作废。`,
    positiveText: '确认发布',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (!isBackendMode()) {
        db.boms.forEach(b => {
          if (b.assetId === props.assetId && b.status === 'PUBLISHED') b.status = 'OBSOLETE';
        });
        bom.status = 'PUBLISHED';
        await load();
        message.success(`BOM V${bom.revisionNo} 已发布（演示数据仅存于当前会话）`);
        return;
      }
      try {
        const vo: BomVO = await publishBom(bom.id);
        await load();
        const updated = versions.value.find(v => v.id === vo.id);
        if (updated) selectVersion(updated);
        message.success(`BOM V${vo.revisionNo ?? ''} 已发布（已同步后台）`);
      } catch {
        // 请求层已原样弹出后端错误，本地状态保持不变
      }
    }
  });
}

function removeDraft(): void {
  const bom = selected.value;
  if (!bom) return;
  if (bom.status !== 'DRAFT') {
    message.warning('只有草稿版本可删除，已发布版本请新建版本发布后替代');
    return;
  }
  dialog.error({
    title: '删除 BOM 草稿',
    content: `确认删除 V${bom.revisionNo}？该版本明细将一并移除，不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (!isBackendMode()) {
        const index = db.boms.findIndex(b => b.id === bom.id);
        if (index >= 0) db.boms.splice(index, 1);
        await load();
        message.success('BOM 草稿已删除（演示数据仅存于当前会话）');
        return;
      }
      try {
        await removeBom(bom.id);
        await load();
        message.success('BOM 草稿已删除（已同步后台）');
      } catch {
        // 请求层已原样弹出后端错误，本地列表保持不变
      }
    }
  });
}

const currentItems = computed(() => selected.value?.items ?? []);
</script>

<template>
  <div class="bom-panel">
    <div class="bom-head">
      <strong>版本列表</strong>
      <NSpace :size="4">
        <NButton v-if="canAdd" size="tiny" @click="modalShow = true">＋ 新建版本</NButton>
        <NButton v-if="canPublish" size="tiny" type="primary" @click="publish">发布</NButton>
        <NButton v-if="canRemove" size="tiny" @click="removeDraft">删除草稿</NButton>
      </NSpace>
    </div>

    <div class="version-list">
      <button
        v-for="version in versions"
        :key="version.id"
        type="button"
        class="version-item"
        :class="{ 'is-active': version.id === selected?.id }"
        @click="selectVersion(version)"
      >
        <span class="version-main">
          <strong>V{{ version.revisionNo }}</strong>
          <NTag size="small" :bordered="false" :type="STATUS_TONE[version.status]">
            {{ STATUS_LABEL[version.status] }}
          </NTag>
        </span>
        <span class="version-sub">{{ version.changeReason || '—' }} · {{ version.effectiveDate || '—' }}</span>
      </button>
      <NEmpty v-if="!versions.length" description="该资产尚未维护组件清单" size="small" />
    </div>

    <div v-if="selected" class="detail-block">
      <div class="detail-title">V{{ selected.revisionNo }} 组件明细（{{ currentItems.length }} 项）</div>
      <NDataTable
        size="small"
        :bordered="false"
        :columns="itemColumns"
        :data="currentItems"
        :scroll-x="1040"
        :row-key="(row: any) => row.partNo"
      />
    </div>

    <BomVersionModal v-model:show="modalShow" :asset-id="assetId" @save="saveVersion" />
  </div>
</template>

<style scoped>
.bom-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.bom-head strong,
.detail-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.version-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.version-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.version-item.is-active {
  background: var(--active-bg-color);
  border-color: rgb(var(--primary-color));
}

.version-main {
  display: flex;
  gap: 8px;
  align-items: center;
}

.version-main strong {
  font-size: 13px;
  color: var(--text-1);
}

.version-sub {
  font-size: 12px;
  color: var(--text-3);
}

.detail-block {
  margin-top: 16px;
}

.detail-title {
  margin-bottom: 8px;
}
</style>
