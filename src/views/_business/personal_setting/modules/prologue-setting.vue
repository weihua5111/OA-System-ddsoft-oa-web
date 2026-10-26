<script setup lang="ts">
/**
 * 开场白/聊天回复设置组件
 * 功能对照j前端 prologue.vue + resContentModal.vue 实现
 *
 * 功能清单：
 * 1. 开场白列表管理（动态增删）
 * 2. 判断类型选择（所有人/用户角色部门/职位）
 * 3. 生效小助手多选
 * 4. 权限设置弹窗（人员/部门/角色）
 * 5. 职位选择
 * 6. 其他条件（新建账号不超过N天/第N次对话/每次）
 * 7. 响应次数设置
 * 8. 响应内容设置（应用/文章/菜单/文件/相关数据/流程/富文本）
 * 9. 保存/删除功能
 *
 * 对齐说明：
 * - 判断类型: 0-所有人 1-用户/角色/部门 2-职位
 * - 其他条件: 0-新建账号不超过N天 1-第N次对话 2-每次
 * - 生效小助手使用label-in-value模式，selectedId为{key, label}数组
 *
 * 2026-05-27 对齐j前端修改：
 * 1. getTableData: 调用settingApi.getWelcomeList()，解析selectedId JSON
 * 2. getHelperList: 调用userApi.getImSettingAll({})获取小助手列表
 * 3. getPositionList: 调用formDesignApi.getFormTypeList获取职位列表
 * 4. onSaveData: 判断res.code==0显示成功，否则显示res.msg
 * 5. deletePrologue: 使用$dialog.confirm确认框，确认后调用settingApi.delWelcome
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  useDialog,
  useMessage
} from 'naive-ui';
// 引入j前端相同的API接口
// 开场白相关API: getWelcomeList, setWelcome, delWelcome
import { delWelcome, getWelcomeList, setWelcome } from '@/service/api/system/personal-setting';
// 小助手列表API: /imAssistantSetting/getSettingAll
import { getImSettingAll } from '@/service/api/system/user';
// 职位列表API: 对齐j前端 formDesignApi.getFormTypeList
// 对齐j前端实际调用 formDesignApi.getFormTypeList，实际接口 /system/dict/data
import { fetchGetSubclassListValue } from '@/service/api/formDesign';
import { $t } from '@/locales';
import AuthorityModal from '@/components/AuthorityModal.vue';
import ResContentModal from './res-content-modal.vue';

defineOptions({ name: 'PrologueSetting' });

const message = useMessage();
const dialog = useDialog();

// ========== 类型定义 ==========

/** 开场白/回复配置项 */
interface PrologueItem {
  id?: string | number;
  sendMax: string; // 响应次数
  conditionType: string | number; // 条件类型[0:新建账号不超过n天 1:第n次对话 2:每次]
  conditionDayMax: string; // 条件时间阈值
  conditionTalkMax: string; // 条件谈话阈值
  judgeType: string | number; // 判断类型[0:所有人 1:用户角色部门 2:职位]
  userPositions: string | number; // 职位
  roleList: string; // 角色
  deptList: string; // 部门
  userList: string; // 用户
  wordContent: string; // 富文本
  menus: string; // 菜单
  datas: string; // 相关数据
  applactions: string; // 应用
  flows: string; // 流程
  articles: string; // 文章
  files: string; // 文件
  meeting: string; // 会议
  functions: string; // 函数
  selectedId: Array<{ key: string | number; label: string }>; // 生效小助手ID列表
  selectedName?: string; // 生效小助手名称
}

/** 权限配置对象 */
interface AuthorityObj {
  userList: Array<{ id: string | number; name: string }>;
  deptList: Array<{ id: string | number; name: string }>;
  roleList: Array<{ id: string | number; name: string }>;
}

// ========== 常量定义 ==========

/** 判断类型选项 */
const judgeTypeOptions = [
  { label: $t('page.personalSetting.prologue.text6'), value: 0 },
  { label: $t('page.personalSetting.prologue.text7'), value: 1 },
  { label: $t('page.personalSetting.prologue.text8'), value: 2 }
];

