<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { jsonClone } from '@sa/utils';
import {
  type AppClassify,
  type AppClassifyOperateParams,
  fetchCheckBusinessTypeUnique,
  fetchCreateAppClassify,
  fetchGetAllAppClassifyList,
  fetchGetAppClassify,
  fetchGetBusinessTypeList,
  fetchUpdateAppClassify
} from '@/service/api/app-classify';
import { useAppStore } from '@/store/modules/app';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import IconSelector from '@/components/selector/IconSelector.vue';
import BusinessTypeSelector from '@/views/_business/hhy/hhy/centre/components/BusinessTypeSelector.vue';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'ClassifyForm'
});

interface Props {
  visible: boolean;
  editingId: CommonType.IdType | null;
  editingData: AppClassify | null;
  treeData: AppClassify[];
}

interface Emits {
  (e: 'submitted'): void;
  (e: 'close'): void;
  (e: 'update:visible', value: boolean): void;
}

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();
const appStore = useAppStore();

const loading = ref(false);

/** 翻译函数：中文模式返回第一个参数，英文模式返回第二个参数 */
function tr(zh: string, en: string) {
  return !appStore.locale || appStore.locale === 'zh-CN' ? zh : en;
}

const title = computed(() => {
  return props.editingId ? tr('编辑分类', 'Edit Classify') : tr('新增分类', 'Add Classify');
});

type Model = AppClassifyOperateParams;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    name: '',
    classifyName: '',
    classifyCode: '',
    icon: '',
    backgroundColor: '#ffffff',
    sort: 0,
    status: 0,
    remark: '',
    parentId: 0,
    type: '',
    businessType: ''
  };
}

type RuleKey = Extract<keyof Model, 'name'>;

const rules: Record<RuleKey, App.Global.FormRule> = {
  name: createRequiredRule(tr('分类名称', 'Name'))
};

/** 预设图标列表 */
const iconList = [
  'material-symbols:folder-outline',
  'material-symbols:star-outline',
  'material-symbols:apps',
  'material-symbols:dashboard-outline',
  'material-symbols:settings-outline',
  'material-symbols:person-outline',
  'material-symbols:description-outline',
  'material-symbols:work-outline',
  'material-symbols:calendar-today-outline',
  'material-symbols:notifications-outline',
  'material-symbols:chat-bubble-outline',
  'material-symbols:mail-outline',
  'material-symbols:cloud-outline',
  'material-symbols:storage-outline',
  'material-symbols:build-outline',
  'material-symbols:inventory-2-outline',
  'material-symbols:home-outline',
  'material-symbols:business-outline',
  'material-symbols:analytics-outline',
  'material-symbols:support-outline',
  'material-symbols:security-outline',
  'material-symbols:palette-outline',
  'material-symbols:schedule-outline',
  'material-symbols:task-outline'
];

const selectedIcon = ref('');
const iconSelectorVisible = ref(false);

/** 业务类型选项 */
const businessTypeOptions = ref<{ label: string; value: string }[]>([]);

/**
 * 20261105-chenweihua：业务类型改为多选。
 * 一个分组 = 上级分类相同 + 分类名称相同的一批记录，每个业务类型对应其中一条记录，
 * 因此勾选 N 个业务类型就是 N 条分类，保存时逐个落库（后端 businessType 仍是单值，不改接口）。
 */
const businessTypes = ref<string[]>([]);

/** 分组内已存在的记录，key 为业务类型编码（空串表示未设置业务类型的那条） */
const groupMembers = ref<Record<string, { id: string; classifyCode: string }>>({});

/** 上级分类归一化：0、空串、null 都表示一级分类 */
function normalizeParentId(value: unknown) {
  const pid = String(value ?? '');
  return pid === '0' || pid === 'null' || pid === 'undefined' ? '' : pid;
}

/**
 * 20261105-chenweihua：前端生成分组编码。
 * 后端保存时会拿 classifyCode 兜底定位记录（同 id 冲突时以 code 查到的那条为准），
 * 所以一次生成的多条必须各自拥有唯一编码，否则后续改其中一条会误伤另一条。
 * 后缀位数保证总长度与后端自动生成的 `C+13位毫秒` 不同长度，不可能撞车。
 */
let codeSeq = 0;
function generateClassifyCode() {
  codeSeq += 1;
  return `C${Date.now()}${codeSeq}`;
}

/** 业务类型选择器抽屉可见性 */
const businessTypeDrawerVisible = ref(false);

