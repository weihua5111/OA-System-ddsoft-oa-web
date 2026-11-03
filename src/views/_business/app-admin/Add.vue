<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import {
  NButton,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormRules, UploadFileInfo } from 'naive-ui';
import { fetchGetClassList, fetchGetColumnList } from '@/service/api/module';
import { fetchSaveAppSystem, fetchUpdateAppSystem } from '@/service/api/app-admin';
import { fetchGetMenuTypeList } from '@/service/api/menu';
import { uploadFile } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

// 20260816-陈伟华-统一附件上传：应用图标/Logo/图片改用统一上传接口（见 docs/20260812-统一附件上传使用指南.md）

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  rowData: null
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'AppSystemModal'
});

interface Props {
  visible: boolean;
  rowData?: AppSystem | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

interface AppSystem {
  id?: string;
  systemName: string;
  column: string;
  type: string;
  menu: string;
  layout: number;
  css: string;
  tag: string[];
  desp: string;
  image: string;
  icon: string;
  logo: string;
  identification: string;
  isCharge: string;
  chargeMoney: string;
  systemType: string;
  systemUrl: string;
  userList: UserItem[];
  deptList: DeptItem[];
  roleList: RoleItem[];
}

/** 用户项 */
interface UserItem {
  userId?: number;
  userName?: string;
  nickName?: string;
}

/** 部门项 */
interface DeptItem {
  deptId?: number;
  deptName?: string;
}

/** 角色项 */
interface RoleItem {
  roleId?: number;
  roleName?: string;
}

const message = useMessage();

const formRef = ref();
const confirmLoading = ref(false);

const formData = reactive<AppSystem>({
  systemName: '',
  column: '',
  type: '',
  menu: '',
  layout: 1,
  css: '1',
  tag: [],
  desp: '',
  image: '',
  icon: '',
  logo: '',
  identification: '',
  isCharge: '0',
  chargeMoney: '',
  systemType: '1',
  systemUrl: '',
  userList: [],
  deptList: [],
  roleList: []
});

const columnList = ref<{ id: string; name: string }[]>([]);
const classifyList = ref<{ id: string; name: string }[]>([]);
const menuList = ref<{ id: string; name: string }[]>([]);

const cssOptions = [
  { label: $t('page.appAdmin.css1'), value: '1' },
  { label: $t('page.appAdmin.css2'), value: '2' },
  { label: $t('page.appAdmin.css3'), value: '3' }
];

const systemTypeOptions = [
  { label: $t('page.appAdmin.menuType'), value: '1' },
  { label: $t('page.appAdmin.urlType'), value: '2' }
];

const chargeOptions = [
  { label: $t('page.appAdmin.free'), value: '0' },
  { label: $t('page.appAdmin.paid'), value: '1' }
];

const rules: FormRules = {
  systemName: [{ required: true, message: $t('page.appAdmin.systemNameRequired'), trigger: 'blur' }]
};

const layoutOptions = [
  { label: $t('page.appAdmin.layout1'), value: 1 },
  { label: $t('page.appAdmin.layout2'), value: 2 },
  { label: $t('page.appAdmin.layout3'), value: 3 },
  { label: $t('page.appAdmin.layout4'), value: 4 },
  { label: $t('page.appAdmin.layout5'), value: 5 }
];

function initForm() {
  if (props.rowData) {
    Object.assign(formData, props.rowData);
  } else {
    Object.assign(formData, {
      systemName: '',
      column: '',
      type: '',
      menu: '',
      layout: 1,
      css: '1',
      tag: [],
      desp: '',
      image: '',
      icon: '',
      logo: '',
      identification: '',
      isCharge: '0',
      chargeMoney: '',
      systemType: '1',
      systemUrl: '',
      userList: [],
      deptList: [],
      roleList: []
    });
  }
}

async function loadOptions() {
  try {
    const columnRes = await fetchGetColumnList({ moduleId: 14 });
    if (columnRes.data) {
      columnList.value = columnRes.data;
    }

    const menuRes = await fetchGetMenuTypeList({});
    if (menuRes.data) {
      menuList.value = menuRes.data;
    }
  } catch (error) {
    message.error($t('common.getDataError'));
  }
}

async function handleColumnChange(columnId: string) {
  if (columnId) {
    try {
      const res = await fetchGetClassList({ columnId });
      if (res.data) {
        classifyList.value = res.data;
      }
    } catch {
      message.error($t('common.getDataError'));
    }
  } else {
    classifyList.value = [];
  }
  formData.type = '';
}

/** 统一上传基础逻辑：调用统一 uploadFile，返回相对路径 fileHref */
async function uploadWithModule(file: File, module: string): Promise<string> {
  const uploaded = await uploadFile(file, module);
  const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
  return fileInfo?.fileHref || '';
}

/** 应用图片上传（统一附件上传 custom-request）：多图，逗号分隔保存到 image */
async function handleImageChange({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const url = await uploadWithModule(rawFile, 'filemanager');
    if (url) {
      formData.image = formData.image ? `${formData.image},${url}` : url;
    }
    message.success($t('common.addSuccess'));
  } catch {
    message.error($t('common.getDataError'));
  }
}

/** 应用图标上传（统一附件上传 custom-request）：单图，保存到 icon */
async function handleIconChange({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const url = await uploadWithModule(rawFile, 'filemanager');
    if (url) {
      formData.icon = url;
    }
    message.success($t('common.addSuccess'));
  } catch {
    message.error($t('common.getDataError'));
  }
}

/** 应用Logo上传（统一附件上传 custom-request）：单图，保存到 logo */
async function handleLogoChange({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const url = await uploadWithModule(rawFile, 'filemanager');
    if (url) {
      formData.logo = url;
    }
    message.success($t('common.addSuccess'));
  } catch {
    message.error($t('common.getDataError'));
  }
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();

    confirmLoading.value = true;

    const submitData = {
      ...formData,
      tag: JSON.stringify(formData.tag)
    };

    if (props.rowData?.id) {
      await fetchUpdateAppSystem({ ...submitData, id: props.rowData.id });
    } else {
      await fetchSaveAppSystem(submitData);
    }

    message.success(props.rowData?.id ? $t('common.editSuccess') : $t('common.addSuccess'));
    emit('update:visible', false);
    emit('submitted');
  } catch (error) {
    console.error(error);
  } finally {
    confirmLoading.value = false;
  }
}

