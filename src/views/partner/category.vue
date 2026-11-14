<script setup lang="ts">
// 20261113-chenweihua：分类分级与标签（演示，决策 D4；采购品类/渠道类型两棵树 + 自定义标签）。
import { computed, reactive, ref } from 'vue';
import { type TreeOption } from 'naive-ui';
import { addCategory, addTag, db, removeCategory, removeTag } from './demo/store';
import PvPage from './components/PvPage.vue';

// 20261114-chenweihua：文件名由路由约定固定为 category（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerCategory' });

const treeType = ref<'purchase' | 'channel'>('purchase');
const selectedKey = ref<string | null>(null);
const addCatShow = ref(false);
const catForm = reactive({ name: '', code: '', parentId: null as string | null });
const addTagShow = ref(false);
const tagForm = reactive({ name: '', color: '#1F7A6D' });
// 20261114-chenweihua：弹框宽度与分级色点写成脚本常量，模板里的静态 style 属性与全静态 style 绑定都会被 lint 拦下
const addCatModalStyle = { width: '440px' };
const addTagModalStyle = { width: '420px' };
const gradeDotColors = {
  a: '#c8912a',
  b: '#1f7a6d',
  c: '#2f6bff',
  d: '#e0a030',
  e: '#d64545'
};

// 20261114-chenweihua：直接用 naive-ui 的 TreeOption 描述树数据，
// 自定义 interface 少了索引签名，传给 NTree 时 TS2322（TreeNode[] 不能赋给 TreeOption[]）。
const treeData = computed<TreeOption[]>(() => {
  const list = db.categories.filter(c => c.type === treeType.value);
  const build = (parentId: string | null): TreeOption[] =>
    list
      .filter(c => c.parentId === parentId)
      .sort((a, b) => a.sort - b.sort)
      .map(c => ({ key: c.id, label: c.name, children: build(c.id) }));
  return build(null);
});
const parentOptions = computed(() =>
  db.categories.filter(c => c.type === treeType.value).map(c => ({ label: c.name, value: c.id }))
);
const selectedCat = computed(() => db.categories.find(c => c.id === selectedKey.value));
const partnerCount = (cid: string): number => db.partners.filter(p => p.categoryIds.includes(cid)).length;

function openAddCat(): void {
  Object.assign(catForm, { name: '', code: '', parentId: selectedKey.value });
  addCatShow.value = true;
}
function submitCat(): void {
  if (!catForm.name.trim()) return;
  addCategory({
    parentId: catForm.parentId,
    name: catForm.name,
    code: catForm.code || `C-${Date.now() % 10000}`,
    type: treeType.value,
    sort: db.categories.length + 1
  });
  addCatShow.value = false;
}
function deleteSelected(): void {
  if (selectedKey.value) {
    removeCategory(selectedKey.value);
    selectedKey.value = null;
  }
}
function openAddTag(): void {
  Object.assign(tagForm, { name: '', color: '#1F7A6D' });
  addTagShow.value = true;
}
function submitTag(): void {
  if (tagForm.name.trim()) {
    addTag(tagForm.name, tagForm.color);
    addTagShow.value = false;
  }
}
const swatches = ['#1F7A6D', '#2F6BFF', '#E0A030', '#B8418F', '#2FA36B', '#D64545', '#5E8B86', '#C8912A'];
</script>

