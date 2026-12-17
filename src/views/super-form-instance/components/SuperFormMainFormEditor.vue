<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例的「主表表单 + 成员」编辑弹框
 * <p>
 * 三块内容：主表表单（复用 SuperFormMainForm，编辑态全字段可编辑）、负责人、协作人。
 * <p>
 * 保存分两步：先 PUT /superform/instance 存主表表单数据，再 PUT /members 存负责人/协作人。
 * 两步都成功才算保存成功——只成功一半会让用户以为改完了，实际数据却没落全。
 * <p>
 * 姓名 ↔ ID：组件内维护 { id, name } 列表。详情接口只给 userId，姓名由全站
 * userId→姓名 映射解析（见 syncMembersFromProps），保存时仍只提交 ID。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import { ensureUserNames, userNameOf } from '@/service/api/collab-task';
import { saveSuperFormInstanceMainForm, updateSuperFormMembers } from '@/service/api/superFormCollab';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import SuperFormMainForm from './SuperFormMainForm.vue';

const props = defineProps<{
  /** 弹框显隐 */
  show: boolean;
  /** 实例 ID */
  instanceId: string;
  /** 主表表单 ID */
  formId: number | null;
  /** 主表表单当前数据 */
  modelValue: Record<string, unknown>;
  /** 负责人 ID */
  ownerId?: string;
  /** 协作人 ID 列表 */
  collaboratorIds?: string[];
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'SuperFormMainFormEditor' });

/** UserSelector 选中的人员结构（UserSelector 未导出该类型，这里按其契约本地声明） */
interface UserItem {
  id: string | number;
  name: string;
  photo?: string;
  dept?: string;
}

/** 人员项：ID + 姓名 */
interface PersonItem {
  id: string;
  name: string;
}

const message = useMessage();

/**
 * 20261108-chenweihua：弹框宽度写在脚本里再绑定。
 * <p>
 * NModal 会 teleport 到 body，scoped 样式打不进去，只能靠 style prop；
 * 写成脚本常量是为了不在模板里留静态内联样式。
 */
const modalStyle = { width: '960px' };

/* 主表表单 */

const mainFormRef = ref<InstanceType<typeof SuperFormMainForm> | null>(null);

/* 负责人 / 协作人 */

const owner = ref<PersonItem | null>(null);
const collaborators = ref<PersonItem[]>([]);

const ownerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const collaboratorSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

const ownerText = computed(() => owner.value?.name || '');

const collaboratorText = computed(() => collaborators.value.map(item => item.name).join('、'));

/**
 * 用 props 里的 ID 初始化成员，姓名走全站 userId→姓名 映射解析。
 * <p>
 * 20261217-chenweihua：浏览器批注「人名怎么是数字id？」——原来直接把 ID 当名字显示，
 * 负责人显示「1」、协作人显示一串 19 位雪花 ID。详情接口只回 ownerId / collaboratorIds，
 * 姓名统一用 collab-task 的缓存解析（数据源 GET /admin/userselector/list，全站只拉一次、
 * 在途请求共用），与任务 / 目标 tab 同一口径，避免同一个人在不同页签显示成两个名字。
 * <p>
 * 首次进入弹框时缓存可能还没就绪（userNameOf 未命中退回「用户N」），故等映射加载完再按
 * 当前列表的 ID 重写一次：ID 取自 refs 而不是发起请求前的快照，等待期间用户换了人也不会
 * 把旧名字写回去；保存仍提交 ID，姓名只是展示。
 */
async function syncMembersFromProps() {
  if (props.ownerId) {
    owner.value = { id: props.ownerId, name: userNameOf(props.ownerId) };
  } else {
    owner.value = null;
  }
  const ids = props.collaboratorIds ?? [];
  collaborators.value = ids.map(id => ({ id, name: userNameOf(id) }));
  if (!props.ownerId && !ids.length) return;
  await ensureUserNames();
  if (owner.value) {
    owner.value = { ...owner.value, name: userNameOf(owner.value.id) };
  }
  collaborators.value = collaborators.value.map(item => ({ ...item, name: userNameOf(item.id) }));
}

watch(
  () => props.show,
  async value => {
    if (value) await syncMembersFromProps();
  }
);

function openOwnerSelector() {
  ownerSelectorRef.value?.show();
}

function onOwnerConfirm(users: UserItem[]) {
  const picked = users?.[0];
  if (!picked) return;
  owner.value = { id: String(picked.id), name: picked.name };
}

function openCollaboratorSelector() {
  collaboratorSelectorRef.value?.show();
}

function onCollaboratorConfirm(users: UserItem[]) {
  collaborators.value = (users ?? []).map(item => ({ id: String(item.id), name: item.name }));
}

/* 保存 */

const saving = ref(false);

async function handleSave() {
  saving.value = true;
  try {
    const mainFormData = mainFormRef.value?.getValue?.() ?? props.modelValue ?? {};

    const formResult = await saveSuperFormInstanceMainForm(props.instanceId, mainFormData);
    if (formResult.error) {
      message.error(formResult.error.message || '主表表单保存失败');
      return;
    }

    const memberResult = await updateSuperFormMembers(props.instanceId, {
      ownerId: owner.value?.id,
      collaboratorIds: collaborators.value.map(item => item.id)
    });
    if (memberResult.error) {
      message.error(memberResult.error.message || '成员保存失败');
      return;
    }

    message.success('保存成功');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 业务失败会被请求封装 re-throw，落到这里
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

function handleCancel() {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    preset="card"
    title="编辑主表表单"
    :show="show"
    :style="modalStyle"
    :bordered="false"
    @update:show="value => emit('update:show', value)"
  >
    <NSpin :show="saving">
      <div class="editor__scroll">
        <!-- 主表表单：编辑态不传 collapse-fields，全部字段可编辑 -->
        <SuperFormMainForm ref="mainFormRef" :form-id="formId" :model-value="modelValue" :read-only="false" />

        <!-- 负责人 -->
        <div class="editor__row">
          <span class="editor__label">负责人</span>
          <span class="editor__value">{{ ownerText }}</span>
          <NButton size="small" @click="openOwnerSelector">选择</NButton>
        </div>

        <!-- 协作人 -->
        <div class="editor__row">
          <span class="editor__label">协作人</span>
          <span class="editor__value">{{ collaboratorText }}</span>
          <NButton size="small" @click="openCollaboratorSelector">选择</NButton>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
      </NSpace>
    </template>

    <!-- 20261108-chenweihua：选择器弹在弹框之上，需要更高的 z-index -->
    <UserSelector ref="ownerSelectorRef" :limit="1" :z-index="3000" @confirm="onOwnerConfirm" />
    <UserSelector ref="collaboratorSelectorRef" :limit="0" :z-index="3000" @confirm="onCollaboratorConfirm" />
  </NModal>
</template>

<style scoped>
.editor__scroll {
  max-height: 80vh;
  overflow: auto;
  padding-right: 4px;
}
.editor__row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}
.editor__label {
  width: 60px;
  font-size: 13px;
  opacity: 0.75;
}
.editor__value {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  word-break: break-all;
}
</style>