/** 加载业务类型列表 */
async function loadBusinessTypes() {
  try {
    const { data } = await fetchGetBusinessTypeList();
    if (data) {
      businessTypeOptions.value = data.map((item: any) => ({
        label: item.name,
        value: item.code
      }));
    }
  } catch (err) {
    console.error('Failed to load business types:', err);
  }
}

function selectIcon(icon: string) {
  selectedIcon.value = icon;
  model.value.icon = icon;
}

function handleIconConfirm(icon: { image: string }) {
  selectedIcon.value = icon.image;
  model.value.icon = icon.image;
  iconSelectorVisible.value = false;
}

async function loadData() {
  // 优先使用 editingData（直接从列表传入，避免大数字精度丢失）
  if (props.editingData) {
    const data = props.editingData;
    model.value = jsonClone({
      id: data.id != null ? String(data.id) : undefined,
      name: data.name || (data as any).classifyName,
      classifyName: data.name || (data as any).classifyName,
      classifyCode: (data as any).classifyCode || data.code || '',
      icon: data.icon || '',
      backgroundColor: data.backgroundColor || '#ffffff',
      sort: Number(data.sort) || 0,
      status: Number(data.status) ?? 1,
      remark: data.remark || '',
      parentId: String(data.parentId ?? '0'),
      type: (data as any).type || '',
      businessType: (data as any).businessType || ''
    });
    selectedIcon.value = data.icon || '';
    return;
  }

  // 兜底：从 API 获取
  if (props.editingId) {
    const idToFetch = Number(props.editingId);
    loading.value = true;
    try {
      const { data, error } = await fetchGetAppClassify(idToFetch);
      if (data) {
        model.value = jsonClone({
          id: data.id != null ? String(data.id) : undefined,
          name: data.name || (data as any).classifyName,
          classifyName: data.name || (data as any).classifyName,
          classifyCode: (data as any).classifyCode || data.code || '',
          icon: data.icon,
          backgroundColor: data.backgroundColor,
          sort: Number(data.sort) || 0,
          status: Number(data.status) || 0,
          remark: data.remark,
          parentId: String(data.parentId ?? '0'),
          type: (data as any).type || '',
          businessType: (data as any).businessType || ''
        });
        selectedIcon.value = data.icon || '';
      }
    } finally {
      loading.value = false;
    }
  }
}

/**
 * 20261105-chenweihua：拉全量分类，把「同上级分类 + 同分类名称」的兄弟记录识别为一个分组，
 * 用于编辑时整组回显业务类型、保存时区分哪些类型已存在（走更新）、哪些是新勾选（走新增）。
 */
async function syncGroupMembers() {
  const { data } = await fetchGetAllAppClassifyList();
  const list = Array.isArray(data) ? data : [];
  const pid = normalizeParentId(model.value.parentId);
  const name = String(model.value.name ?? '');

  const members: Record<string, { id: string; classifyCode: string }> = {};
  const types: string[] = [];
  list.forEach(item => {
    if (normalizeParentId(item.parentId) !== pid || String(item.name ?? '') !== name) return;
    const id = String(item.id ?? '');
    if (!id || id === 'null' || id === 'undefined') return;
    const type = String(item.businessType ?? '');
    members[type] = { id, classifyCode: String(item.code || '') };
    if (type && !types.includes(type)) types.push(type);
  });

  // 兜底：万一全量接口没返回当前记录（数据刚写入未同步），仍按表单自身的 id/编码认它
  const ownId = String(model.value.id ?? '');
  const ownType = String(model.value.businessType ?? '');
  if (ownId && !members[ownType]) {
    members[ownType] = { id: ownId, classifyCode: String(model.value.classifyCode ?? '') };
    if (ownType && !types.includes(ownType)) types.push(ownType);
  }

  groupMembers.value = members;
  businessTypes.value = types;
}

async function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();
  selectedIcon.value = '';
  businessTypes.value = [];
  groupMembers.value = {};
  if (props.editingId) {
    await loadData();
    await syncGroupMembers();
  } else if (props.editingData?.parentId) {
    model.value.parentId = props.editingData.parentId;
  }
}

function closeModal() {
  emit('update:visible', false);
  emit('close');
}

/** 业务类型编码转显示名，找不到就回落编码本身，保证报错信息可读 */
function businessTypeLabel(code: string) {
  return businessTypeOptions.value.find(item => item.value === code)?.label || code;
}

/**
 * 重名校验：同一个上级分类 + 同一个业务类型下，分类名称不允许重复。
 * 分组内已有的记录本来就叫这个名字，不能算冲突。
 * @returns 冲突的业务类型编码，没有冲突返回 null
 */