function handleCancel() {
  emit('update:visible', false);
}

watch(
  () => props.visible,
  visible => {
    if (visible) {
      initForm();
      loadOptions();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    preset="card"
    :show="visible"
    :mask-closable="false"
    :closable="true"
    :title="rowData?.id ? $t('page.appAdmin.editSystem') : $t('page.appAdmin.addSystem')"
    :style="{ width: '900px' }"
    :trap-focus="true"
    @update:show="val => emit('update:visible', val)"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="120" class="pt-16px">
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.appAdmin.systemName')" path="systemName">
            <NInput v-model:value="formData.systemName" :placeholder="$t('page.appAdmin.systemNamePlaceholder')" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.appAdmin.column')">
            <NSelect
              v-model:value="formData.column"
              :options="columnList.map(c => ({ label: c.name, value: c.id }))"
              :placeholder="$t('page.appAdmin.columnPlaceholder')"
              @update:value="handleColumnChange"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.appAdmin.type')">
            <NSelect
              v-model:value="formData.type"
              :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
              :placeholder="$t('page.appAdmin.typePlaceholder')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.appAdmin.systemType')">
            <NRadioGroup v-model:value="formData.systemType">
              <NRadio v-for="opt in systemTypeOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </NRadio>
            </NRadioGroup>
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi v-if="formData.systemType === '2'">
          <NFormItem :label="$t('page.appAdmin.url')">
            <NInput v-model:value="formData.systemUrl" :placeholder="$t('page.appAdmin.urlPlaceholder')" />
          </NFormItem>
        </NGi>
        <NGi v-else>
          <NFormItem :label="$t('page.appAdmin.menuSelect')">
            <NSelect
              v-model:value="formData.menu"
              :options="menuList.map(m => ({ label: m.name, value: m.id }))"
              :placeholder="$t('page.appAdmin.menuPlaceholder')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.appAdmin.cssStyle')">
            <NSelect v-model:value="formData.css" :options="cssOptions" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.appAdmin.isCharge')">
            <NSelect v-model:value="formData.isCharge" :options="chargeOptions" />
          </NFormItem>
        </NGi>
        <NGi v-if="formData.isCharge === '1'">
          <NFormItem :label="$t('page.appAdmin.chargeMoney')">
            <NInputNumber v-model:value="formData.chargeMoney" :min="0" :precision="2" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem :label="$t('page.appAdmin.intro')">
        <NInput
          v-model:value="formData.desp"
          type="textarea"
          :rows="3"
          :placeholder="$t('page.appAdmin.introPlaceholder')"
        />
      </NFormItem>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.appAdmin.icon')">
            <NUpload
              :custom-request="handleIconChange"
              :file-list="formData.icon ? [{ id: '1', name: 'icon', url: formData.icon, status: 'done' }] : []"
              :max="1"
              accept=".jpg,.png,.ico"
            >
              <NButton>{{ $t('page.appAdmin.selectIcon') }}</NButton>
            </NUpload>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.appAdmin.logo')">
            <NUpload
              :custom-request="handleLogoChange"
              :file-list="formData.logo ? [{ id: '1', name: 'logo', url: formData.logo, status: 'done' }] : []"
              :max="1"
              accept=".jpg,.png"
              list-type="picture-card"
            >
              <icon-material-symbols:add-photo-alternate-outline />
            </NUpload>
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem :label="$t('page.appAdmin.images')">
        <NUpload
          :custom-request="handleImageChange"
          :file-list="
            formData.image
              ? formData.image.split(',').map((url, i) => ({ id: String(i), name: `img-${i}`, url, status: 'done' }))
              : []
          "
          :max="5"
          accept=".jpg,.png"
          multiple
        >
          <NButton>{{ $t('page.appAdmin.selectImages') }}</NButton>
        </NUpload>
      </NFormItem>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.appAdmin.identification')">
            <NInput
              v-model:value="formData.identification"
              :placeholder="$t('page.appAdmin.identificationPlaceholder')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.appAdmin.layout')">
            <NRadioGroup v-model:value="formData.layout">
              <NRadio v-for="opt in layoutOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </NRadio>
            </NRadioGroup>
          </NFormItem>
        </NGi>
      </NGrid>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">
          {{ $t('common.submit') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