/** 其他条件选项 */
const conditionTypeOptions = [
  { label: $t('page.personalSetting.prologue.text9'), value: 0 },
  { label: $t('page.personalSetting.prologue.text10'), value: 1 },
  { label: $t('page.personalSetting.prologue.text11'), value: 2 }
];

// ========== 状态定义 ==========

/** 加载状态 */
const loading = ref(false);

/** 开场白列表 */
const prologueList = ref<PrologueItem[]>([
  {
    sendMax: '',
    conditionType: '',
    conditionDayMax: '',
    conditionTalkMax: '',
    judgeType: '',
    userPositions: '',
    roleList: '',
    deptList: '',
    userList: '',
    wordContent: '',
    menus: '',
    datas: '',
    applactions: '',
    flows: '',
    articles: '',
    files: '',
    meeting: '',
    functions: '',
    selectedId: []
  }
]);

/** 小助手列表 */
const helperList = ref<Array<{ imAssistantSettingId: string | number; name: string }>>([]);

/** 职位列表 */
const positionList = ref<Array<{ key: string | number; label: string; name: string }>>([]);

/** 当前编辑索引 */
const currentEditIndex = ref(-1);

/** 权限弹窗显示状态 */
const authorityShowFlag = ref(false);

/** 当前权限配置 */
const authorityObj = ref<AuthorityObj>({
  userList: [],
  deptList: [],
  roleList: []
});

/** 响应内容弹窗显示状态 */
const showResContentModal = ref(false);

// ========== 方法定义 ==========

/**
 * 创建空开场白配置项
 */
function createEmptyPrologueItem(): PrologueItem {
  return {
    sendMax: '',
    conditionType: '',
    conditionDayMax: '',
    conditionTalkMax: '',
    judgeType: '',
    userPositions: '',
    roleList: '',
    deptList: '',
    userList: '',
    wordContent: '',
    menus: '',
    datas: '',
    applactions: '',
    flows: '',
    articles: '',
    files: '',
    meeting: '',
    functions: '',
    selectedId: []
  };
}

/**
 * 新增开场白配置
 * 对齐j前端 add() 方法
 * 添加一个空的开场白配置项到列表
 */
function addPrologue() {
  const obj = {
    sendMax: '',
    conditionType: '',
    conditionDayMax: '',
    conditionTalkMax: '',
    judgeType: '',
    userPositions: '',
    roleList: '',
    deptList: '',
    userList: '',
    wordContent: '',
    menus: '',
    datas: '',
    applactions: '',
    flows: '',
    articles: '',
    files: '',
    meeting: '',
    functions: '',
    selectedId: []
  };
  prologueList.value.push(JSON.parse(JSON.stringify(obj)));
}

/**
 * 小助手选择变化处理
 * 对齐j前端 changeHelper(e, index) 方法
 * @param e 选中值
 * @param index 当前索引
 */
function changeHelper(e: any, index: number) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

/**
 * 获取开场白列表
 * 对齐j前端 getTableData() 方法
 * 调用 settingApi.getWelcomeList() 获取列表
 * 解析 selectedId 字段的 JSON 字符串为数组
 */
async function getTableData() {
  try {
    // 调用后端：/system/im/helper/welcome/list（R 包装已被请求层解包，res 即为列表数组）
    const res: any = await getWelcomeList({});
    // 后端成功时 res 为数组；兜底至少保留一行空配置
    prologueList.value = res && Array.isArray(res) && res.length > 0 ? res : [createEmptyPrologueItem()];
    // 遍历列表解析 selectedId JSON 为数组，供多选框使用
    for (const i in prologueList.value) {
      if (prologueList.value[i].selectedId && typeof prologueList.value[i].selectedId === 'string') {
        try {
          prologueList.value[i].selectedId = JSON.parse(prologueList.value[i].selectedId);
        } catch {
          prologueList.value[i].selectedId = [];
        }
      }
    }
  } catch (error) {
    console.error('获取开场白列表失败:', error);
    prologueList.value = [createEmptyPrologueItem()];
  }
}