function findDuplicatedType(list: AppClassify[], types: string[], target: { pid: string; classifyName: string }) {
  const memberIds = new Set(Object.values(groupMembers.value).map(item => item.id));
  for (const type of types) {
    const hit = list.some(item => {
      const id = String(item.id ?? '');
      if (memberIds.has(id)) return false;
      return (
        normalizeParentId(item.parentId) === target.pid &&
        String(item.businessType ?? '') === type &&
        String(item.name ?? '').trim() === target.classifyName
      );
    });
    if (hit) return type;
  }
  return null;
}

/** 一级分类的业务类型全局唯一，只校验本次新增的类型（分组内已有的类型本来就属于自己） */
async function hasTopLevelTypeConflict(types: string[]) {
  if (normalizeParentId(model.value.parentId)) return false;
  for (const type of types) {
    if (type && !groupMembers.value[type]) {
      // eslint-disable-next-line no-await-in-loop
      const { data: isUnique } = await fetchCheckBusinessTypeUnique(type);
      if (!isUnique) {
        window.$message?.error(tr('该业务类型已存在，一级分类的业务类型不能重复', 'Business type already used'));
        return true;
      }
    }
  }
  return false;
}

/** 分组内某业务类型对应的已有记录；没选业务类型（空串）时回落当前记录本身，避免重复新建 */
function resolveMember(type: string, selfId: string, selfCode: string) {
  const member = groupMembers.value[type];
  if (member) return member;
  return type === '' && selfId ? { id: selfId, classifyCode: selfCode } : undefined;
}

/**
 * 逐个业务类型落库：已存在的类型更新原记录，新勾选的类型新建记录。
 * 取消勾选不做删除——分类下可能已经挂了应用，删除属于破坏性操作。
 * @returns 是否全部保存成功
 */
async function saveGroup(rest: Omit<AppClassifyOperateParams, 'name'>, classifyName: string, types: string[]) {
  const selfId = String(rest.id ?? '');
  const selfCode = String(model.value.classifyCode ?? '');
  let created = 0;
  let updated = 0;

  for (const type of types) {
    const member = resolveMember(type, selfId, selfCode);
    const payload: AppClassifyOperateParams = {
      ...rest,
      classifyName,
      businessType: type,
      id: member?.id,
      // 每条记录必须有各自唯一的编码，否则后端按编码兜底定位时会改到别的记录上
      classifyCode: member?.classifyCode || generateClassifyCode()
    };
    const request = member ? fetchUpdateAppClassify : fetchCreateAppClassify;
    // 串行保存：并行会让后端按毫秒生成的编码撞车，且任一失败时需要立刻停止
    // eslint-disable-next-line no-await-in-loop
    const { error } = await request(payload);
    if (error) break;
    if (member) updated += 1;
    else created += 1;
  }

  // 全部成功
  if (created + updated === types.length) {
    if (updated === types.length) {
      window.$message?.success($t('common.updateSuccess'));
    } else if (created === types.length) {
      window.$message?.success(tr(`新增 ${created} 条分类`, `${created} classifies added`));
    } else {
      const text = tr(`已更新 ${updated} 条、新增 ${created} 条分类`, `Updated ${updated}, added ${created}`);
      window.$message?.success(text);
    }
    return true;
  }

  // 部分成功：中途失败的条目无法回滚（后端没有批量接口），返回 null 让上层照样刷新列表
  if (created + updated > 0) {
    const text = tr(`已保存 ${created + updated} 条，其余分类保存失败`, `${created + updated} saved, the rest failed`);
    window.$message?.warning(text);
    return null;
  }
  return false;
}

