<script setup lang="ts">
// 20261219-chenweihua：资产分类与属性模板（分类树 + 分类详情 + 属性模板 + 折旧策略继承）。
// 依赖：AsPage/AsPanel、demo/index、demo/mode、demo/source、service/api/asset、components/cell。
// 被依赖：路由 /asset/category。
// 约束：仅末级分类可建卡；模板字段有值后不可删除只能停用；后台态读写走接口，失败显示空态不回退种子。
import { computed, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { addCategory, addCategoryAttr, getCategoryAttrs, setCategoryStatus, updateCategory } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { CategoryAttrSaveDTO, CategorySaveDTO } from '@/types/api/asset';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import { tagCell } from './components/cell';
import { db, depMethodLabel } from './demo';
import { demoMode } from './demo/mode';
import { isBackendMode, mapCategoryAttr, reloadAssetData } from './demo/source';
import type { AssetCategory, CategoryAttr, DepMethod } from './demo/types';
import { ASSET_PERMS } from './perms';

defineOptions({ name: 'AssetCategory' });

const catModalStyle = { width: '560px' };
const attrModalStyle = { width: '520px' };

// 20261220-chenweihua：写操作按钮按权限门控，读操作不门控。
const { hasAuth } = useAuth();
const message = useMessage();
const currentId = ref('C17');

const current = computed(() => db.categories.find(c => c.id === currentId.value) ?? db.categories[0]);

/** 可直接作为父节点的分类：后台要求父级必须是末级分类；顶层用 '0' */
const parentOptions = computed(() => [
  { label: '顶层分类', value: '0' },
  ...db.categories.filter(c => c.isLeaf).map(c => ({ label: `${c.name}（${c.code}）`, value: c.id }))
]);

const catModalShow = ref(false);
/** 非空表示编辑已有分类：编码只读、走 update 端点；空表示新增 */
const catEditingId = ref<string | null>(null);
const catForm = reactive({
  name: '',
  code: '',
  parentId: '0',
  gbCode: '',
  isFixedAsset: true,
  isItAsset: false,
  depreciationMethod: 'STRAIGHT' as DepMethod,
  usefulLifeMonths: 0,
  salvageRate: 0,
  codePrefix: ''
});
const depMethodOptions = Object.entries(depMethodLabel).map(([value, label]) => ({ label, value }));

const attrModalShow = ref(false);
const attrForm = reactive({
  key: '',
  name: '',
  type: 'text' as CategoryAttr['type'],
  required: false,
  unit: '',
  searchable: false,
  unique: false,
  options: ''
});
const attrTypeOptions = [
  { label: '文本', value: 'text' },
  { label: '数值', value: 'number' },
  { label: '日期', value: 'date' },
  { label: '下拉', value: 'select' },
  { label: '开关', value: 'boolean' }
];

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

function openAttrModal(): void {
  attrForm.key = '';
  attrForm.name = '';
  attrForm.type = 'text';
  attrForm.required = false;
  attrForm.unit = '';
  attrForm.searchable = false;
  attrForm.unique = false;
  attrForm.options = '';
  attrModalShow.value = true;
}

/** 属性键在同一分类下唯一、类型必填；后台校验兜底，前端先挡一层避免白跑一趟 */
async function submitAttr(): Promise<void> {
  if (!current.value) return;
  const key = attrForm.key.trim();
  const name = attrForm.name.trim();
  if (!key || !name) {
    message.warning('属性键与显示名为必填项');
    return;
  }
  const exists = demoMode.value
    ? db.categoryAttrs.some(a => a.categoryId === current.value!.id && a.key === key)
    : attrsFromApi.value.some(a => a.key === key);
  if (exists) {
    message.error('属性键在同一分类下已存在');
    return;
  }
  const options =
    attrForm.type === 'select'
      ? attrForm.options
          .split(/[,，]/)
          .map(s => s.trim())
          .filter(Boolean)
      : [];
  if (attrForm.type === 'select' && !options.length) {
    message.warning('下拉类型需填写选项（多个用逗号分隔）');
    return;
  }
  if (isBackendMode()) {
    const payload: CategoryAttrSaveDTO = {
      attrKey: key,
      attrName: name,
      attrType: attrForm.type,
      options: options.length ? JSON.stringify(options) : undefined,
      isRequired: attrForm.required ? '1' : '0',
      unit: attrForm.unit.trim() || undefined,
      isSearchable: attrForm.searchable ? '1' : '0',
      isUnique: attrForm.unique ? '1' : '0'
    };
    try {
      await addCategoryAttr(current.value.id, payload);
      await loadAttrs(current.value.id);
      attrModalShow.value = false;
      message.success('属性模板已同步后台');
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开供修改
    }
    return;
  }
  db.categoryAttrs.push({
    id: `AT${Date.now()}`,
    categoryId: current.value.id,
    key,
    name,
    type: attrForm.type,
    options: options.length ? options : undefined,
    required: attrForm.required,
    unit: attrForm.unit.trim() || undefined,
    searchable: attrForm.searchable,
    unique: attrForm.unique,
    status: '0'
  });
  attrModalShow.value = false;
  message.success('属性模板已创建（演示数据仅存于当前会话）');
}

function fillCatForm(cat?: AssetCategory): void {
  const defaults = {
    name: '',
    code: '',
    parentId: current.value?.id ?? '0',
    gbCode: '',
    isFixedAsset: true,
    isItAsset: false,
    depreciationMethod: 'STRAIGHT' as DepMethod,
    usefulLifeMonths: 0,
    salvageRate: 0,
    codePrefix: ''
  };
  Object.assign(catForm, defaults, cat ?? {});
}

function openCatModal(cat?: AssetCategory): void {
  catEditingId.value = cat?.id ?? null;
  fillCatForm(cat);
  catModalShow.value = true;
}

/** 分类表单的公共字段（不含编码/父级：编码创建后不可改、父级编辑时锁定） */
function catCommonFields() {
  return {
    gbCode: catForm.gbCode.trim() || undefined,
    isFixedAsset: catForm.isFixedAsset,
    isItAsset: catForm.isItAsset,
    depreciationMethod: catForm.depreciationMethod,
    usefulLifeMonths: catForm.usefulLifeMonths || undefined,
    salvageRate: catForm.salvageRate || undefined,
    codePrefix: catForm.codePrefix.trim() || undefined
  };
}

function catPayload(): CategorySaveDTO {
  return {
    categoryCode: catForm.code.trim(),
    categoryName: catForm.name.trim(),
    parentId: catForm.parentId,
    gbCode: catForm.gbCode.trim() || undefined,
    defaultDepreciationMethod: catForm.depreciationMethod,
    defaultUsefulLife: catForm.usefulLifeMonths || undefined,
    defaultSalvageRate: catForm.salvageRate ? String(catForm.salvageRate) : undefined,
    codePrefix: catForm.codePrefix.trim() || undefined,
    isFixedAsset: catForm.isFixedAsset ? '1' : '0',
    isItAsset: catForm.isItAsset ? '1' : '0'
  };
}

/** 新增/编辑分类：编码全局唯一且创建后不可改；父级必须是末级分类（后台 assertLeaf） */
function validateCat(): string | null {
  if (!catForm.name.trim() || !catForm.code.trim()) return '分类名称与分类编码为必填项';
  if (!catEditingId.value && db.categories.some(c => c.code === catForm.code.trim())) {
    return '分类编码已存在，编码全局唯一且创建后不可修改';
  }
  if (catForm.parentId !== '0' && !db.categories.some(c => c.id === catForm.parentId)) {
    return '上级分类不存在，请重新选择';
  }
  return null;
}

async function submitCatBackend(): Promise<void> {
  const editingId = catEditingId.value;
  try {
    if (editingId) await updateCategory(editingId, catPayload());
    else await addCategory(catPayload());
    await reloadAssetData();
    catModalShow.value = false;
    message.success(editingId ? '分类已更新并同步后台' : '分类已同步后台');
  } catch {
    // 请求层已原样弹出后端错误，表单保持打开供修改
  }
}

function submitCatLocal(): void {
  const editingId = catEditingId.value;
  const common = catCommonFields();
  if (editingId) {
    const cat = db.categories.find(c => c.id === editingId);
    if (cat) Object.assign(cat, { name: catForm.name.trim(), ...common });
    message.success('分类已更新（演示数据仅存于当前会话）');
  } else {
    const parent = db.categories.find(c => c.id === catForm.parentId);
    db.categories.push({
      id: `C${Date.now()}`,
      code: catForm.code.trim(),
      name: catForm.name.trim(),
      parentId: catForm.parentId,
      level: parent ? parent.level + 1 : 1,
      isLeaf: true,
      ...common,
      status: '0',
      sort: db.categories.length + 1
    });
    message.success('分类已创建（演示数据仅存于当前会话）');
  }
  catModalShow.value = false;
}

async function submitCat(): Promise<void> {
  const error = validateCat();
  if (error) {
    message.warning(error);
    return;
  }
  if (isBackendMode()) await submitCatBackend();
  else submitCatLocal();
}
</script>

<template>
  <AsPage
    title="资产分类"
    desc="分类树对齐 GB/T 14885-2022 大类；分类绑定属性模板、折旧策略与编码前缀，建卡时继承；策略变更不影响已建卡片。"
  >
    <template #actions>
      <NButton v-if="hasAuth(ASSET_PERMS.categoryAdd.code)" size="small" @click="openAttrModal">＋ 新增属性</NButton>
      <!-- openCatModal 首参为可选分类；模板事件会传入 MouseEvent，按原运行时透传并在编译期断言 -->
      <NButton
        v-if="hasAuth(ASSET_PERMS.categoryAdd.code)"
        size="small"
        type="primary"
        @click="openCatModal($event as unknown as AssetCategory)"
      >
        ＋ 新增分类
      </NButton>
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
            <NButton v-if="hasAuth(ASSET_PERMS.categoryEdit.code)" size="small" @click="toggleStatus(current)">
              {{ current.status === '0' ? '停用分类' : '启用分类' }}
            </NButton>
            <NButton v-if="hasAuth(ASSET_PERMS.categoryEdit.code)" size="small" @click="openCatModal(current)">
              修改名称
            </NButton>
          </NSpace>
        </AsPanel>

        <AsPanel title="属性模板" :extra="`${attrs.length} 个字段 · 有值字段不可删除，只能停用`">
          <NDataTable size="small" :bordered="false" :columns="attrColumns" :data="attrs" :row-key="(r: any) => r.id" />
          <NEmpty v-if="!attrs.length" description="该分类未配置扩展属性" size="small" />
        </AsPanel>
      </div>
    </div>

    <NModal
      v-model:show="catModalShow"
      preset="card"
      :title="catEditingId ? '修改分类' : '新增分类'"
      :style="catModalStyle"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="96" size="small">
        <NFormItem label="分类名称"><NInput v-model:value="catForm.name" placeholder="如：便携式计算机" /></NFormItem>
        <NFormItem label="分类编码">
          <NInput v-model:value="catForm.code" placeholder="如：A010101" :disabled="!!catEditingId" />
          <template #feedback>编码全局唯一，创建后不可修改</template>
        </NFormItem>
        <NFormItem label="上级分类">
          <NSelect v-model:value="catForm.parentId" :options="parentOptions" :disabled="!!catEditingId" />
        </NFormItem>
        <NFormItem label="国标代码">
          <NInput v-model:value="catForm.gbCode" placeholder="可选，GB/T 14885 编码" />
        </NFormItem>
        <NFormItem label="编码前缀">
          <NInput v-model:value="catForm.codePrefix" placeholder="可选，资产编码前缀" />
        </NFormItem>
        <NFormItem label="折旧方法">
          <NSelect v-model:value="catForm.depreciationMethod" :options="depMethodOptions" />
        </NFormItem>
        <NFormItem label="使用年限（月）"><NInputNumber v-model:value="catForm.usefulLifeMonths" :min="0" /></NFormItem>
        <NFormItem label="残值率（%）">
          <NInputNumber v-model:value="catForm.salvageRate" :min="0" :max="100" :precision="2" />
        </NFormItem>
        <NFormItem label="固定资产"><NSwitch v-model:value="catForm.isFixedAsset" /></NFormItem>
        <NFormItem label="IT 资产"><NSwitch v-model:value="catForm.isItAsset" /></NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="catModalShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitCat">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="attrModalShow"
      preset="card"
      :title="`新增属性 · ${current?.name ?? ''}`"
      :style="attrModalStyle"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="属性键"><NInput v-model:value="attrForm.key" placeholder="如：cpuModel" /></NFormItem>
        <NFormItem label="显示名"><NInput v-model:value="attrForm.name" placeholder="如：CPU 型号" /></NFormItem>
        <NFormItem label="类型">
          <NSelect v-model:value="attrForm.type" :options="attrTypeOptions" />
        </NFormItem>
        <NFormItem v-if="attrForm.type === 'select'" label="选项">
          <NInput v-model:value="attrForm.options" placeholder="多个选项用逗号分隔" />
        </NFormItem>
        <NFormItem label="单位"><NInput v-model:value="attrForm.unit" placeholder="可选，如：GHz" /></NFormItem>
        <NFormItem label="必填"><NSwitch v-model:value="attrForm.required" /></NFormItem>
        <NFormItem label="可检索"><NSwitch v-model:value="attrForm.searchable" /></NFormItem>
        <NFormItem label="唯一"><NSwitch v-model:value="attrForm.unique" /></NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="attrModalShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitAttr">保存</NButton>
        </NSpace>
      </template>
    </NModal>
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