/**
 * 获取小助手列表
 * 对齐j前端 mounted 中的 userApi.getImSettingAll({}) 调用
 * 调用 /imAssistantSetting/getSettingAll 接口获取所有小助手
 */
async function getHelperList() {
  try {
    // 调用j前端相同的API: /imAssistantSetting/getSettingAll
    const res = await getImSettingAll({});
    // 响应拦截器已解包 R.data，res 即为小助手数组
    if (Array.isArray(res)) {
      helperList.value = res || [];
    } else {
      console.error('获取小助手列表失败:', res?.msg);
    }
  } catch (error) {
    console.error('获取小助手列表失败:', error);
  }
}

/**
 * 获取职位列表
 * 对齐j前端 getPositionList() 方法
 * 调用 formDesignApi.fetchGetSubclassListValue({ value: 'sys_user_position' }) 获取职位列表
 * 仅在列表为空时请求，避免重复请求
 */
async function getPositionList() {
  try {
    // 对齐j前端: if (this.positionList.length == 0) { this.positionList = []; ... }
    if (positionList.value.length == 0) {
      positionList.value = [];
      // 对齐j前端: formDesignApi.getFormTypeList({ value: 'sys_user_position' })
      const res = await fetchGetSubclassListValue({ value: 'sys_user_position' });
      // 响应拦截器已解包 R.data，res 即为职位数组
      const data = res && Array.isArray(res) ? res : [];
      // 对齐j前端: for (let i in data) { let obj = { key: data[i].value, label: data[i].name, name: data[i].name }; this.positionList.push(obj); }
      for (const i in data) {
        const obj = { key: data[i].value, label: data[i].name, name: data[i].name };
        positionList.value.push(obj);
      }
    }
  } catch (error) {
    console.error('获取职位列表失败:', error);
  }
}

/**
 * 删除开场白配置
 * 对齐j前端 del(index, id) 方法
 * 使用 $dialog.confirm 确认框，确认后调用 settingApi.delWelcome
 * 对齐j前端顺序：先从列表移除，API调用后刷新列表
 */
function deletePrologue(index: number, id?: string | number) {
  // 对齐j前端: del 方法使用 $confirm 确认框
  // 使用 naive-ui 的 dialog.confirm 对齐 tr 前端的 $confirm
  dialog.confirm({
    title: $t('page.personalSetting.im.prompt'),
    content: $t('page.personalSetting.prologue.text12'),
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 【对齐j前端顺序】先从列表移除
      prologueList.value.splice(index, 1);
      // 【对齐j前端】确保至少保留一行
      if (prologueList.value.length === 0) {
        prologueList.value.push(createEmptyPrologueItem());
      }

      // 对齐j前端: 然后调用API删除
      if (id) {
        try {
          // 调用j前端相同的API: settingApi.delWelcome(id)
          const res = await delWelcome(id);
          // 响应拦截器：R<Void> 原样返回 {code, msg}，兼容 0/200 成功码
          if (res && (res.code == 0 || res.code == 200)) {
            message.success($t('page.personalSetting.prologue.text1'));
          } else {
            // 对齐j前端: else { this.$message.error(res.message); this.getTableData(); }
            message.error(res.message || '删除失败');
          }
          // 【对齐j前端】最后刷新列表
          getTableData();
        } catch (error) {
          console.error('删除开场白配置失败:', error);
          message.error($t('page.personalSetting.prologue.text2'));
          getTableData();
        }
      } else {
        // 没有id时直接显示成功（对齐j前端新增项删除逻辑）
        message.success($t('page.personalSetting.prologue.text3'));
      }
    },
    onNegativeClick: () => {
      // 对齐j前端: .catch(() => {}) 空操作
    }
  });
}

/**
 * 职位选择变化回调
 * 对齐j前端 handleRole 方法
 */
function handleRole() {
  // 职位选择后触发，用于表单验证或后续处理
}