<template>
  <PvPage
    title="分类分级与标签"
    desc="采购品类 / 渠道类型两棵分类树 · 伙伴多分类 · 自定义标签分群。等级调整在伙伴档案「角色分级」内按角色独立进行。"
  >
    <div class="cat-layout">
      <div class="panel tree-panel">
        <div class="panel-head">
          <NRadioGroup
            :value="treeType"
            size="small"
            @update:value="(v: unknown) => (treeType = v as 'purchase' | 'channel')"
          >
            <NRadioButton value="purchase">采购品类</NRadioButton>
            <NRadioButton value="channel">渠道类型</NRadioButton>
          </NRadioGroup>
          <div class="head-actions">
            <NButton size="small" type="primary" @click="openAddCat">＋ 分类</NButton>
            <NPopconfirm @positive-click="deleteSelected">
              <template #trigger>
                <NButton size="small" type="error" :disabled="!selectedKey">删除</NButton>
              </template>
              删除所选分类及其子分类？可撤销。
            </NPopconfirm>
          </div>
        </div>
        <NTree
          block-line
          :data="treeData"
          :selected-keys="selectedKey ? [selectedKey] : []"
          selectable
          default-expand-all
          @update:selected-keys="
            (keys: string[]) => {
              selectedKey = keys[0] ?? null;
            }
          "
        />
        <div v-if="selectedCat" class="cat-detail">
          <strong>{{ selectedCat.name }}</strong>
          <span>编码 {{ selectedCat.code }} · 关联伙伴 {{ partnerCount(selectedCat.id) }} 家</span>
        </div>
      </div>

      <div class="panel tag-panel">
        <div class="panel-head">
          <h3>标签体系</h3>
          <NButton size="small" type="primary" @click="openAddTag">＋ 标签</NButton>
        </div>
        <div class="tag-grid">
          <div v-for="t in db.tags" :key="t.id" class="tag-card">
            <span class="tag-dot" :style="{ background: t.color }" />
            <div class="tag-info">
              <strong>{{ t.name }}</strong>
              <span>{{ db.partners.filter(p => p.tagIds.includes(t.id)).length }} 家伙伴</span>
            </div>
            <NPopconfirm @positive-click="removeTag(t.id)">
              <template #trigger><button class="tag-del">×</button></template>
              删除标签「{{ t.name }}」？将从所有伙伴摘除，可撤销。
            </NPopconfirm>
          </div>
        </div>
        <div class="grade-note">
          <h4>分级口径（按角色独立评级）</h4>
          <div class="grade-row">
            <span class="g-dot" :style="{ background: gradeDotColors.a }" />
            A 战略 · 最高优先级资源倾斜
          </div>
          <div class="grade-row">
            <span class="g-dot" :style="{ background: gradeDotColors.b }" />
            B 优选 · 绩效 ≥90 自动晋级
          </div>
          <div class="grade-row">
            <span class="g-dot" :style="{ background: gradeDotColors.c }" />
            C 合格 · 正常合作
          </div>
          <div class="grade-row">
            <span class="g-dot" :style="{ background: gradeDotColors.d }" />
            D 观察 · 60–74 限制配额
          </div>
          <div class="grade-row">
            <span class="g-dot" :style="{ background: gradeDotColors.e }" />
            E 淘汰预警 · &lt;60 启动退出
          </div>
        </div>
      </div>
    </div>

    <NModal
      :show="addCatShow"
      preset="card"
      title="新增分类"
      :style="addCatModalStyle"
      @update:show="(v: boolean) => (addCatShow = v)"
    >
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="上级分类">
          <NSelect
            :value="catForm.parentId"
            :options="parentOptions"
            clearable
            placeholder="留空为顶级"
            @update:value="(v: unknown) => (catForm.parentId = v as string | null)"
          />
        </NFormItem>
        <NFormItem label="分类名称">
          <NInput :value="catForm.name" @update:value="(v: unknown) => (catForm.name = v as string)" />
        </NFormItem>
        <NFormItem label="编码">
          <NInput
            :value="catForm.code"
            placeholder="留空自动生成"
            @update:value="(v: unknown) => (catForm.code = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addCatShow = false">取消</NButton>
          <NButton type="primary" @click="submitCat">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="addTagShow"
      preset="card"
      title="新增标签"
      :style="addTagModalStyle"
      @update:show="(v: boolean) => (addTagShow = v)"
    >
      <NForm label-placement="left" label-width="70" size="small">
        <NFormItem label="名称">
          <NInput :value="tagForm.name" @update:value="(v: unknown) => (tagForm.name = v as string)" />
        </NFormItem>
        <NFormItem label="颜色">
          <NColorPicker
            :value="tagForm.color"
            :swatches="swatches"
            @update:value="(v: unknown) => (tagForm.color = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addTagShow = false">取消</NButton>
          <NButton type="primary" @click="submitTag">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.cat-layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: start;
}
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.panel-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-actions {
  display: flex;
  gap: 8px;
}
.cat-detail {
  margin-top: 14px;
  background: var(--pv-fill);
  border-radius: 4px;
  padding: 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cat-detail strong {
  font-size: 13px;
  color: var(--pv-text);
}
.cat-detail span {
  font-size: 12px;
  color: var(--pv-muted);
}
.tag-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.tag-card {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--pv-fill);
  border-radius: 11px;
  padding: 12px 12px;
}
.tag-dot {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  flex: 0 0 auto;
}
.tag-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tag-info strong {
  font-size: 13px;
  color: var(--pv-text);
}
.tag-info span {
  font-size: 11px;
  color: var(--pv-faint);
}
.tag-del {
  background: none;
  border: 0;
  color: var(--pv-faint);
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
}
.tag-del:hover {
  color: var(--pv-error);
}
.grade-note {
  margin-top: 18px;
  border-top: 1px dashed var(--pv-border);
  padding-top: 14px;
}
.grade-note h4 {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--pv-primary);
}
.grade-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--pv-text-2);
  padding: 4px 0;
}
.g-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: 0 0 auto;
}
@media (max-width: 900px) {
  .cat-layout {
    grid-template-columns: 1fr;
  }
  .tag-grid {
    grid-template-columns: 1fr;
  }
}
</style>
