<template>
  <div>
    <n-form inline :show-feedback="false">
      <div style="margin-left: 28px">
        <n-form-item label="默认权限">
          <n-select
            v-model:value="dataLevel"
            :options="dataLevelOptions"
            style="width: 180px; margin-right: 10px"
          />
          <n-button type="primary" :loading="submitLoading" @click="onSubmit('dataLevel')">保存</n-button>
        </n-form-item>
      </div>

      <div>
        <n-form-item label="仅查看本部门">
          <n-input
            placeholder="选择人员"
            readonly
            :value="deptUserName"
            style="width: 400px; margin-right: 10px"
            @click="setUser('deptUser')"
          />
          <n-button type="primary" :loading="submitLoading" @click="onSubmit('deptUser')">保存</n-button>
        </n-form-item>
      </div>
      <div>
        <n-form-item label="仅查看本公司">
          <n-input
            placeholder="选择人员"
            readonly
            :value="companyUserName"
            style="width: 400px; margin-right: 10px"
            @click="setUser('companyUser')"
          />
          <n-button type="primary" :loading="submitLoading" @click="onSubmit('companyUser')">保存</n-button>
        </n-form-item>
      </div>
      <div>
        <n-form-item label="查看所有组织">
          <n-input
            placeholder="选择人员"
            readonly
            :value="organizationUserName"
            style="width: 400px; margin-right: 10px"
            @click="setUser('organizationUser')"
          />
          <n-button type="primary" :loading="submitLoading" @click="onSubmit('organizationUser')">保存</n-button>
        </n-form-item>
      </div>
    </n-form>
    <user-selector ref="userSelectorRef" :limit="0" @ok="userSelectorFun" />
  </div>
</template>

<script setup lang="ts">
/**
 * 通讯录权限设置
 * 真实调用 /system/addressSetting 接口；删除原 Promise.resolve 占位。
 */
import { ref, onMounted } from 'vue';
import { useMessage } from 'naive-ui';

import {
  fetchGetAddressSetting,
  fetchSaveAddressSetting,
  type AddressSettingItem
} from '@/service/api/system/personal-setting';

defineOptions({ name: 'AddressConfigSetting' });

const message = useMessage();
const userSelectorRef = ref();

const submitLoading = ref(false);
const selectType = ref<'deptUser' | 'companyUser' | 'organizationUser' | ''>('');
const dataLevel = ref(0);
const deptUserName = ref('');
const deptUserId = ref('');
const dept = ref<any[]>([]);
const companyUserName = ref('');
const companyUserId = ref('');
const company = ref<any[]>([]);
const organizationUserName = ref('');
const organizationUserId = ref('');
const organization = ref<any[]>([]);

const dataLevelOptions = [
  { label: '仅二级公司', value: 1 },
  { label: '仅三级公司', value: 2 },
  { label: '全部', value: 3 },
  { label: '仅本部门', value: 4 }
];

// 内存中暂存全部 4 个 key，前端一次性提交
const configMap = ref<Record<string, AddressSettingItem>>({});

/** 加载通讯录全部配置 */
async function getAddressSetting() {
  const res = await fetchGetAddressSetting();
  if (res?.data) {
    const map: Record<string, AddressSettingItem> = {};
    for (const item of res.data) {
      map[item.configKey] = item;
    }
    configMap.value = map;
    dataLevel.value = Number(map.dataLevel?.dataLevel ?? 0);

    applySelection('deptUser', map.deptUser);
    applySelection('companyUser', map.companyUser);
    applySelection('organizationUser', map.organizationUser);
  }
}

/** 把服务端 userIds / userNames 还原到本地三个列表 */
function applySelection(key: 'deptUser' | 'companyUser' | 'organizationUser', item?: AddressSettingItem) {
  if (!item) return;
  const ids = (item.userIds || '').split(',').filter(Boolean);
  const names = (item.userNames || '').split('、').filter(Boolean);
  const list = ids.map((id, idx) => ({ id, name: names[idx] || '', photo: '' }));
  const joined = names.join('、');

  if (key === 'deptUser') {
    dept.value = list;
    deptUserId.value = ids.join(',');
    deptUserName.value = joined;
  } else if (key === 'companyUser') {
    company.value = list;
    companyUserId.value = ids.join(',');
    companyUserName.value = joined;
  } else {
    organization.value = list;
    organizationUserId.value = ids.join(',');
    organizationUserName.value = joined;
  }
}

/** 一次性提交 4 个 key（事务），符合后端 /saveAll 契约 */
async function submitAll(updatedKey: string, payload: Partial<AddressSettingItem>) {
  const next: AddressSettingItem[] = [
    { configKey: 'dataLevel', dataLevel: dataLevel.value },
    { configKey: 'deptUser', userIds: deptUserId.value, userNames: deptUserName.value },
    { configKey: 'companyUser', userIds: companyUserId.value, userNames: companyUserName.value },
    { configKey: 'organizationUser', userIds: organizationUserId.value, userNames: organizationUserName.value }
  ].map(item => ({ ...configMap.value[item.configKey], ...item, ...(item.configKey === updatedKey ? payload : {}) }));
  const res = await fetchSaveAddressSetting(next);
  if (res?.code === 0 || res?.code === 200) {
    message.success('保存成功');
    await getAddressSetting();
  } else {
    message.warning(res?.message || '保存失败');
  }
}

async function onSubmit(type: 'dataLevel' | 'deptUser' | 'companyUser' | 'organizationUser') {
  submitLoading.value = true;
  try {
    if (type === 'dataLevel') {
      await submitAll('dataLevel', { dataLevel: dataLevel.value });
    } else if (type === 'deptUser') {
      await submitAll('deptUser', { userIds: deptUserId.value, userNames: deptUserName.value });
    } else if (type === 'companyUser') {
      await submitAll('companyUser', { userIds: companyUserId.value, userNames: companyUserName.value });
    } else {
      await submitAll('organizationUser', { userIds: organizationUserId.value, userNames: organizationUserName.value });
    }
  } catch (error) {
    console.error('保存通讯录配置失败', error);
    message.error('保存失败');
  } finally {
    submitLoading.value = false;
  }
}

function setUser(type: 'deptUser' | 'companyUser' | 'organizationUser') {
  selectType.value = type;
  if (type === 'deptUser') userSelectorRef.value?.show(dept.value);
  else if (type === 'companyUser') userSelectorRef.value?.show(company.value);
  else userSelectorRef.value?.show(organization.value);
}

function userSelectorFun(data: any[]) {
  const ids: string[] = [];
  let name = '';
  for (const item of data || []) {
    if (name) name += '、';
    name += item.name;
    ids.push(String(item.id));
  }
  if (selectType.value === 'deptUser') {
    deptUserName.value = name;
    deptUserId.value = ids.join(',');
    dept.value = data || [];
  } else if (selectType.value === 'companyUser') {
    companyUserName.value = name;
    companyUserId.value = ids.join(',');
    company.value = data || [];
  } else if (selectType.value === 'organizationUser') {
    organizationUserName.value = name;
    organizationUserId.value = ids.join(',');
    organization.value = data || [];
  }
}

onMounted(getAddressSetting);
</script>

<style lang="scss" scoped>
.mgr10 {
  margin-right: 10px;
}
</style>