/**
 * 职位列表过滤方法
 * 对齐j前端 filterOption 方法
 * 用于下拉框搜索过滤
 * @param input 用户输入的搜索文本
 * @param option 下拉选项
 */
function filterOption(input: string, option: any) {
  // 【对齐j前端】使用 option.label 获取标签文本进行匹配
  return option.label?.toLowerCase().indexOf(input.toLowerCase()) >= 0;
}

/**
 * 显示权限设置弹窗
 * 对齐j前端 showPermissions(item, index) 方法
  currentEditIndex.value = index;
  // 对齐j前端: 直接解析JSON，不进行try-catch处理
  // if (item.userList) { obj.userList = JSON.parse(item.userList); } else { obj.userList = []; }
  if (item.userList) {
    authorityObj.value.userList = JSON.parse(item.userList);
  } else {
    authorityObj.value.userList = [];
  }
  if (item.deptList) {
    authorityObj.value.deptList = JSON.parse(item.deptList);
  } else {
    authorityObj.value.deptList = [];
  }
  if (item.roleList) {
    authorityObj.value.roleList = JSON.parse(item.roleList);
  } else {
    authorityObj.value.roleList = [];
  }
  authorityShowFlag.value = true;
}

/**
 * 权限设置确认回调
 * 对齐j前端 close(data) 方法中使用 arguments 接收参数的逻辑
 * j前端: this.$emit('close', this.userList, this.deptList, this.roleList)
 * 父组件接收: close(data) { let userList = data[0]; ... }
 */
function handleAuthorityConfirm(data: { userList: any[]; deptList: any[]; roleList: any[] }) {
  if (currentEditIndex.value >= 0) {
    const item = prologueList.value[currentEditIndex.value];
    // 对齐j前端: JSON.stringify 序列化后赋值给对应的字段
    item.userList = JSON.stringify(data.userList);
    item.deptList = JSON.stringify(data.deptList);
    item.roleList = JSON.stringify(data.roleList);
  }
  authorityShowFlag.value = false;
}

/**
 * 显示响应内容设置弹窗
 * 对齐j前端 showContent(data, index) 方法
 * 直接调用 showModal 方法，不需要额外设置 showResContentModal
 */
const resContentModalRef = ref();
function showContent(item: PrologueItem, index: number) {
  currentEditIndex.value = index;
  // 对齐j前端: 直接调用 showModal 方法
  if (resContentModalRef.value) {
    resContentModalRef.value.showModal(item);
  }
}

/**
 * 选择响应内容回调
 * 对齐j前端 selectContent(data) 方法中的参数赋值逻辑
 * j前端接收参数: let appList = data[0]; let relevantDataList = data[1]; ...
 * 新前端使用 $emit('ok', ...) 传递参数，这里使用 arguments 对象接收
 */
function selectContent(...args: any[]) {
  if (currentEditIndex.value >= 0) {
    const item = prologueList.value[currentEditIndex.value];
    // 对齐j前端参数顺序: appList, relevantDataList, flowList, fileList, menuList, articleList, wordContent
    const appList = args[0];
    const relevantDataList = args[1];
    const flowList = args[2];
    const fileList = args[3];
    const menuList = args[4];
    const articleList = args[5];
    const wordContent = args[6];

    // 对齐j前端赋值逻辑:
    // this.prologueList[this.selectIndex].applactions = JSON.stringify(appList);
    // this.prologueList[this.selectIndex].datas = JSON.stringify(relevantDataList);
    // ...
    item.applactions = JSON.stringify(appList);
    item.datas = JSON.stringify(relevantDataList);
    item.flows = JSON.stringify(flowList);
    item.files = JSON.stringify(fileList);
    item.menus = JSON.stringify(menuList);
    item.articles = JSON.stringify(articleList);
    item.wordContent = wordContent;
  }
  // 对齐j前端: 没有关闭弹窗操作，由父组件控制
}

/**
 * 保存开场白配置
 * 对齐j前端 onSaveData(data) 方法
 * 调用 settingApi.setWelcome(params) 保存配置
 */
