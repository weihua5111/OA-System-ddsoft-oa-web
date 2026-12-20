<script setup lang="ts">
// 20261219-chenweihua：资产分类与属性模板（分类树 + 分类详情 + 属性模板 + 折旧策略继承）。
// 依赖：AsPage/AsPanel、demo/index、demo/mode、demo/source、service/api/asset、components/cell。
// 被依赖：路由 /asset/category。
// 约束：仅末级分类可建卡；模板字段有值后不可删除只能停用；后台态读写走接口，失败显示空态不回退种子。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { addCategoryAttr, getCategoryAttrs, setCategoryStatus } from '@/service/api/asset';
import type { CategoryAttrSaveDTO } from '@/types/api/asset';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import { tagCell } from './components/cell';
import { db, depMethodLabel } from './demo';
import { demoMode } from './demo/mode';
import { isBackendMode, mapCategoryAttr, reloadAssetData } from './demo/source';
import type { AssetCategory, CategoryAttr } from './demo/types';

defineOptions({ name: 'AssetCategory' });

const message = useMessage();
const currentId = ref('C17');

const current = computed(() => db.categories.find(c => c.id === currentId.value) ?? db.categories[0]);

const childrenCount = (id: string) => db.categories.filter(c => c.parentId === id).length;
const assetCount = (id: string) => db.assets.filter(a => a.categoryId === id).length;
const subtreeAssetCount = (id: string) => {
  const ids = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of db.categories) {
      if (!ids.has(c.id) && ids.has(c.parentId)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  return db.assets.filter(a => ids.has(a.categoryId)).length;
};

/** 分类树按层级缩进展示（演示层不引树组件，避免与表格语义混淆） */
const treeRows = computed(() => {
  const rows: { cat: AssetCategory; depth: number }[] = [];
  const walk = (parentId: string, depth: number) => {
    db.categories
      .filter(c => c.parentId === parentId)
      .sort((a, b) => a.sort - b.sort)
      .forEach(c => {
        rows.push({ cat: c, depth });
        walk(c.id, depth + 1);
      });
  };
  walk('0', 0);
  return rows;
});

const attrsFromApi = ref<CategoryAttr[]>([]);
/** 后台分类属性按选中节点单独拉取，避免为整棵树逐节点发请求 */
const attrs = computed(() =>
  demoMode.value ? db.categoryAttrs.filter(a => a.categoryId === current.value?.id) : attrsFromApi.value
);

let attrSeq = 0;
async function loadAttrs(id: string): Promise<void> {
  if (!id || demoMode.value || !db.categories.some(c => c.id === id)) return;
  attrSeq += 1;
  const seq = attrSeq;
  try {
    const rows = (await getCategoryAttrs(id)).map(mapCategoryAttr);
    if (seq === attrSeq) attrsFromApi.value = rows;
  } catch {
    // 请求层已弹出后端错误，此处只置空态
    if (seq === attrSeq) attrsFromApi.value = [];
  }
}
watch(
  currentId,
  id => {
    loadAttrs(id);
  },
  { immediate: true }
);
// 演示种子 ID 在后台不存在；数据切换后把选中节点落到当前数据源的首个分类，避免拿假 ID 打接口。
watch(
  [demoMode, () => db.categories],
  ([on, rows]) => {
    const preferred = on ? 'C17' : rows[0]?.id;
    if (!preferred || rows.some(c => c.id === currentId.value)) return;
    currentId.value = preferred;
  },
  { immediate: true }
);

const attrColumns: DataTableColumns<any> = [
  { title: '属性键', key: 'key', width: 132 },
  { title: '显示名', key: 'name', width: 120 },
  {
    title: '类型',
    key: 'type',
    width: 96,
    render: (r: any) =>
      ({ text: '文本', number: '数值', date: '日期', select: '下拉', boolean: '开关' })[r.type as string] ?? r.type
  },
  {
    title: '必填',
    key: 'required',
    width: 72,
    render: (r: any) => tagCell(r.required ? '必填' : '选填', r.required ? 'warning' : 'default')
  },
  { title: '单位', key: 'unit', width: 72, render: (r: any) => r.unit ?? '—' },
  { title: '可检索', key: 'searchable', width: 80, render: (r: any) => (r.searchable ? '是' : '否') },
  { title: '唯一', key: 'unique', width: 72, render: (r: any) => (r.unique ? '是' : '否') },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: any) => tagCell(r.status === '0' ? '启用' : '停用', r.status === '0' ? 'success' : 'default')
  }
];

