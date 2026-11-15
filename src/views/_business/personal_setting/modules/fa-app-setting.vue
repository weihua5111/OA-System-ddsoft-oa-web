<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { NButton, NIcon, NInputNumber, NSelect, NSpin, NTreeSelect } from 'naive-ui';
import type { SelectOption, TreeSelectOption } from 'naive-ui';
// 【20261027-修复-增删圆形图标此前未导入：:component="undefined" 导致整排按钮与空态➕全部不渲染
//  （项目组件自动导入解析器 strict:true 只认 Icon* 前缀，兜不住这两个裸名）。
//  用 @vicons/antd 的 plus/minus-circle 保持与 trunk a-icon 同形】
import { MinusCircleFilled, PlusCircleFilled } from '@vicons/antd';
import {
  fetchGetFaAppCarouselList,
  fetchGetFaAppColumnList,
  fetchGetFaAppFolderTree,
  fetchGetFaAppGroupTreeData,
  fetchGetFaAppMenuTypeList,
  getFaAppSetting,
  saveFaAppSetting
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

// 【对齐旧tr FaAppSetting.vue: 组件定义】
defineOptions({
  name: 'FaAppSetting'
});

// ============ 类型定义 ============

// 【对齐旧tr FaAppSetting.vue: SettingItem类型】
interface SettingItem {
  id: string | number;
  effectPage: string[];
  value: string | string[];
  sort: number;
  _focused: boolean;
  displayStyle?: string;
}

// 【对齐旧tr FaAppSetting.vue: AppCategoryItem类型】
interface AppCategoryItem extends SettingItem {
  displayStyle: string;
}

// 【对齐旧tr FaAppSetting.vue: FormData类型】
interface FormData {
  carouselList: SettingItem[];
  notificationList: SettingItem[];
  informationList: SettingItem[];
  appCategoryList: AppCategoryItem[];
  folderList: SettingItem[];
  contextMenuList: SettingItem[];
}

// 【对齐旧tr FaAppSetting.vue: CarouselOption类型】
interface CarouselOption {
  value: string;
  label: string;
}

// 【对齐旧tr FaAppSetting.vue: ColumnItem类型 - 栏目列表使用 {id, name} 格式】
interface ColumnItem {
  id: string | number;
  name: string;
}

// 【对齐旧tr FaAppSetting.vue: MenuItem类型 - 菜单列表使用 {id, name} 格式】
interface MenuItem {
  id: string | number;
  name: string;
}

// 【对齐旧tr FaAppSetting.vue: PageOption类型】
interface PageOption {
  label: string;
  value: string;
}

// 【对齐旧tr FaAppSetting.vue: DisplayStyleOption类型】
interface DisplayStyleOption {
  label: string;
  value: string;
}

// ============ 状态定义 ============

// 【对齐旧tr FaAppSetting.vue: 加载状态】
const loading = ref(false);
// 【对齐旧tr FaAppSetting.vue: 保存状态】
const saving = ref(false);
// 【对齐旧tr FaAppSetting.vue: ID计数器，用于生成唯一临时ID】
const idCounter = ref(0);

// 【对齐旧tr FaAppSetting.vue: 页面选项】
const pageOptions: (PageOption & SelectOption)[] = [
  { value: 'home', label: $t('page.personalSetting.faApp.text1') },
  { value: 'sidebar', label: $t('page.personalSetting.faApp.text2') },
  { value: 'contact', label: $t('page.personalSetting.faApp.text3') },
  { value: 'affairs', label: $t('page.personalSetting.faApp.text4') },
  { value: 'service', label: $t('page.personalSetting.faApp.text5') },
  { value: 'mine', label: $t('page.personalSetting.faApp.text6') },
  { value: 'article', label: $t('page.personalSetting.faApp.text7') }
];

// 【对齐旧tr FaAppSetting.vue: 显示样式选项】
const displayStyleOptions: (DisplayStyleOption & SelectOption)[] = [
  { value: 'grid', label: $t('page.personalSetting.faApp.text8') },
  { value: 'list', label: $t('page.personalSetting.faApp.text9') },
  { value: 'card', label: $t('page.personalSetting.faApp.text10') }
];

// 【对齐旧tr FaAppSetting.vue: 轮播图列表】
const carouselOptions = ref<CarouselOption[]>([]);
// 【对齐旧tr FaAppSetting.vue: 栏目列表（使用 {id, name} 格式）】
const columnList = ref<ColumnItem[]>([]);
// 【对齐旧tr FaAppSetting.vue: 应用分类树数据】
const appCategoryTreeData = ref<TreeSelectOption[]>([]);
// 【对齐旧tr FaAppSetting.vue: 文件夹树数据】
const folderTreeData = ref<TreeSelectOption[]>([]);
// 【对齐旧tr FaAppSetting.vue: 菜单选项（使用 SelectOption 格式）】
const menuOptions = ref<SelectOption[]>([]);

// 【对齐旧tr FaAppSetting.vue: 表单数据】
const formData = reactive<FormData>({
  carouselList: [],
  notificationList: [],
  informationList: [],
  appCategoryList: [],
  folderList: [],
  contextMenuList: []
});

// ============ 方法定义 ============

// 【对齐旧tr FaAppSetting.vue: getPopupContainer - 获取下拉框挂载容器】
function getPopupContainer() {
  return document.body;
}

// 【对齐旧tr FaAppSetting.vue: loadAllData - 加载所有数据】
async function loadAllData() {
  loading.value = true;
  try {
    await Promise.all([
      loadData(),
      loadCarouselList(),
      loadColumnList(),
      loadAppCategoryList(),
      loadFolderTree(),
      loadMenuList()
    ]);
  } catch (error) {
    console.error('加载数据失败:', error);
    window.$message?.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// 【对齐旧tr FaAppSetting.vue: loadCarouselList - 加载轮播图列表】
async function loadCarouselList() {
  try {
    const res = await fetchGetFaAppCarouselList({ status: 1 });
    if (Array.isArray(res.data)) {
      carouselOptions.value = res.data.map((item: any) => ({
        value: String(item.id),
        label: item.name
      }));
    }
  } catch (error) {
    console.error('加载轮播图列表失败:', error);
  }
}

// 【对齐旧tr FaAppSetting.vue: loadData - 加载配置数据】
async function loadData() {
  try {
    const res = await getFaAppSetting();
    if (res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
      // 【对齐旧tr FaAppSetting.vue: addFocusedProp - 给每个item添加_focused属性用于控制z-index】
      // 【对齐旧tr FaAppSetting.vue: 将字符串转换为数组（支持多选）】
      const addFocusedProp = (list: any[], isSingleValue = false) => {
        return (list || []).map((item: any) => ({
          ...item,
          effectPage: item.effectPage ? item.effectPage.split(',') : [],
          value: isSingleValue ? item.value : item.value ? item.value.split(',') : [],
          _focused: false
        }));
      };

      // 【对齐旧tr FaAppSetting.vue: Object.assign - 赋值表单数据】
      Object.assign(formData, {
        carouselList: addFocusedProp(res.data.carouselList, true),
        notificationList: addFocusedProp(res.data.notificationList),
        informationList: addFocusedProp(res.data.informationList),
        appCategoryList: addFocusedProp(res.data.appCategoryList),
        folderList: addFocusedProp(res.data.folderList),
        contextMenuList: addFocusedProp(res.data.contextMenuList, true)
      });
    }
  } catch (error) {
    console.error('加载fa-app设置失败:', error);
  }
}

// 【对齐旧tr FaAppSetting.vue: loadColumnList - 加载栏目列表】
async function loadColumnList() {
  try {
    const res = await fetchGetFaAppColumnList();
    if (Array.isArray(res.data)) {
      // 【对齐旧tr FaAppSetting.vue: 直接使用 {id, name} 格式，不做转换】
      columnList.value = res.data.map((item: ColumnItem) => ({
        id: item.id,
        name: item.name
      }));
    }
  } catch (error) {
    console.error('加载栏目列表失败:', error);
  }
}

// 【对齐旧tr FaAppSetting.vue: loadAppCategoryList - 加载应用分类列表】
async function loadAppCategoryList() {
  try {
    const res = await fetchGetFaAppGroupTreeData({ typeStatus: 1 });
    if (Array.isArray(res.data)) {
      // 【对齐旧tr FaAppSetting.vue: 转换为树形选择器需要的数据格式】
      appCategoryTreeData.value = convertAppCategoryToTreeData(res.data);
    }
  } catch (error) {
    console.error('加载应用分类失败:', error);
  }
}

// 【对齐旧tr FaAppSetting.vue: convertAppCategoryToTreeData - 转换应用分类为树形数据格式】
// 20261027-修复：Naive 树节点显示文本读 `label` 字段（旧代码产 `title`，树里渲染空白）
function convertAppCategoryToTreeData(data: any[]): TreeSelectOption[] {
  if (!data || !Array.isArray(data)) return [];
  return data.map((item: any) => {
    const node: TreeSelectOption = {
      label: item.title || item.name || item.label,
      key: String(item.key || item.id),
      selectable: true
    };
    if (item.children && item.children.length > 0) {
      node.children = convertAppCategoryToTreeData(item.children);
    }
    return node;
  });
}

// 【对齐旧tr FaAppSetting.vue: loadFolderTree - 加载文件夹树】
async function loadFolderTree() {
  try {
    const res = await fetchGetFaAppFolderTree();
    if (Array.isArray(res.data)) {
      folderTreeData.value = convertToTreeData(res.data);
    }
  } catch (error) {
    console.error('加载文件夹树失败:', error);
  }
}

// 【对齐旧tr FaAppSetting.vue: convertToTreeData - 转换文件夹树数据格式】
// 20261027-修复：同上，树节点须带 `label` 字段
function convertToTreeData(data: any[]): TreeSelectOption[] {
  if (!data || !Array.isArray(data)) return [];
  return data.map((item: any) => {
    const node: TreeSelectOption = {
      label: item.name || item.title || item.label,
      key: String(item.id || item.key || item.value),
      selectable: true
    };
    if (item.children && item.children.length > 0) {
      node.children = convertToTreeData(item.children);
    }
    return node;
  });
}

// 【对齐旧tr FaAppSetting.vue: loadMenuList - 加载菜单列表】
async function loadMenuList() {
  try {
    const res = await fetchGetFaAppMenuTypeList();
    if (Array.isArray(res.data)) {
      // 【对齐旧tr: 使用 menuOptions 存储菜单选项】
      menuOptions.value = res.data.map((item: MenuItem) => ({
        label: item.name,
        value: String(item.id)
      }));
    }
  } catch (error) {
    console.error('加载菜单列表失败:', error);
  }
}

// 【20261027-修复：以下两个旧函数是从 antd 直译的死代码——Naive 的 option 没有
//  componentOptions.children 结构，运行时必 TypeError；且模板里 NSelect/NTreeSelect
//  已自带 filterable 默认过滤，行为等价 trunk show-search，无需自定义过滤函数】

// 【对齐旧tr FaAppSetting.vue: addItem - 添加配置项】
function addItem(listName: keyof FormData, index: number) {
  idCounter.value++;
  const newItem: any = {
    id: `temp_${idCounter.value}_${Date.now()}`,
    effectPage: [],
    value: listName === 'carouselList' ? '' : [],
    sort: formData[listName].length + 1,
    _focused: false
  };

  // 【对齐旧tr FaAppSetting.vue: 应用分类增加默认显示样式】
  if (listName === 'appCategoryList') {
    newItem.displayStyle = 'grid';
  }

  if (index === -1) {
    formData[listName].push(newItem);
  } else {
    formData[listName].splice(index + 1, 0, newItem);
  }
}

// 【对齐旧tr FaAppSetting.vue: removeItem - 删除配置项】
function removeItem(listName: keyof FormData, index: number) {
  formData[listName].splice(index, 1);
  window.$message?.success('删除成功');
}

// 【对齐旧tr FaAppSetting.vue: handleSave - 保存配置】
async function handleSave() {
  saving.value = true;
  try {
    // 【对齐旧tr FaAppSetting.vue: convertToString - 将数组转换为逗号分隔的字符串】
    const convertToString = (list: SettingItem[], isSingleValue = false) => {
      return list.map((item: any) => ({
        ...item,
        effectPage: Array.isArray(item.effectPage) ? item.effectPage.join(',') : item.effectPage,
        value: isSingleValue ? item.value : Array.isArray(item.value) ? item.value.join(',') : item.value,
        _focused: undefined
      }));
    };

    const saveData = {
      carouselList: convertToString(formData.carouselList, true),
      notificationList: convertToString(formData.notificationList),
      informationList: convertToString(formData.informationList),
      appCategoryList: convertToString(formData.appCategoryList),
      folderList: convertToString(formData.folderList),
      contextMenuList: convertToString(formData.contextMenuList, true)
    };

    const res = await saveFaAppSetting(saveData);
    // 【20261027-修复-flat request 返回 {data,error,response}，后端 R<Void> 的 data=null，
    //  经 transform 原样返回整个 R 对象 → 成功判据是 res.data.code==200（trunk res.success 语义）；
    //  非 200 的 R 已被全局拦截 re-throw，走下方 catch】
    if (!res.error && String((res.data as any)?.code ?? 200) === '200') {
      window.$message?.success('保存成功');
      await loadData();
    } else {
      window.$message?.error((res.data as any)?.msg || (res.error as any)?.message || '保存失败');
    }
  } catch (error) {
    console.error('保存fa-app设置失败:', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// ============ 生命周期 ============

// 【对齐旧tr FaAppSetting.vue: mounted - 挂载时加载所有数据】
onMounted(() => {
  loadAllData();
});
</script>

<template>
  <div class="fa-app-setting">
    <NSpin :show="loading">
      <!-- 20260221-陈伟华-选择轮播 -->
      <div class="setting-section">
        <div class="section-label">{{ $t('page.personalSetting.faApp.text14') }}</div>
        <div class="section-content">
          <div
            v-for="(item, index) in formData.carouselList"
            :key="`carousel-${index}-${item.id}`"
            class="setting-item"
            :style="{ zIndex: item._focused ? 100 : 1 }"
          >
            <div class="setting-row">
              <NSelect
                v-model:value="item.effectPage"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text1')"
                :options="pageOptions"
                :consistent-menu-width="false"
                class="col-page"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NSelect
                v-model:value="item.value"
                :placeholder="$t('page.personalSetting.faApp.text2')"
                :options="carouselOptions"
                filterable
                class="col-value"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NInputNumber
                v-model:value="item.sort"
                :placeholder="$t('page.personalSetting.addBusiness.sort')"
                :min="0"
                class="col-sort"
              />
              <div class="op-cell">
                <NIcon
                  :component="PlusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer"
                  aria-hidden="true"
                  @click="addItem('carouselList', index)"
                />
                <NIcon
                  v-if="formData.carouselList.length > 1"
                  aria-hidden="true"
                  :component="MinusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer; color: red"
                  @click="removeItem('carouselList', index)"
                />
              </div>
            </div>
          </div>
          <div
            v-if="formData.carouselList.length === 0"
            class="empty-tip"
            role="button"
            tabindex="0"
            @click="addItem('carouselList', -1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement | null)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement | null)?.click()"
          >
            <NIcon :component="PlusCircleFilled" class="icon-btn" aria-hidden="true" />
            <span style="margin-left: 8px; color: #999">{{ $t('page.personalSetting.faApp.text15') }}</span>
          </div>
        </div>
      </div>

      <!-- 20260221-陈伟华-选择通知栏目 -->
      <div class="setting-section">
        <div class="section-label">{{ $t('page.personalSetting.faApp.text16') }}</div>
        <div class="section-content">
          <div
            v-for="(item, index) in formData.notificationList"
            :key="`notification-${index}-${item.id}`"
            class="setting-item"
            :style="{ zIndex: item._focused ? 100 : 1 }"
          >
            <div class="setting-row">
              <NSelect
                v-model:value="item.effectPage"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text3')"
                :options="pageOptions"
                :consistent-menu-width="false"
                class="col-page"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NSelect
                v-model:value="item.value"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text4')"
                :options="columnList"
                filterable
                class="col-value"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NInputNumber
                v-model:value="item.sort"
                :placeholder="$t('page.personalSetting.addBusiness.sort')"
                :min="0"
                class="col-sort"
              />
              <div class="op-cell">
                <NIcon
                  :component="PlusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer"
                  aria-hidden="true"
                  @click="addItem('notificationList', index)"
                />
                <NIcon
                  v-if="formData.notificationList.length > 1"
                  aria-hidden="true"
                  :component="MinusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer; color: red"
                  @click="removeItem('notificationList', index)"
                />
              </div>
            </div>
          </div>
          <div
            v-if="formData.notificationList.length === 0"
            class="empty-tip"
            role="button"
            tabindex="0"
            @click="addItem('notificationList', -1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement | null)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement | null)?.click()"
          >
            <NIcon :component="PlusCircleFilled" class="icon-btn" aria-hidden="true" />
            <span style="margin-left: 8px; color: #999">{{ $t('page.personalSetting.faApp.text17') }}</span>
          </div>
        </div>
      </div>

      <!-- 20260221-陈伟华-选择信息栏目 -->
      <div class="setting-section">
        <div class="section-label">{{ $t('page.personalSetting.faApp.text18') }}</div>
        <div class="section-content">
          <div
            v-for="(item, index) in formData.informationList"
            :key="`information-${index}-${item.id}`"
            class="setting-item"
            :style="{ zIndex: item._focused ? 100 : 1 }"
          >
            <div class="setting-row">
              <NSelect
                v-model:value="item.effectPage"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text5')"
                :options="pageOptions"
                :consistent-menu-width="false"
                class="col-page"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NSelect
                v-model:value="item.value"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text6')"
                :options="columnList"
                filterable
                class="col-value"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NInputNumber
                v-model:value="item.sort"
                :placeholder="$t('page.personalSetting.addBusiness.sort')"
                :min="0"
                class="col-sort"
              />
              <div class="op-cell">
                <NIcon
                  :component="PlusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer"
                  aria-hidden="true"
                  @click="addItem('informationList', index)"
                />
                <NIcon
                  v-if="formData.informationList.length > 1"
                  aria-hidden="true"
                  :component="MinusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer; color: red"
                  @click="removeItem('informationList', index)"
                />
              </div>
            </div>
          </div>
          <div
            v-if="formData.informationList.length === 0"
            class="empty-tip"
            role="button"
            tabindex="0"
            @click="addItem('informationList', -1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement | null)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement | null)?.click()"
          >
            <NIcon :component="PlusCircleFilled" class="icon-btn" aria-hidden="true" />
            <span style="margin-left: 8px; color: #999">{{ $t('page.personalSetting.faApp.text19') }}</span>
          </div>
        </div>
      </div>

      <!-- 20260221-陈伟华-选择应用分类 -->
      <div class="setting-section">
        <div class="section-label">{{ $t('page.personalSetting.faApp.text20') }}</div>
        <div class="section-content">
          <div
            v-for="(item, index) in formData.appCategoryList"
            :key="`appCategory-${index}-${item.id}`"
            class="setting-item"
            :style="{ zIndex: item._focused ? 100 : 1 }"
          >
            <div class="setting-row">
              <NSelect
                v-model:value="item.effectPage"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text7')"
                :options="pageOptions"
                :consistent-menu-width="false"
                class="col-page"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NTreeSelect
                v-model:value="item.value"
                multiple
                key-field="key"
                default-expand-all
                :options="appCategoryTreeData"
                :placeholder="$t('page.personalSetting.faApp.text8')"
                :consistent-menu-width="false"
                :filterable="true"
                clearable
                class="col-appcat"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NSelect
                v-model:value="item.displayStyle"
                :placeholder="$t('page.personalSetting.faApp.text9')"
                :options="displayStyleOptions"
                class="col-style"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NInputNumber
                v-model:value="item.sort"
                :placeholder="$t('page.personalSetting.addBusiness.sort')"
                :min="0"
                class="col-sort"
              />
              <div class="op-cell">
                <NIcon
                  :component="PlusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer"
                  aria-hidden="true"
                  @click="addItem('appCategoryList', index)"
                />
                <NIcon
                  v-if="formData.appCategoryList.length > 1"
                  aria-hidden="true"
                  :component="MinusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer; color: red"
                  @click="removeItem('appCategoryList', index)"
                />
              </div>
            </div>
          </div>
          <div
            v-if="formData.appCategoryList.length === 0"
            class="empty-tip"
            role="button"
            tabindex="0"
            @click="addItem('appCategoryList', -1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement | null)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement | null)?.click()"
          >
            <NIcon :component="PlusCircleFilled" class="icon-btn" aria-hidden="true" />
            <span style="margin-left: 8px; color: #999">{{ $t('page.personalSetting.faApp.text21') }}</span>
          </div>
        </div>
      </div>

      <!-- 20260221-陈伟华-选择文件夹 -->
      <div class="setting-section">
        <div class="section-label">{{ $t('page.personalSetting.faApp.text22') }}</div>
        <div class="section-content">
          <div
            v-for="(item, index) in formData.folderList"
            :key="`folder-${index}-${item.id}`"
            class="setting-item"
            :style="{ zIndex: item._focused ? 100 : 1 }"
          >
            <div class="setting-row">
              <NSelect
                v-model:value="item.effectPage"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text10')"
                :options="pageOptions"
                :consistent-menu-width="false"
                class="col-page"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NTreeSelect
                v-model:value="item.value"
                multiple
                key-field="key"
                default-expand-all
                :options="folderTreeData"
                :placeholder="$t('page.personalSetting.faApp.text11')"
                :consistent-menu-width="false"
                :filterable="true"
                clearable
                class="col-value"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NInputNumber
                v-model:value="item.sort"
                :placeholder="$t('page.personalSetting.addBusiness.sort')"
                :min="0"
                class="col-sort"
              />
              <div class="op-cell">
                <NIcon
                  :component="PlusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer"
                  aria-hidden="true"
                  @click="addItem('folderList', index)"
                />
                <NIcon
                  v-if="formData.folderList.length > 1"
                  aria-hidden="true"
                  :component="MinusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer; color: red"
                  @click="removeItem('folderList', index)"
                />
              </div>
            </div>
          </div>
          <div
            v-if="formData.folderList.length === 0"
            class="empty-tip"
            role="button"
            tabindex="0"
            @click="addItem('folderList', -1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement | null)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement | null)?.click()"
          >
            <NIcon :component="PlusCircleFilled" class="icon-btn" aria-hidden="true" />
            <span style="margin-left: 8px; color: #999">{{ $t('page.personalSetting.faApp.text23') }}</span>
          </div>
        </div>
      </div>

      <!-- 20260221-陈伟华-选择右键菜单 -->
      <div class="setting-section">
        <div class="section-label">{{ $t('page.personalSetting.faApp.text24') }}</div>
        <div class="section-content">
          <div
            v-for="(item, index) in formData.contextMenuList"
            :key="`contextMenu-${index}-${item.id}`"
            class="setting-item"
            :style="{ zIndex: item._focused ? 100 : 1 }"
          >
            <div class="setting-row">
              <NSelect
                v-model:value="item.effectPage"
                multiple
                :placeholder="$t('page.personalSetting.faApp.text12')"
                :options="pageOptions"
                :consistent-menu-width="false"
                class="col-page"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NSelect
                v-model:value="item.value"
                :placeholder="$t('page.personalSetting.faApp.text13')"
                :options="menuOptions"
                filterable
                class="col-value"
                @focus="item._focused = true"
                @blur="item._focused = false"
              />
              <NInputNumber
                v-model:value="item.sort"
                :placeholder="$t('page.personalSetting.addBusiness.sort')"
                :min="0"
                class="col-sort"
              />
              <div class="op-cell">
                <NIcon
                  :component="PlusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer"
                  aria-hidden="true"
                  @click="addItem('contextMenuList', index)"
                />
                <NIcon
                  v-if="formData.contextMenuList.length > 1"
                  aria-hidden="true"
                  :component="MinusCircleFilled"
                  class="icon-btn"
                  style="cursor: pointer; color: red"
                  @click="removeItem('contextMenuList', index)"
                />
              </div>
            </div>
          </div>
          <div
            v-if="formData.contextMenuList.length === 0"
            class="empty-tip"
            role="button"
            tabindex="0"
            @click="addItem('contextMenuList', -1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement | null)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement | null)?.click()"
          >
            <NIcon :component="PlusCircleFilled" class="icon-btn" aria-hidden="true" />
            <span style="margin-left: 8px; color: #999">{{ $t('page.personalSetting.faApp.text25') }}</span>
          </div>
        </div>
      </div>

      <!-- 20260221-陈伟华-保存按钮 -->
      <div class="save-section">
        <NButton type="primary" size="large" :loading="saving" @click="handleSave">
          {{ $t('page.personalSetting.faApp.text26') }}
        </NButton>
      </div>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.fa-app-setting {
  overflow: visible;
  padding: 16px;

  // 20260221-陈伟华-设置区域样式
  .setting-section {
    display: flex;
    width: 100%;
    margin-bottom: 24px;
    align-items: flex-start;

    .section-label {
      width: 150px;
      flex-shrink: 0;
      padding-right: 16px;
      font-weight: 500;
      color: var(--text-1);
      line-height: 34px;
      text-align: right;
      white-space: nowrap;
    }

    .section-content {
      flex: 1;
      overflow: visible;
      vertical-align: top;
    }
  }

  // 20260221-陈伟华-保存按钮区域
  .save-section {
    margin-top: 24px;
    padding-left: 166px;
  }

  // 20260221-陈伟华-设置项样式
  .setting-item {
    margin-bottom: 12px;
    padding: 12px;
    background: var(--hover-bg-color);
    border-radius: 4px;
    transition: background 0.3s;
    overflow: visible;
    position: relative;
    z-index: 1;

    &:hover {
      background: var(--fill-3);
      z-index: 100;
    }
  }

  // 20261027-修复-行内控件按 trunk a-row/a-col 栅格比例排布（8/11/3/2；应用分类 8/7/4/3/2），
  // 此前移植用固定像素宽（200/280/120/80px）导致控件挤在左侧、行尾大片空白，与 trunk 不一致
  .setting-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;

    .col-page { flex: 8 1 200px; }
    .col-value { flex: 11 1 240px; }
    .col-appcat { flex: 7 1 160px; }
    .col-style { flex: 4 1 110px; }
    .col-sort { flex: 3 1 80px; }

    .op-cell {
      flex: 2 1 auto;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
  }

  // 20260221-陈伟华-图标按钮样式
  .icon-btn {
    font-size: 20px;
    cursor: pointer;
    display: inline-block;
    vertical-align: middle;
    pointer-events: auto;
    color: rgb(var(--primary-color));
    transition: transform 0.2s;

    &:hover {
      transform: scale(1.15);
    }

    &:active {
      transform: scale(0.95);
    }
  }

  // 20260221-陈伟华-空状态提示样式
  .empty-tip {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: var(--hover-bg-color);
    border-radius: 4px;
    border: 1px dashed var(--line-color);
    cursor: pointer;
    transition:
      transform 0.3s,
      opacity 0.3s,
      background-color 0.3s,
      border-color 0.3s,
      color 0.3s,
      box-shadow 0.3s;

    &:hover {
      border-color: rgb(var(--primary-color));
      background: var(--surface-bg-color);

      .icon-btn {
        color: rgb(var(--primary-color));
      }
    }

    .icon-btn {
      color: rgb(var(--primary-color));
    }
  }
}
</style>