async function onSaveData(item: PrologueItem) {
  // 对齐j前端: 没有校验判断，直接调用API
  loading.value = true;
  try {
    // 对齐j前端: 构建params对象
    const params = {
      id: item.id,
      sendMax: item.sendMax, // 响应次数
      conditionType: item.conditionType, // 条件类型[0:新建账号不超过n天 1:第n次对话 ]
      conditionDayMax: item.conditionDayMax, // 条件时间阈值
      conditionTalkMax: item.conditionTalkMax, // 条件谈话阈值
      judgeType: item.judgeType, // 判断类型[0:所有人 1:用户角色部门 2:职位]
      userPositions: item.userPositions, // 职位
      roleList: item.roleList, // 角色
      deptList: item.deptList, // 部门
      userList: item.userList, // 用户
      wordContent: item.wordContent, // 富文本
      menus: item.menus, // 菜单
      datas: item.datas, // 相关数据
      applactions: item.applactions, // 应用
      flows: item.flows, // 流程
      articles: item.articles, // 文章
      files: item.files, // 文件
      meeting: item.meeting, // 会议
      functions: item.functions, // 函数
      selectedId: JSON.stringify(item.selectedId), // 小助手ID列表序列化为JSON
      selectedName: item.selectedName // 小助手名称
    };

    // 调用后端：/system/im/helper/welcome（保存类接口返回 R.code=200/0 视为成功）
    const res: any = await setWelcome(params);

    // 保存成功则刷新列表；否则提示后端返回的错误信息
    if (res && (res.code == 0 || res.code == 200)) {
      message.success($t('page.personalSetting.prologue.text4'));
      getTableData();
    } else {
      message.success(res?.msg || '保存失败');
    }
  } catch (error) {
    console.error('保存开场白配置失败:', error);
    message.error($t('page.personalSetting.prologue.text5'));
  } finally {
    loading.value = false;
  }
}

/**
 * 获取当前编辑项
 */
function getCurrentItem(): PrologueItem | null {
  if (currentEditIndex.value >= 0 && currentEditIndex.value < prologueList.value.length) {
    return prologueList.value[currentEditIndex.value];
  }
  return null;
}

/**
 * 获取小助手名称显示
 */
function getHelperDisplay(item: PrologueItem): string {
  if (item.selectedId?.length > 0) {
    return item.selectedId.map(s => s.label).join(', ');
  }
  return '';
}

/**
 * 初始化
 */