async function toggleStatus(cat: AssetCategory): Promise<void> {
  const next = cat.status === '0' ? '1' : '0';
  if (isBackendMode()) {
    try {
      await setCategoryStatus(cat.id, { status: next });
      await reloadAssetData();
      message.success(`「${cat.name}」已${next === '0' ? '启用' : '停用'}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误，不在这里叠加通用文案
    }
    return;
  }
  if (cat.status === '0' && subtreeAssetCount(cat.id) > 0 && !cat.isLeaf) {
    message.warning(
      `「${cat.name}」下仍有 ${subtreeAssetCount(cat.id)} 件资产，停用后不可新建卡片（历史卡片不受影响）`
    );
  }
  cat.status = next;
  message.success(`「${cat.name}」已${next === '0' ? '启用' : '停用'}（演示数据仅存于当前会话）`);
}

async function addAttr(): Promise<void> {
  if (!current.value) return;
  if (isBackendMode()) {
    const payload: CategoryAttrSaveDTO = {
      attrKey: `attr_${Date.now()}`,
      attrName: '新属性',
      attrType: 'text',
      isRequired: '0',
      isSearchable: '0',
      isUnique: '0'
    };
    try {
      await addCategoryAttr(current.value.id, payload);
      await loadAttrs(current.value.id);
      message.success('属性模板已同步后台');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  db.categoryAttrs.push({
    id: `AT${Date.now()}`,
    categoryId: current.value.id,
    key: `attr_${db.categoryAttrs.length + 1}`,
    name: '新属性',
    type: 'text',
    required: false,
    searchable: false,
    unique: false,
    status: '0'
  });
  message.info('已新增属性模板（演示），正式环境需走分类维护流程');
}

/** 这两个按钮在演示态本来就只弹说明；后台态改为明确阻止，不制造「已保存」的假象 */
function categoryFormNotice(action: string): void {
  if (isBackendMode()) message.warning(`${action}后台录入表单尚未接入，本次操作已阻止`);
  else message.info(`${action}需选择上级分类（演示）`);
}
</script>

<template>
  <AsPage
    title="资产分类"
    desc="分类树对齐 GB/T 14885-2022 大类；分类绑定属性模板、折旧策略与编码前缀，建卡时继承；策略变更不影响已建卡片。"
  >
    <template #actions>
      <NButton size="small" @click="addAttr">＋ 新增属性</NButton>
      <NButton size="small" type="primary" @click="categoryFormNotice('新增分类')">＋ 新增分类</NButton>
    </template>

    <div class="cat-grid">
      <AsPanel title="分类树" :extra="`${db.categories.length} 个节点 · 点击查看详情`" class="tree-panel">
        <div class="tree">
          <button
            v-for="row in treeRows"
            :key="row.cat.id"
            type="button"
            class="tree-row"
            :class="{ 'is-active': row.cat.id === currentId }"
            :style="{ paddingLeft: `${6 + row.depth * 16}px` }"
            @click="currentId = row.cat.id"
          >
            <span class="tree-name">
              <strong>{{ row.cat.name }}</strong>
              <span class="tree-code">{{ row.cat.code }}</span>
            </span>
            <span class="tree-meta">
              <NTag v-if="!row.cat.isLeaf" size="small" :bordered="false" type="default">父级</NTag>
              <NTag v-if="row.cat.status === '1'" size="small" :bordered="false" type="warning">停用</NTag>
              <span class="tree-count">
                {{ row.cat.isLeaf ? `${assetCount(row.cat.id)} 件` : `${childrenCount(row.cat.id)} 子类` }}
              </span>
            </span>
          </button>
        </div>
      </AsPanel>

      <div v-if="current" class="detail-col">
        <AsPanel :title="`分类详情 · ${current.name}`" :extra="`编码 ${current.code} · 层级 ${current.level}`">
          <NDescriptions :column="2" size="small" label-placement="left" bordered>
            <NDescriptionsItem label="国标映射">{{ current.gbCode ?? '—（自定义分类）' }}</NDescriptionsItem>
            <NDescriptionsItem label="是否末级">
              {{ current.isLeaf ? '是（可建卡）' : '否（不可建卡）' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="固定资产">
              {{ current.isFixedAsset ? '是（计提折旧）' : '否（不计提）' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="IT 资产">{{ current.isItAsset ? '是' : '否' }}</NDescriptionsItem>
            <NDescriptionsItem label="默认折旧方法">
              {{ current.depreciationMethod ? depMethodLabel[current.depreciationMethod] : '—' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="年限 / 残值率">
              {{ current.usefulLifeMonths ? `${current.usefulLifeMonths} 个月` : '—' }} /
              {{ current.salvageRate !== undefined ? `${(current.salvageRate * 100).toFixed(1)}%` : '—' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="编码前缀">{{ current.codePrefix ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="下挂资产">{{ subtreeAssetCount(current.id) }} 件</NDescriptionsItem>
          </NDescriptions>
          <div class="rule-note">
            规则：分类不可跨父移动（需新建分类 +
            变更单迁移）；删除需无子分类、无卡片、无单据引用；停用后仅禁止新卡片与新单据选择。
          </div>
          <NSpace>
            <NButton size="small" @click="toggleStatus(current)">
              {{ current.status === '0' ? '停用分类' : '启用分类' }}
            </NButton>
            <NButton size="small" @click="categoryFormNotice('修改分类')">修改名称</NButton>
          </NSpace>
        </AsPanel>

        <AsPanel title="属性模板" :extra="`${attrs.length} 个字段 · 有值字段不可删除，只能停用`">
          <NDataTable size="small" :bordered="false" :columns="attrColumns" :data="attrs" :row-key="(r: any) => r.id" />
          <NEmpty v-if="!attrs.length" description="该分类未配置扩展属性" size="small" />
        </AsPanel>
      </div>
    </div>
  </AsPage>
</template>

<style scoped>
.cat-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: 16px;
  align-items: start;
}

.detail-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.tree {
  display: flex;
  flex-direction: column;
  max-height: 560px;
  overflow: auto;
}

.tree-row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 6px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
  transition: background 0.15s;
}

.tree-row:hover {
  background: var(--hover-bg-color);
}

.tree-row.is-active {
  background: var(--active-bg-color);
}

.tree-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tree-name strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.tree-code {
  font-size: 12px;
  color: var(--text-3);
}

.tree-meta {
  display: flex;
  flex: 0 0 auto;
  gap: 6px;
  align-items: center;
}

.tree-count {
  font-size: 12px;
  color: var(--text-3);
}

.rule-note {
  margin: 12px 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}

@media (max-width: 1100px) {
  .cat-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
