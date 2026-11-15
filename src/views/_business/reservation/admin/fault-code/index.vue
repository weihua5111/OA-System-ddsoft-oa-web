<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 故障分类页 /reservation/admin/fault-code：树形分类维护（工单/报修场景知识库的检索维度）。
 * 树接口返回 FaultCode[]，编辑只改名称与父子关系；前端不做层级校验。
 *
 * 依赖：faultCodeApi.tree / save / remove。
 */
import { onMounted, ref } from 'vue';
import { NButton, NEmpty, NInput, NPopconfirm } from 'naive-ui';
import { faultCodeApi } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const tree = ref<Api.Reservation.FaultCode[]>([]);
const editing = ref<Partial<Api.Reservation.FaultCode>>({});
const saving = ref(false);

async function load() {
  try {
    const res = await faultCodeApi.tree();
    tree.value = res.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[fault-code] load failed:', e);
    tree.value = [];
  }
}

function edit(node: Api.Reservation.FaultCode) {
  editing.value = { ...node };
}

function create(parentId?: string) {
  editing.value = { parentId, name: '' };
}

async function save() {
  if (saving.value || !editing.value.name) return;
  saving.value = true;
  try {
    const res = await faultCodeApi.save(editing.value as Record<string, unknown>);
    if (!res.error) {
      editing.value = {};
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[fault-code] save failed:', e);
  } finally {
    saving.value = false;
  }
}

async function remove(node: Api.Reservation.FaultCode) {
  try {
    const res = await faultCodeApi.remove(node.id);
    if (!res.error) load();
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[fault-code] remove failed:', e);
  }
}

onMounted(load);
</script>

<template>
  <div class="fc">
    <div class="fc__toolbar">
      <NButton type="primary" size="small" @click="create(undefined)">+ root</NButton>
    </div>

    <div class="fc__tree">
      <!-- eslint-disable-next-line vue/no-v-for-template-key -->
      <!--
 20261009-audit：key 只能放<template>（本块含 root 行与 children 两层，是多根），
           eslint 要求放真实元素。移到子元素会改变 DOM 层级并影响 .fc__tree 的排版，故就地抑制。 
-->
      <!--
 20261009-audit：本块含root 行与其 children 两层，是多根结构。
           Vue3 要求 key 落在 <template>，eslint 要求落在真实元素，二者不可兼得；
           把 key 下移到子元素会改变 DOM 层级并影响 .fc__tree 的 flex 排版，故整块抑制。 
-->
      <!-- eslint-disable vue/no-v-for-template-key -->
      <template v-for="root in tree" :key="root.id">
        <div class="fc__node fc__node--root">
          <span>{{ root.name }}</span>
          <span class="fc__ops">
            <NButton quaternary type="primary" size="tiny" @click="edit(root)">{{ t('action', 'edit') }}</NButton>
            <NButton quaternary type="primary" size="tiny" @click="create(root.id)">
              {{ t('action', 'add_child') }}
            </NButton>
            <NPopconfirm @positive-click="() => remove(root)">
              <template #trigger>
                <NButton quaternary type="error" size="tiny">{{ t('action', 'delete') }}</NButton>
              </template>
              {{ t('action', 'confirm_delete_category') }}
            </NPopconfirm>
          </span>
        </div>
        <div v-for="c in root.children ?? []" :key="c.id" class="fc__node fc__node--child">
          <span>{{ c.name }}</span>
          <span class="fc__ops">
            <NButton quaternary type="primary" size="tiny" @click="edit(c)">{{ t('action', 'edit') }}</NButton>
            <NPopconfirm @positive-click="() => remove(c)">
              <template #trigger>
                <NButton quaternary type="error" size="tiny">{{ t('action', 'delete') }}</NButton>
              </template>
              {{ t('action', 'confirm_delete_category') }}
            </NPopconfirm>
          </span>
        </div>
      </template>
      <NEmpty v-if="!tree.length" description="no fault codes" class="fc__empty" />
    </div>

    <!--
      20261009-audit：原为 `v-if="editing.name !== undefined"` + `:value="editing.name ?? ''"`。
      守卫本身已经保证了 name 不是 undefined（打开编辑器只有 edit() 与 create() 两条路径，
      两者都会把 name 赋成字符串），所以 `?? ''` 是永远走不到的死分支。
      去掉冗余兜底，让「是否展开编辑器」只由一个条件表达。
    -->
    <div v-if="editing.name !== undefined" class="fc__editor">
      <NInput
        :value="editing.name"
        size="small"
        placeholder="name"
        class="fc__editor-input"
        @update:value="(v: string) => (editing.name = v)"
      />
      <NButton type="primary" size="small" :loading="saving" @click="save">{{ t('action', 'save') }}</NButton>
    </div>
  </div>
</template>

<style scoped>
.fc__toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}
.fc__node {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 14px;
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 13px;
}
.fc__node--child {
  margin-left: 28px;
}
.fc__ops {
  display: flex;
  align-items: center;
  gap: 2px;
}
.fc__empty {
  padding: 40px 0;
}
.fc__editor {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: flex;
  gap: 8px;
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  padding: 12px;
}
.fc__editor-input {
  width: 180px;
}
</style>