onMounted(() => {
  getTableData();
  getHelperList();
  getPositionList();
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.prologue.text1')" :bordered="false">
    <template #header-extra>
      <NButton type="primary" size="small" @click="addPrologue">
        <template #icon>
          <NIcon aria-hidden="true"><PlusCircleOutline /></NIcon>
        </template>
        新增
      </NButton>
    </template>

    <NAlert type="info" style="margin-bottom: 16px">
      配置开场白和聊天回复规则。判断类型用于区分不同的生效条件，支持设置响应内容和次数。
    </NAlert>

    <!-- 开场白配置列表 -->
    <div v-for="(item, index) in prologueList" :key="index" class="prologue-item">
      <NGrid :cols="4" :x-gap="12" :y-gap="12">
        <!-- 判断类型 -->
        <NGi>
          <span class="form-label">判断类型</span>
          <NSelect
            v-model:value="item.judgeType"
            :options="judgeTypeOptions"
            placeholder="请选择"
            clearable
            size="small"
          />
        </NGi>

        <!--
 生效小助手
             对齐j前端: <a-select mode="multiple" label-in-value show-search :filter-option="filterOption" @change="changeHelper">
             使用 label-in-value 模式，返回 { value, label } 格式
        -->
        <NGi>
          <span class="form-label">生效小助手</span>
          <NSelect
            v-model:value="item.selectedId"
            :options="helperList.map(h => ({ value: h.imAssistantSettingId, label: h.name }))"
            placeholder="选择小助手"
            multiple
            clearable
            size="small"
            label-in-value
            filterable
            :filter="filterOption"
            @update:value="(val: any) => changeHelper(val, index)"
          />
        </NGi>

        <!-- 权限设置（仅判断类型为用户/角色/部门时显示） -->
        <NGi v-if="item.judgeType === 1">
          <span class="form-label">权限设置</span>
          <NButton size="small" type="primary" @click="showPermissions(item, index)">设置权限</NButton>
        </NGi>

        <!-- 职位选择（仅判断类型为职位时显示） -->
        <NGi v-if="item.judgeType === 2">
          <span class="form-label">职位</span>
          <NSelect
            v-model:value="item.userPositions"
            :options="positionList"
            placeholder="请选择职位"
            clearable
            size="small"
            filterable
            @update:value="handleRole"
          />
        </NGi>

        <!-- 其他条件 -->
        <NGi>
          <span class="form-label">其他条件</span>
          <NSelect
            v-model:value="item.conditionType"
            :options="conditionTypeOptions"
            placeholder="其他条件"
            clearable
            size="small"
          />
        </NGi>

        <!-- 条件值（根据条件类型显示不同输入框） -->
        <NGi v-if="item.conditionType === 0">
          <span class="form-label">天数阈值</span>
          <NInput v-model:value="item.conditionDayMax" placeholder="输入N" size="small" />
        </NGi>

        <NGi v-if="item.conditionType === 1">
          <span class="form-label">对话次数</span>
          <NInput v-model:value="item.conditionTalkMax" placeholder="输入N" size="small" />
        </NGi>

        <!-- 响应次数 - 对齐j前端: 响应 <a-input placeholder="次数" ...> -->
        <NGi>
          <span class="form-label">响应</span>
          <NInput v-model:value="item.sendMax" placeholder="次数" size="small" style="width: 80px" />
        </NGi>

        <!-- 设置响应内容按钮 - 对齐j前端 -->
        <NGi>
          <span class="form-label">响应内容</span>
          <NButton size="small" @click="showContent(item, index)">设置响应内容</NButton>
        </NGi>

        <!-- 操作按钮组 - 对齐j前端顺序：+、删除、保存 -->
        <NGi :span="2">
          <NSpace>
            <!-- 添加按钮 + - 对齐j前端 -->
            <NButton size="small" @click="addPrologue">
              <template #icon>
                <NIcon aria-hidden="true"><PlusCircleOutline /></NIcon>
              </template>
            </NButton>
            <!-- 删除按钮 - 仅列表长度>1时显示，对齐j前端 v-if="prologueList.length > 1" -->
            <NPopconfirm v-if="prologueList.length > 1" @positive-click="deletePrologue(index, item.id)">
              <template #trigger>
                <NButton type="error" size="small" text>
                  <template #icon>
                    <NIcon aria-hidden="true"><MinusCircleOutline /></NIcon>
                  </template>
                </NButton>
              </template>
              是否删除?
            </NPopconfirm>
            <!-- 保存按钮 - 对齐j前端: 保存按钮在最后 -->
            <NButton type="primary" size="small" @click="onSaveData(item)">保存</NButton>
          </NSpace>
        </NGi>
      </NGrid>
    </div>

    <!-- 权限设置弹窗 -->
    <AuthorityModal
      v-model:visible="authorityShowFlag"
      :user-list="authorityObj.userList"
      :dept-list="authorityObj.deptList"
      :role-list="authorityObj.roleList"
      title="设置权限"
      @confirm="handleAuthorityConfirm"
    />

    <!-- 响应内容设置弹窗 - 对齐j前端 prologue.vue 使用 ref 调用子组件方法 -->
    <ResContentModal ref="resContentModalRef" v-model:show="showResContentModal" @ok="selectContent" />
  </NCard>
</template>

<style scoped>
.prologue-item {
  padding: 16px;
  margin-bottom: 16px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.form-label {
  display: block;
  font-size: 12px;
  color: var(--n-text-color-2);
  margin-bottom: 4px;
}
</style>
