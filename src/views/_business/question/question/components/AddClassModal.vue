<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import { SvgIcon } from '@/components/common';
import UserSelector from '@/components/UserSelector.vue';
import { getListColumn, moduleNameOf, saveClass } from '../api';
import type { KnowledgeColumn, KnowledgeUserType } from '../api';

const props = defineProps<{
  show: boolean;
  editData?: any;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const formRef = ref();
const userSelectorRef = ref();

const formData = ref({
  id: '' as number | string,
  columnId: null as number | null,
  moduleId: '',
  name: '',
  sort: 0,
  managerAuth: [] as string[]
});

/** 栏目下拉选项，额外挂上 moduleId，选中后直接带出所属模块 */
const columnOptions = ref<{ label: string; value: number; moduleId: string }[]>([]);
const releaseList = ref<any[]>([]);
const viewList = ref<any[]>([]);
const managerList = ref<any[]>([]);

/** 当前正在添加人员的权限类型：1-可发布 2-可查看 3-管理人员 */
const currentUserType = ref(1);

// 20261104-chenweihua：所属栏目不再必填，分类可以脱离栏目先建，模块由栏目带出
const rules = {
  name: { required: true, message: '请输入类型名称', trigger: 'blur' }
};

const isEdit = computed(() => Boolean(props.editData?.id));

watch(
  () => props.show,
  val => {
    if (val) {
      loadColumns();
      if (props.editData) {
        initEditData();
      } else {
        resetForm();
      }
    }
  }
);

const loadColumns = async () => {
  const { data, error } = await getListColumn();
  if (error) {
    message.error('加载栏目列表失败');
    return;
  }
  columnOptions.value = (data || []).map((item: KnowledgeColumn) => ({
    label: item.name,
    value: item.id,
    moduleId: item.moduleId
  }));
};

const initEditData = () => {
  const data = props.editData;
  formData.value = {
    id: data.id,
    columnId: data.columnId ?? null,
    moduleId: data.moduleId ? String(data.moduleId) : '',
    name: data.name,
    sort: data.sort ?? 0,
    managerAuth: data.managerAuth?.split(',')?.filter(Boolean) || []
  };
  releaseList.value = pickUsers(data.userList, 1);
  viewList.value = pickUsers(data.userList, 2);
  managerList.value = pickUsers(data.userList, 3);
};

/** 后端人员权限 → 弹窗内的用户对象 */
function pickUsers(userList: any[] | undefined, type: number) {
  return (userList ?? [])
    .filter((item: any) => item.type === type)
    .map((item: any) => ({ id: item.user?.id ?? item.userId, name: item.user?.name ?? item.userName }));
}

const resetForm = () => {
  formData.value = { id: '', columnId: null, moduleId: '', name: '', sort: 0, managerAuth: [] };
  releaseList.value = [];
  viewList.value = [];
  managerList.value = [];
};

/** 选中栏目即带出该栏目的模块；清空栏目时模块一并清空 */
const handleColumnChange = (value: number | null) => {
  const matched = value === null || value === undefined ? undefined : columnOptions.value.find(c => c.value === value);
  formData.value.moduleId = matched?.moduleId ?? '';
};

/** 打开用户选择器，已选人员回显，确认后整体覆盖当前权限类型的人员列表 */
const openUserSelector = (type: number) => {
  currentUserType.value = type;
  userSelectorRef.value?.show(listOfType(type));
};

function listOfType(type: number) {
  if (type === 1) return releaseList.value;
  if (type === 2) return viewList.value;
  return managerList.value;
}

function setListOfType(type: number, users: any[]) {
  const list = users.map(user => ({ id: user.id, name: user.name, photo: user.photo }));
  if (type === 1) releaseList.value = list;
  else if (type === 2) viewList.value = list;
  else managerList.value = list;
}

const handleUserConfirm = (users: any[]) => {
  setListOfType(currentUserType.value, users || []);
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  const users: any[] = [
    ...toPayload(releaseList.value, 1),
    ...toPayload(viewList.value, 2),
    ...toPayload(managerList.value, 3)
  ];

  const { error } = await saveClass({
    id: formData.value.id || null,
    columnId: formData.value.columnId,
    moduleId: formData.value.moduleId,
    name: formData.value.name,
    sort: formData.value.sort,
    managerAuth: formData.value.managerAuth.join(','),
    users
  });

  if (error) {
    message.error('保存失败');
    return;
  }
  message.success('保存成功');
  emit('success');
  handleClose();
};

/** 弹窗内用户对象 → 后端人员权限入参 */
function toPayload(list: any[], type: KnowledgeUserType) {
  return list.map(user => ({ userId: String(user.id), userName: user.name, type }));
}

const handleClose = () => {
  emit('update:show', false);
};
</script>

<template>
  <div>
    <NModal
      :show="show"
      preset="card"
      :title="isEdit ? '修改类型' : '新建类型'"
      class="w-auto"
      :style="{ maxWidth: '900px' }"
      :mask-closable="false"
      @update:show="handleClose"
    >
      <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top">
        <NGrid :cols="3" :x-gap="24">
          <NGi>
            <NFormItem label="所属栏目" path="columnId">
              <NSelect
                v-model:value="formData.columnId"
                :options="columnOptions"
                clearable
                placeholder="请选择栏目"
                @update:value="handleColumnChange"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="类型名称" path="name">
              <NInput v-model:value="formData.name" placeholder="请输入类型名称" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="所属模块">
              <NInput :value="moduleNameOf(formData.moduleId)" disabled placeholder="选择栏目后自动填充" />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="可发布人员">
          <div class="user-list">
            <div v-for="user in releaseList" :key="user.id" class="user-item">
              <NAvatar :size="48" :src="user.photo">{{ user.name?.charAt(0) }}</NAvatar>
              <span>{{ user.name }}</span>
            </div>
            <div
              class="add-user-btn"
              role="button"
              tabindex="0"
              @click="openUserSelector(1)"
              @keydown.enter.prevent="openUserSelector(1)"
              @keydown.space.prevent="openUserSelector(1)"
            >
              <SvgIcon icon="material-symbols:add" class="text-24px" />
            </div>
          </div>
        </NFormItem>

        <NFormItem label="可查看人员">
          <div class="user-list">
            <div v-for="user in viewList" :key="user.id" class="user-item">
              <NAvatar :size="48" :src="user.photo">{{ user.name?.charAt(0) }}</NAvatar>
              <span>{{ user.name }}</span>
            </div>
            <div
              class="add-user-btn"
              role="button"
              tabindex="0"
              @click="openUserSelector(2)"
              @keydown.enter.prevent="openUserSelector(2)"
              @keydown.space.prevent="openUserSelector(2)"
            >
              <SvgIcon icon="material-symbols:add" class="text-24px" />
            </div>
          </div>
        </NFormItem>

        <NFormItem label="管理人员">
          <div class="user-list">
            <div v-for="user in managerList" :key="user.id" class="user-item">
              <NAvatar :size="48" :src="user.photo">{{ user.name?.charAt(0) }}</NAvatar>
              <span>{{ user.name }}</span>
            </div>
            <div
              class="add-user-btn"
              role="button"
              tabindex="0"
              @click="openUserSelector(3)"
              @keydown.enter.prevent="openUserSelector(3)"
              @keydown.space.prevent="openUserSelector(3)"
            >
              <SvgIcon icon="material-symbols:add" class="text-24px" />
            </div>
          </div>
        </NFormItem>

        <NGrid :cols="2" :x-gap="24">
          <NGi>
            <NFormItem label="排序" path="sort">
              <NInputNumber v-model:value="formData.sort" :min="0" placeholder="请输入排序号" class="w-full" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="管理权限">
              <NCheckboxGroup v-model:value="formData.managerAuth">
                <NSpace>
                  <NCheckbox value="1" label="加精" />
                  <NCheckbox value="2" label="置顶" />
                  <NCheckbox value="3" label="删除评论" />
                  <NCheckbox value="4" label="置顶评论" />
                </NSpace>
              </NCheckboxGroup>
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>

      <template #footer>
        <div class="modal-footer">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSubmit">确定</NButton>
        </div>
      </template>
    </NModal>

    <!-- 嵌在本弹窗内打开，层级需高于外层 NModal（naive 默认 2000 起） -->
    <UserSelector ref="userSelectorRef" :z-index="3000" @confirm="handleUserConfirm" />
  </div>
</template>

<style scoped>
.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 8px 0;
}

.user-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
}

.user-item span {
  font-size: 12px;
  color: var(--text-2);
}

.add-user-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: 1px dashed var(--line-color);
  border-radius: 4px;
  cursor: pointer;
  color: rgb(var(--primary-color));
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.add-user-btn:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
