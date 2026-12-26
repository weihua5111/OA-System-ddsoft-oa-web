<script setup lang="ts">
/**
 * 业务配置组件
 * 功能对齐j前端 Business.vue
 * - 工资模块（维护人员、监控人员）
 * - 合同模块（维护人员、监控人员）
 * - 人事档案模块（维护人员、监控人员）
 * - 人员选择器权限
 * - 公司权限（用户、角色）
 * - 通讯录权限（查看、编辑）
 * - 信息系统配置（首页专题类型、栏目、类型）
 * - 文章详情配置（专题类型、栏目、类型）
 * - 专题详情配置（专题类型、栏目、类型）
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NRadio,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import { AddCircleOutline, TrashOutline } from '@vicons/ionicons5';
import setSystemApi from '@/service/api/system/setSystem';
import type { DictValueItem } from '@/service/api/application';
import { getSubclassListValue } from '@/service/api/application';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({ name: 'BusinessSetting' });

// 状态定义

const loading = ref(false);
const saving = ref(false);

// 工资模块
const wageMaintainList = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);
const wageMonitorList = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);

// 合同模块
const contractMaintainList = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);
const contractMonitorList = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);

// 人事档案模块
const recordMaintainList = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);
const recordMonitorList = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);

// 人员选择器权限
const userSelectPower = ref('1'); // '0'=仅本公司 '1'=所有公司

// 公司权限-用户
const allCompanyUserList = ref<{
  id?: string | number;
  companyId?: string | number;
  companyMemberList: Array<{ userId: string | number; name: string; photo?: string }>;
  configId?: string | number;
  type?: string;
}>({ companyMemberList: [] });
const assignCompanyUserList = ref<
  Array<{
    id?: string | number;
    companyId: string | number;
    companyName?: string;
    companyMemberList: Array<{ userId: string | number; name: string; photo?: string }>;
  }>
>([]);

// 公司权限-角色
const allCompanyRoleList = ref<{
  id?: string | number;
  companyId?: string | number;
  companyRoleList: Array<string | number>;
  configId?: string | number;
  type?: string;
}>({ companyRoleList: [] });
const assignCompanyRoleList = ref<
  Array<{
    id?: string | number;
    companyId: string | number;
    companyName?: string;
    companyRoleList: Array<string | number>;
    configId?: string | number;
  }>
>([]);

// 通讯录权限
const addressBookLookList = ref<
  Array<{
    id?: string | number;
    range: string | number;
    rangeName?: string;
    memberList: Array<{ userId: string | number; name: string; photo?: string }>;
    type?: string;
  }>
>([]);
const addressBookEditList = ref<
  Array<{
    id?: string | number;
    range: string | number;
    rangeName?: string;
    memberList: Array<{ userId: string | number; name: string; photo?: string }>;
    type?: string;
  }>
>([]);

// 信息系统配置
const indexThematicType = ref<(string | number)[]>([]); // 首页专题类型
const indexColumn = ref<(string | number)[]>([]); // 首页栏目
const indexType = ref<(string | number)[]>([]); // 首页类型
// 文章详情配置
const articleThematicType = ref<(string | number)[]>([]); // 文章专题类型
const articleColumn = ref<(string | number)[]>([]); // 文章栏目
const articleType = ref<(string | number)[]>([]); // 文章类型
// 专题详情配置
const thematicType = ref<(string | number)[]>([]); // 专题专题类型
const thematicColumn = ref<(string | number)[]>([]); // 专题栏目
const thematic = ref<(string | number)[]>([]); // 专题类型

// 选项数据
const companyOptions = ref<Array<{ label: string; value: string | number }>>([]);
const roleUserOptions = ref<Array<{ label: string; value: string | number }>>([]);
const homeSpecialTypeOptions = ref<DictValueItem[]>([]); // 首页专题类型选项
const homeColumnOptions = ref<DictValueItem[]>([]); // 首页栏目选项
const homeTypeOptions = ref<DictValueItem[]>([]); // 首页类型选项
const articleSpecialTypeOptions = ref<DictValueItem[]>([]); // 文章专题类型选项
const articleColumnOptions = ref<DictValueItem[]>([]); // 文章栏目选项
const articleTypeOptions = ref<DictValueItem[]>([]); // 文章类型选项
const specialOptions = ref<DictValueItem[]>([]); // 专题专题类型选项
const specialColumnOptions = ref<DictValueItem[]>([]); // 专题栏目选项
const specialTypeOptions = ref<DictValueItem[]>([]); // 专题类型选项

// 选择器相关
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorData = ref<Array<{ userId: string | number; name: string; photo?: string }>>([]);
const currentSelectType = ref('');
const currentSelectIndex = ref(0);

// 选项加载

async function loadOptions() {
  // 这些字典选项彼此无依赖，并发加载；单项失败不拖垮其它选项。
  // 原先串行 await 11 个接口，首屏要等 11 个 RTT，慢且任一失败会中断后续。
  const [
    treeRes,
    roleRes,
    homeSpecialRes,
    homeColRes,
    homeTypeRes,
    artSpecialRes,
    artColRes,
    artTypeRes,
    specSpecialRes,
    specColRes,
    specTypeRes
  ] = await Promise.all([
    setSystemApi.treeData({ type: '1', isAll: true }).catch(() => null),
    setSystemApi.findList({}).catch(() => null),
    getSubclassListValue({ value: 'commenthtmlProjecttype' }).catch(() => null),
    getSubclassListValue({ value: 'columnshowarticle' }).catch(() => null),
    getSubclassListValue({ value: 'commenthtmlProjectgenre' }).catch(() => null),
    getSubclassListValue({ value: 'detailsofcolumnstype' }).catch(() => null),
    getSubclassListValue({ value: 'detailsofcolumnsticle' }).catch(() => null),
    getSubclassListValue({ value: 'detailsofcolumnsgenre' }).catch(() => null),
    getSubclassListValue({ value: 'Projectdetailstype' }).catch(() => null),
    getSubclassListValue({ value: 'Projectdetailsticle' }).catch(() => null),
    getSubclassListValue({ value: 'Projectdetailsgenre' }).catch(() => null)
  ]);

  if (treeRes?.data) {
    companyOptions.value = treeRes.data.map((item: any) => ({
      label: item.name || item.label,
      value: item.id || item.value
    }));
  }
  if (roleRes?.data) {
    roleUserOptions.value = roleRes.data.map((item: any) => ({
      label: item.name,
      value: item.id
    }));
  }
  if (homeSpecialRes?.data) homeSpecialTypeOptions.value = homeSpecialRes.data;
  if (homeColRes?.data) homeColumnOptions.value = homeColRes.data;
  if (homeTypeRes?.data) homeTypeOptions.value = homeTypeRes.data;
  if (artSpecialRes?.data) articleSpecialTypeOptions.value = artSpecialRes.data;
  if (artColRes?.data) articleColumnOptions.value = artColRes.data;
  if (artTypeRes?.data) articleTypeOptions.value = artTypeRes.data;
  if (specSpecialRes?.data) specialOptions.value = specSpecialRes.data;
  if (specColRes?.data) specialColumnOptions.value = specColRes.data;
  if (specTypeRes?.data) specialTypeOptions.value = specTypeRes.data;
}

// 用户选择器方法

function openUserSelector(type: string, index: number = 0) {
  currentSelectType.value = type;
  currentSelectIndex.value = index;

  switch (type) {
    case 'wageMaintain':
      userSelectorData.value = wageMaintainList.value;
      break;
    case 'wageMonitor':
      userSelectorData.value = wageMonitorList.value;
      break;
    case 'contractMaintain':
      userSelectorData.value = contractMaintainList.value;
      break;
    case 'contractMonitor':
      userSelectorData.value = contractMonitorList.value;
      break;
    case 'recordMaintain':
      userSelectorData.value = recordMaintainList.value;
      break;
    case 'recordMonitor':
      userSelectorData.value = recordMonitorList.value;
      break;
    case 'allCompanyUser':
      userSelectorData.value = allCompanyUserList.value.companyMemberList;
      break;
    case 'assignCompanyUser':
      userSelectorData.value = assignCompanyUserList.value[index]?.companyMemberList || [];
      break;
    case 'addressBookLook':
      userSelectorData.value = addressBookLookList.value[index]?.memberList || [];
      break;
    case 'addressBookEdit':
      userSelectorData.value = addressBookEditList.value[index]?.memberList || [];
      break;
  }
  userSelectorRef.value?.show(
    userSelectorData.value.map(u => ({ id: u.userId, name: u.name, photo: u.photo }))
  );
}

function handleUserSelected(
  selectedUsers: Array<{ id?: string | number; userId?: string | number; name?: string; photo?: string }>
) {
  // UserSelector 回传 {id,name}，归一化为页面各列表使用的 {userId,name,photo}
  const users: Array<{ userId: string | number; name: string; photo?: string }> = selectedUsers.map(u => ({
    userId: u.userId ?? u.id ?? '',
    name: u.name ?? '',
    photo: u.photo
  }));
  switch (currentSelectType.value) {
    case 'wageMaintain':
      wageMaintainList.value = users;
      break;
    case 'wageMonitor':
      wageMonitorList.value = users;
      break;
    case 'contractMaintain':
      contractMaintainList.value = users;
      break;
    case 'contractMonitor':
      contractMonitorList.value = users;
      break;
    case 'recordMaintain':
      recordMaintainList.value = users;
      break;
    case 'recordMonitor':
      recordMonitorList.value = users;
      break;
    case 'allCompanyUser':
      allCompanyUserList.value.companyMemberList = users;
      break;
    case 'assignCompanyUser':
      if (assignCompanyUserList.value[currentSelectIndex.value]) {
        assignCompanyUserList.value[currentSelectIndex.value].companyMemberList = users;
      }
      break;
    case 'addressBookLook':
      if (addressBookLookList.value[currentSelectIndex.value]) {
        addressBookLookList.value[currentSelectIndex.value].memberList = users;
      }
      break;
    case 'addressBookEdit':
      if (addressBookEditList.value[currentSelectIndex.value]) {
        addressBookEditList.value[currentSelectIndex.value].memberList = users;
      }
      break;
  }
}

function removeUser(type: string, index: number, userIndex: number) {
  switch (type) {
    case 'wageMaintain':
      wageMaintainList.value.splice(userIndex, 1);
      break;
    case 'wageMonitor':
      wageMonitorList.value.splice(userIndex, 1);
      break;
    case 'contractMaintain':
      contractMaintainList.value.splice(userIndex, 1);
      break;
    case 'contractMonitor':
      contractMonitorList.value.splice(userIndex, 1);
      break;
    case 'recordMaintain':
      recordMaintainList.value.splice(userIndex, 1);
      break;
    case 'recordMonitor':
      recordMonitorList.value.splice(userIndex, 1);
      break;
    case 'allCompanyUser':
      allCompanyUserList.value.companyMemberList.splice(userIndex, 1);
      break;
    case 'assignCompanyUser':
      if (assignCompanyUserList.value[index]) {
        assignCompanyUserList.value[index].companyMemberList.splice(userIndex, 1);
      }
      break;
    case 'addressBookLook':
      if (addressBookLookList.value[index]) {
        addressBookLookList.value[index].memberList.splice(userIndex, 1);
      }
      break;
    case 'addressBookEdit':
      if (addressBookEditList.value[index]) {
        addressBookEditList.value[index].memberList.splice(userIndex, 1);
      }
      break;
  }
}

// 公司权限用户相关

function addCompanyUserRow() {
  assignCompanyUserList.value.push({
    companyId: '',
    companyMemberList: []
  });
}

function deleteCompanyUserRow(index: number) {
  assignCompanyUserList.value.splice(index, 1);
}

// 公司权限角色相关

function addCompanyRoleRow() {
  assignCompanyRoleList.value.push({
    companyId: '',
    companyRoleList: []
  });
}

function deleteCompanyRoleRow(index: number) {
  assignCompanyRoleList.value.splice(index, 1);
}

// 通讯录权限相关

function addAddressBookRow(type: 'look' | 'edit') {
  if (type === 'look') {
    addressBookLookList.value.push({
      range: '',
      memberList: [],
      type: '1'
    });
  } else {
    addressBookEditList.value.push({
      range: '',
      memberList: [],
      type: '2'
    });
  }
}

function deleteAddressBookRow(type: 'look' | 'edit', index: number) {
  if (type === 'look') {
    addressBookLookList.value.splice(index, 1);
  } else {
    addressBookEditList.value.splice(index, 1);
  }
}

// 保存方法

async function onSaveWage() {
  saving.value = true;
  try {
    const wagaMaintainArr = wageMaintainList.value.map(user => ({
      parentId: '1',
      userName: user.name,
      userId: user.userId,
      photo: user.photo
    }));
    const wagaMonitorArr = wageMonitorList.value.map(user => ({
      parentId: '1',
      userName: user.name,
      userId: user.userId,
      photo: user.photo
    }));
    await setSystemApi.saveWaga({
      wagaMaintainList: wagaMaintainArr,
      wagaMonitorList: wagaMonitorArr
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveContract() {
  saving.value = true;
  try {
    const maintainArr = contractMaintainList.value.map(user => ({
      parentId: '1',
      userName: user.name,
      userId: user.userId,
      photo: user.photo
    }));
    const monitorArr = contractMonitorList.value.map(user => ({
      parentId: '1',
      userName: user.name,
      userId: user.userId,
      photo: user.photo
    }));
    await setSystemApi.saveContract({
      contractMaintainList: maintainArr,
      contractMonitorList: monitorArr
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveArchives() {
  saving.value = true;
  try {
    const maintainArr = recordMaintainList.value.map(user => ({
      parentId: '1',
      userName: user.name,
      userId: user.userId,
      photo: user.photo
    }));
    const monitorArr = recordMonitorList.value.map(user => ({
      parentId: '1',
      userName: user.name,
      userId: user.userId,
      photo: user.photo
    }));
    await setSystemApi.saveRecord({
      recordMaintainList: maintainArr,
      recordtMonitorList: monitorArr
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveUserSelectPower() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      defaultSelect: userSelectPower.value
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveAllCompanyUser() {
  saving.value = true;
  try {
    const userArr = allCompanyUserList.value.companyMemberList.map(user => ({
      userId: user.userId,
      userName: user.name,
      parentId: allCompanyUserList.value.id
    }));
    await setSystemApi.saveMemberChannl({
      id: allCompanyUserList.value.id,
      configId: '1',
      companyId: '0',
      companyMemberList: userArr,
      type: '3'
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveAssignCompanyUser(item: (typeof assignCompanyUserList.value)[0]) {
  saving.value = true;
  try {
    const userArr = item.companyMemberList.map(user => ({
      userId: user.userId,
      userName: user.name,
      parentId: item.id
    }));
    await setSystemApi.saveMemberChannl({
      id: item.id,
      configId: '1',
      companyId: item.companyId,
      type: '1',
      companyMemberList: userArr
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveAllCompanyRole() {
  saving.value = true;
  try {
    const roleArr = allCompanyRoleList.value.companyRoleList.map(roleId => ({
      roleId
    }));
    await setSystemApi.saveMemberChannl({
      id: allCompanyRoleList.value.id,
      companyId: '0',
      companyRoleList: roleArr,
      configId: '1',
      type: '4'
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveAssignCompanyRole(item: (typeof assignCompanyRoleList.value)[0]) {
  saving.value = true;
  try {
    const roleArr = item.companyRoleList.map(roleId => ({
      roleId
    }));
    await setSystemApi.saveMemberChannl({
      id: item.id,
      companyId: item.companyId,
      configId: '1',
      type: '2',
      companyRoleList: roleArr
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onSaveAddressBook(type: 'look' | 'edit', index: number) {
  saving.value = true;
  try {
    const list = type === 'look' ? addressBookLookList.value : addressBookEditList.value;
    const item = list[index];
    const userList = item.memberList.map(user => ({ userId: user.userId }));
    await setSystemApi.saveAddress({
      id: item.id,
      configId: '1',
      range: item.range,
      type: item.type,
      memberList: userList
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function onDeleteAddressBook(type: 'look' | 'edit', index: number, id?: string | number) {
  if (id) {
    try {
      await setSystemApi.delAddress({ id });
    } catch (error) {
      console.error('删除失败', error);
    }
  }
  if (type === 'look') {
    addressBookLookList.value.splice(index, 1);
  } else {
    addressBookEditList.value.splice(index, 1);
  }
  window.$message?.success('删除成功');
}

async function onSaveConfigure(type: string) {
  saving.value = true;
  try {
    let params: Record<string, unknown> = {};
    switch (type) {
      case 'indexThematicType':
        params = { indexThematicType: indexThematicType.value.join(',') };
        break;
      case 'indexColumn':
        params = { indexColumn: indexColumn.value.join(',') };
        break;
      case 'indexType':
        params = { indexType: indexType.value.join(',') };
        break;
      case 'articleThematicType':
        params = { articleThematicType: articleThematicType.value.join(',') };
        break;
      case 'articleColumn':
        params = { articleColumn: articleColumn.value.join(',') };
        break;
      case 'articleType':
        params = { articleType: articleType.value.join(',') };
        break;
      case 'thematicType':
        params = { thematicType: thematicType.value.join(',') };
        break;
      case 'thematicColumn':
        params = { thematicColumn: thematicColumn.value.join(',') };
        break;
      case 'thematic':
        params = { thematic: thematic.value.join(',') };
        break;
    }
    await setSystemApi.updateInfo(params);
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 数据加载

async function loadAllData() {
  loading.value = true;
  try {
    const res = await setSystemApi.findData();
    if (res?.data) {
      const data = res.data;

      // 工资模块
      if (data.wagaMaintainList) {
        wageMaintainList.value = data.wagaMaintainList.map((item: any) => ({
          userId: item.userId,
          name: item.name,
          photo: item.photo
        }));
      }
      if (data.wagaMonitorList) {
        wageMonitorList.value = data.wagaMonitorList.map((item: any) => ({
          userId: item.userId,
          name: item.name,
          photo: item.photo
        }));
      }

      // 合同模块
      if (data.contractMaintainList) {
        contractMaintainList.value = data.contractMaintainList.map((item: any) => ({
          userId: item.userId,
          name: item.name,
          photo: item.photo
        }));
      }
      if (data.contractMonitorList) {
        contractMonitorList.value = data.contractMonitorList.map((item: any) => ({
          userId: item.userId,
          name: item.name,
          photo: item.photo
        }));
      }

      // 人事档案模块
      if (data.recordMaintainList) {
        recordMaintainList.value = data.recordMaintainList.map((item: any) => ({
          userId: item.userId,
          name: item.name,
          photo: item.photo
        }));
      }
      if (data.recordtMonitorList) {
        recordMonitorList.value = data.recordtMonitorList.map((item: any) => ({
          userId: item.userId,
          name: item.name,
          photo: item.photo
        }));
      }

      // 人员选择器权限
      if (data.defaultSelect) {
        userSelectPower.value = data.defaultSelect;
      }

      // 全部公司权限-用户
      if (data.allCompanyUserList && data.allCompanyUserList.length > 0) {
        allCompanyUserList.value = {
          id: data.allCompanyUserList[0].id,
          companyId: '0',
          companyMemberList: data.allCompanyUserList[0].companyMemberList || [],
          configId: '1',
          type: '3'
        };
      }

      // 指定公司权限-用户
      if (data.assignCompanyUserList && data.assignCompanyUserList.length > 0) {
        assignCompanyUserList.value = data.assignCompanyUserList.map((item: any) => ({
          id: item.id,
          companyId: item.companyId,
          companyMemberList: item.companyMemberList || []
        }));
      }

      // 全部公司权限-角色
      if (data.allCompanyRoleList && data.allCompanyRoleList.length > 0) {
        const roleList = data.allCompanyRoleList[0].companyRoleList || [];
        allCompanyRoleList.value = {
          id: data.allCompanyRoleList[0].id,
          companyId: '0',
          companyRoleList: roleList.map((r: any) => r.roleId),
          configId: '1',
          type: '4'
        };
      }

      // 指定公司权限-角色
      if (data.assignCompanyRoleList && data.assignCompanyRoleList.length > 0) {
        assignCompanyRoleList.value = data.assignCompanyRoleList.map((item: any) => ({
          id: item.id,
          companyId: item.companyId,
          companyRoleList: (item.companyRoleList || []).map((r: any) => r.roleId),
          configId: '1'
        }));
      }

      // 通讯录权限
      if (data.addressBookLookList && data.addressBookLookList.length > 0) {
        addressBookLookList.value = data.addressBookLookList;
      }
      if (data.addressBookEditList && data.addressBookEditList.length > 0) {
        addressBookEditList.value = data.addressBookEditList;
      }

      // 信息系统配置
      if (data.indexThematicType) {
        indexThematicType.value = data.indexThematicType.split(',').filter(Boolean);
      }
      if (data.indexColumn) {
        indexColumn.value = data.indexColumn.split(',').filter(Boolean);
      }
      if (data.indexType) {
        indexType.value = data.indexType.split(',').filter(Boolean);
      }

      // 文章详情配置
      if (data.articleThematicType) {
        articleThematicType.value = data.articleThematicType.split(',').filter(Boolean);
      }
      if (data.articleColumn) {
        articleColumn.value = data.articleColumn.split(',').filter(Boolean);
      }
      if (data.articleType) {
        articleType.value = data.articleType.split(',').filter(Boolean);
      }

      // 专题详情配置
      if (data.thematicType) {
        thematicType.value = data.thematicType.split(',').filter(Boolean);
      }
      if (data.thematicColumn) {
        thematicColumn.value = data.thematicColumn.split(',').filter(Boolean);
      }
      if (data.thematic) {
        thematic.value = data.thematic.split(',').filter(Boolean);
      }
    }
  } catch (error) {
    console.error('加载数据失败', error);
  } finally {
    loading.value = false;
  }
}

// 初始化

onMounted(async () => {
  // 选项与业务数据互不依赖，并行加载（各自内部已做失败隔离）
  await Promise.all([loadOptions(), loadAllData()]);
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.marketConfig.businessConfig')" :bordered="false" class="business-card">
    <NSpin :show="loading">
      <NTabs type="line" animated>
        <!-- 工资模块 -->
        <NTabPane name="wage" :tab="$t('page.personalSetting.business.text1')">
          <NCard size="small" class="config-card">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.business.text2')">
                  <NSpace>
                    <template v-for="(user, idx) in wageMaintainList" :key="user.userId">
                      <NSpace align="center">
                        <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                        <NTag v-else type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('wageMaintain', 0, idx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton type="primary" size="small" @click="openUserSelector('wageMaintain')">添加人员</NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="工资监控人员">
                  <NSpace>
                    <template v-for="(user, idx) in wageMonitorList" :key="user.userId">
                      <NSpace align="center">
                        <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                        <NTag v-else type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('wageMonitor', 0, idx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton type="primary" size="small" @click="openUserSelector('wageMonitor')">添加人员</NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
            <NSpace justify="center" style="margin-top: 16px">
              <NButton type="primary" :loading="saving" @click="onSaveWage">保存工资模块</NButton>
            </NSpace>
          </NCard>
        </NTabPane>

        <!-- 合同模块 -->
        <NTabPane name="contract" tab="合同模块">
          <NCard size="small" class="config-card">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="合同维护人员">
                  <NSpace>
                    <template v-for="(user, idx) in contractMaintainList" :key="user.userId">
                      <NSpace align="center">
                        <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                        <NTag v-else type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('contractMaintain', 0, idx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton type="primary" size="small" @click="openUserSelector('contractMaintain')">
                      添加人员
                    </NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="合同监控人员">
                  <NSpace>
                    <template v-for="(user, idx) in contractMonitorList" :key="user.userId">
                      <NSpace align="center">
                        <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                        <NTag v-else type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('contractMonitor', 0, idx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton type="primary" size="small" @click="openUserSelector('contractMonitor')">添加人员</NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
            <NSpace justify="center" style="margin-top: 16px">
              <NButton type="primary" :loading="saving" @click="onSaveContract">保存合同模块</NButton>
            </NSpace>
          </NCard>
        </NTabPane>

        <!-- 人事档案模块 -->
        <NTabPane name="record" tab="人事档案模块">
          <NCard size="small" class="config-card">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="人事档案维护人员">
                  <NSpace>
                    <template v-for="(user, idx) in recordMaintainList" :key="user.userId">
                      <NSpace align="center">
                        <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                        <NTag v-else type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('recordMaintain', 0, idx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton type="primary" size="small" @click="openUserSelector('recordMaintain')">添加人员</NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="人事档案监控人员">
                  <NSpace>
                    <template v-for="(user, idx) in recordMonitorList" :key="user.userId">
                      <NSpace align="center">
                        <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                        <NTag v-else type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('recordMonitor', 0, idx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton type="primary" size="small" @click="openUserSelector('recordMonitor')">添加人员</NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
            <NSpace justify="center" style="margin-top: 16px">
              <NButton type="primary" :loading="saving" @click="onSaveArchives">保存人事档案模块</NButton>
            </NSpace>
          </NCard>
        </NTabPane>

        <!-- 人员选择器权限 -->
        <NTabPane name="selector" tab="人员选择器权限">
          <NCard size="small" class="config-card">
            <NFormItem label="人员选择器默认权限">
              <NRadioGroup v-model:value="userSelectPower">
                <NRadio value="0">仅本公司权限</NRadio>
                <NRadio value="1">所有公司权限</NRadio>
              </NRadioGroup>
            </NFormItem>
            <NSpace justify="center" style="margin-top: 16px">
              <NButton type="primary" :loading="saving" @click="onSaveUserSelectPower">保存权限设置</NButton>
            </NSpace>
          </NCard>
        </NTabPane>

        <!-- 公司权限-用户 -->
        <NTabPane name="companyUser" tab="公司权限(用户)">
          <NCard size="small" class="config-card">
            <NAlert type="info" title="公司权限配置-用户" style="margin-bottom: 16px">
              <template #header>配置不同公司的人员权限范围</template>
            </NAlert>

            <div class="sub-section">
              <h4>全部公司权限人员</h4>
              <NSpace>
                <template v-for="(user, idx) in allCompanyUserList.companyMemberList" :key="user.userId">
                  <NSpace align="center">
                    <NAvatar v-if="user.photo" :src="user.photo" :size="32" round />
                    <NTag v-else type="info" round>{{ user.name }}</NTag>
                    <NButton text type="error" size="small" @click="removeUser('allCompanyUser', 0, idx)">
                      <template #icon>
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </template>
                    </NButton>
                  </NSpace>
                </template>
                <NButton type="primary" size="small" @click="openUserSelector('allCompanyUser')">添加人员</NButton>
              </NSpace>
              <NSpace justify="center" style="margin-top: 12px">
                <NButton type="primary" :loading="saving" @click="onSaveAllCompanyUser">保存全部公司权限</NButton>
              </NSpace>
            </div>

            <NDivider />

            <div class="sub-section">
              <h4>指定公司权限人员</h4>
              <div v-for="(item, idx) in assignCompanyUserList" :key="idx" class="company-row">
                <NGrid :cols="3" :x-gap="16" align="center">
                  <NGi :span="1">
                    <NSelect
                      v-model:value="item.companyId"
                      :options="companyOptions"
                      placeholder="选择公司"
                      style="width: 150px"
                    />
                  </NGi>
                  <NGi :span="2">
                    <NSpace>
                      <template v-for="(user, userIdx) in item.companyMemberList" :key="user.userId">
                        <NSpace align="center">
                          <NTag type="info" round>{{ user.name }}</NTag>
                          <NButton
                            text
                            type="error"
                            size="small"
                            @click="removeUser('assignCompanyUser', idx, userIdx)"
                          >
                            <template #icon>
                              <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                            </template>
                          </NButton>
                        </NSpace>
                      </template>
                      <NButton size="small" @click="openUserSelector('assignCompanyUser', idx)">添加人员</NButton>
                    </NSpace>
                  </NGi>
                </NGrid>
                <NSpace style="margin-top: 8px">
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveAssignCompanyUser(item)">
                    保存
                  </NButton>
                  <NButton text type="error" size="small" @click="deleteCompanyUserRow(idx)">删除</NButton>
                </NSpace>
              </div>
              <NButton type="default" size="small" style="margin-top: 8px" @click="addCompanyUserRow">
                <template #icon>
                  <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                </template>
                添加公司权限
              </NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 公司权限-角色 -->
        <NTabPane name="companyRole" tab="公司权限(角色)">
          <NCard size="small" class="config-card">
            <NAlert type="info" title="公司权限配置-角色" style="margin-bottom: 16px">
              <template #header>配置不同公司的角色权限范围</template>
            </NAlert>

            <div class="sub-section">
              <h4>全部公司权限角色</h4>
              <NSelect
                v-model:value="allCompanyRoleList.companyRoleList"
                :options="roleUserOptions"
                multiple
                placeholder="请选择角色"
                style="width: 400px"
              />
              <NSpace justify="center" style="margin-top: 12px">
                <NButton type="primary" :loading="saving" @click="onSaveAllCompanyRole">保存全部公司权限</NButton>
              </NSpace>
            </div>

            <NDivider />

            <div class="sub-section">
              <h4>指定公司权限角色</h4>
              <div v-for="(item, idx) in assignCompanyRoleList" :key="idx" class="company-row">
                <NGrid :cols="3" :x-gap="16" align="center">
                  <NGi :span="1">
                    <NSelect
                      v-model:value="item.companyId"
                      :options="companyOptions"
                      placeholder="选择公司"
                      style="width: 150px"
                    />
                  </NGi>
                  <NGi :span="2">
                    <NSelect
                      v-model:value="item.companyRoleList"
                      :options="roleUserOptions"
                      multiple
                      placeholder="请选择角色"
                      style="width: 300px"
                    />
                  </NGi>
                </NGrid>
                <NSpace style="margin-top: 8px">
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveAssignCompanyRole(item)">
                    保存
                  </NButton>
                  <NButton text type="error" size="small" @click="deleteCompanyRoleRow(idx)">删除</NButton>
                </NSpace>
              </div>
              <NButton type="default" size="small" style="margin-top: 8px" @click="addCompanyRoleRow">
                <template #icon>
                  <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                </template>
                添加公司权限
              </NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 通讯录权限 -->
        <NTabPane name="addressBook" tab="通讯录权限">
          <NCard size="small" class="config-card">
            <NGrid :cols="2" :x-gap="24">
              <!-- 查看权限 -->
              <NGi>
                <h4>通讯录查看权限</h4>
                <div v-for="(item, idx) in addressBookLookList" :key="idx" class="address-row">
                  <NSelect
                    v-model:value="item.range"
                    :options="companyOptions"
                    placeholder="选择公司"
                    style="width: 150px; margin-bottom: 8px"
                  />
                  <NSpace>
                    <template v-for="(user, userIdx) in item.memberList" :key="user.userId">
                      <NSpace align="center">
                        <NTag type="info" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('addressBookLook', idx, userIdx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton size="small" @click="openUserSelector('addressBookLook', idx)">添加人员</NButton>
                  </NSpace>
                  <NSpace style="margin-top: 8px">
                    <NButton type="primary" size="small" :loading="saving" @click="onSaveAddressBook('look', idx)">
                      保存
                    </NButton>
                    <NButton text type="error" size="small" @click="onDeleteAddressBook('look', idx, item.id)">
                      删除
                    </NButton>
                  </NSpace>
                </div>
                <NButton type="default" size="small" style="margin-top: 8px" @click="addAddressBookRow('look')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  添加查看权限
                </NButton>
              </NGi>

              <!-- 编辑权限 -->
              <NGi>
                <h4>通讯录编辑权限</h4>
                <div v-for="(item, idx) in addressBookEditList" :key="idx" class="address-row">
                  <NSelect
                    v-model:value="item.range"
                    :options="companyOptions"
                    placeholder="选择公司"
                    style="width: 150px; margin-bottom: 8px"
                  />
                  <NSpace>
                    <template v-for="(user, userIdx) in item.memberList" :key="user.userId">
                      <NSpace align="center">
                        <NTag type="warning" round>{{ user.name }}</NTag>
                        <NButton text type="error" size="small" @click="removeUser('addressBookEdit', idx, userIdx)">
                          <template #icon>
                            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                          </template>
                        </NButton>
                      </NSpace>
                    </template>
                    <NButton size="small" @click="openUserSelector('addressBookEdit', idx)">添加人员</NButton>
                  </NSpace>
                  <NSpace style="margin-top: 8px">
                    <NButton type="primary" size="small" :loading="saving" @click="onSaveAddressBook('edit', idx)">
                      保存
                    </NButton>
                    <NButton text type="error" size="small" @click="onDeleteAddressBook('edit', idx, item.id)">
                      删除
                    </NButton>
                  </NSpace>
                </div>
                <NButton type="default" size="small" style="margin-top: 8px" @click="addAddressBookRow('edit')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  添加编辑权限
                </NButton>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 信息系统配置 -->
        <NTabPane name="infoSystem" tab="信息系统配置">
          <NCard size="small" class="config-card">
            <NAlert type="info" title="信息系统配置" style="margin-bottom: 16px">
              <template #header>配置信息首页显示的专题类型、栏目、类型</template>
            </NAlert>

            <NGrid :cols="1" :y-gap="16">
              <NGi>
                <NFormItem label="显示在信息首页的专题类型">
                  <NSelect
                    v-model:value="indexThematicType"
                    :options="homeSpecialTypeOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择专题类型"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('indexThematicType')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="文章首页显示的栏目">
                  <NSelect
                    v-model:value="indexColumn"
                    :options="homeColumnOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择栏目"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('indexColumn')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="文章首页显示的类型">
                  <NSelect
                    v-model:value="indexType"
                    :options="homeTypeOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择类型"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('indexType')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 文章详情配置 -->
        <NTabPane name="articleDetail" tab="文章详情配置">
          <NCard size="small" class="config-card">
            <NAlert type="info" title="文章详情配置" style="margin-bottom: 16px">
              <template #header>配置文章详情页面右边显示的专题类型、栏目、类型</template>
            </NAlert>

            <NGrid :cols="1" :y-gap="16">
              <NGi>
                <NFormItem label="文章详情页面显示的专题类型">
                  <NSelect
                    v-model:value="articleThematicType"
                    :options="articleSpecialTypeOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择专题类型"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('articleThematicType')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="文章详情页面显示的栏目">
                  <NSelect
                    v-model:value="articleColumn"
                    :options="articleColumnOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择栏目"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('articleColumn')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="文章详情页面显示的类型">
                  <NSelect
                    v-model:value="articleType"
                    :options="articleTypeOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择类型"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('articleType')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 专题详情配置 -->
        <NTabPane name="thematicDetail" tab="专题详情配置">
          <NCard size="small" class="config-card">
            <NAlert type="info" title="专题详情配置" style="margin-bottom: 16px">
              <template #header>配置专题详情页面右边显示的专题类型、栏目、类型</template>
            </NAlert>

            <NGrid :cols="1" :y-gap="16">
              <NGi>
                <NFormItem label="专题详情页面显示的专题类型">
                  <NSelect
                    v-model:value="thematicType"
                    :options="specialOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择专题类型"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('thematicType')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="专题详情页面显示的栏目">
                  <NSelect
                    v-model:value="thematicColumn"
                    :options="specialColumnOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择栏目"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('thematicColumn')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="专题详情页面显示的类型">
                  <NSelect
                    v-model:value="thematic"
                    :options="specialTypeOptions.map(item => ({ label: item.name, value: item.id }))"
                    multiple
                    placeholder="请选择类型"
                    style="width: 300px"
                  />
                  <NButton
                    type="primary"
                    :loading="saving"
                    style="margin-left: 12px"
                    @click="onSaveConfigure('thematic')"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelected" />
  </NCard>
</template>

<style scoped>
.business-card {
  max-width: 1200px;
}

.config-card {
  background: var(--hover-bg-color);
}

.sub-section {
  margin-bottom: 16px;
}

.sub-section h4 {
  margin-bottom: 12px;
  font-weight: 500;
}

.company-row,
.address-row {
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
  margin-bottom: 8px;
}
</style>