async function handleSubmit() {
  await validate();

  loading.value = true;
  try {
    const { name, ...rest } = model.value;
    const classifyName = String(name ?? '').trim();
    // 一个业务类型都没选时，按「无业务类型的单条分类」处理，与原来清空单选框的行为保持一致
    const types = businessTypes.value.length > 0 ? [...businessTypes.value] : [''];
    const pid = normalizeParentId(rest.parentId);

    // 校验用最新数据，避免别的窗口刚建了同名分类
    const { data, error: listError } = await fetchGetAllAppClassifyList();
    if (listError) return;

    const duplicated = findDuplicatedType(Array.isArray(data) ? data : [], types, { pid, classifyName });
    if (duplicated !== null) {
      const label = businessTypeLabel(duplicated);
      const zh = `业务类型「${label}」下已存在同名分类「${classifyName}」`;
      const en = `Classify "${classifyName}" already exists in "${label}"`;
      window.$message?.error(tr(zh, en));
      return;
    }

    // 一级分类的业务类型唯一性校验
    if (await hasTopLevelTypeConflict(types)) return;

    const saved = await saveGroup(rest, classifyName, types);
    // false = 一条都没写进去，保留抽屉让用户改后重试；null = 部分成功，同样要刷新列表
    if (saved === false) return;
    closeModal();
    emit('submitted');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.visible,
  val => {
    if (val) {
      handleUpdateModelWhenEdit();
      restoreValidation();
    }
  }
);

onMounted(() => {
  loadBusinessTypes();
});
</script>

<template>
  <NDrawer
    :show="visible"
    :title="title"
    display-directive="show"
    :width="640"
    class="max-w-90%"
    @update:show="emit('update:visible', $event)"
  >
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NSpin :show="loading">
        <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="100">
          <NFormItem :label="tr('上级分类', 'Parent Classify')" path="parentId">
            <NTreeSelect
              v-model:value="model.parentId"
              :options="treeData"
              :placeholder="tr('请选择上级分类', 'Please select parent classify')"
              clearable
              filterable
              key-field="id"
              label-field="name"
              children-field="children"
            />
          </NFormItem>

          <NFormItem :label="tr('分类名称', 'Name')" path="name">
            <NInput v-model:value="model.name" :placeholder="tr('请输入分类名称', 'Please enter classify name')" />
          </NFormItem>

          <NFormItem :label="tr('排序', 'Sort')" path="sort">
            <NInputNumber v-model:value="model.sort" :min="0" :max="9999" class="w-full" />
          </NFormItem>

          <NFormItem :label="tr('状态', 'Status')" path="status">
            <NRadioGroup v-model:value="model.status">
              <NRadio :value="0">{{ $t('dict.sys_normal_disable.normal') }}</NRadio>
              <NRadio :value="1">{{ $t('dict.sys_normal_disable.disable') }}</NRadio>
            </NRadioGroup>
          </NFormItem>

          <NFormItem :label="tr('业务类型', 'Business Type')" path="businessType">
            <!-- 20261105-chenweihua：改多选，一次勾选即为每个业务类型各生成一条同名分类 -->
            <NSelect
              v-model:value="businessTypes"
              multiple
              max-tag-count="responsive"
              :options="businessTypeOptions"
              :placeholder="tr('请选择业务类型（可多选）', 'Please select business type (multiple)')"
              clearable
              filterable
            >
              <template #action>
                <NButton text type="primary" @click="businessTypeDrawerVisible = true">
                  {{ $t('common.manage') }}
                </NButton>
              </template>
            </NSelect>
          </NFormItem>

          <NFormItem :label="$t('page.common.remark')" path="remark">
            <NInput
              v-model:value="model.remark"
              type="textarea"
              :rows="3"
              :placeholder="$t('page.common.remarkPlaceholder')"
            />
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace :size="16" justify="end">
          <NButton @click="closeModal">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <IconSelector
    v-model:visible="iconSelectorVisible"
    @confirm="handleIconConfirm"
    @cancel="iconSelectorVisible = false"
  />

  <BusinessTypeSelector v-model:visible="businessTypeDrawerVisible" />
</template>

<style scoped lang="scss">
.icon-selector {
  width: 100%;

  .icon-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 60px;
    border: 1px dashed var(--n-border-color);
    border-radius: 4px;
    margin-bottom: 12px;
    background: var(--n-color);
    cursor: pointer;
    transition:
      transform 0.2s,
      opacity 0.2s,
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s,
      box-shadow 0.2s;

    &:hover {
      border-color: var(--n-primary-color);
    }
  }

  .icon-list {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 8px;
    margin-bottom: 12px;

    .icon-item {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 36px;
      border: 1px solid var(--n-border-color);
      border-radius: 4px;
      cursor: pointer;
      transition:
        transform 0.2s,
        opacity 0.2s,
        background-color 0.2s,
        border-color 0.2s,
        color 0.2s,
        box-shadow 0.2s;

      &:hover {
        border-color: var(--n-primary-color);
        background: var(--n-primary-color-hover);
      }

      &.active {
        border-color: var(--n-primary-color);
        background: var(--n-primary-color-suppl);
        color: var(--n-primary-color);
      }
    }
  }

  .icon-actions {
    display: flex;
    justify-content: flex-end;
  }
}
</style>
