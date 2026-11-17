<script setup lang="ts">
/**
 * 新增/编辑一级菜单类型
 */
import { onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NSelect,
  NSpace,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { CloudUploadOutline } from '@vicons/ionicons5';
import { fetchAddMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { MenuType } from '@/service/api/system/menu-admin';
// 20260816-陈伟华-统一附件上传：图标/背景图改用统一上传接口（见 docs/20260812-统一附件上传使用指南.md）
import { uploadFile } from '@/service/api/system/personal-setting';
// 20260830-陈伟华-图标库选择器（一级菜单图标支持从图标库选择）
import type { SysIcon } from '@/service/api/system/icon';
import IconLibrarySelector from '@/components/business/icon-library/IconLibrarySelector.vue';

const props = defineProps<{
  /** 编辑时传入的菜单类型ID */
  menuTypeId?: string | number;
  /** 传入的菜单详情数据 */
  stairDetailData?: MenuType;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================
const submitting = ref(false);

// 表单数据 - 完全对应j前端字段
const formMenu = ref<Record<string, any>>({
  name: '',
  subNameOne: '',
  subNameTwo: '',
  subNameTre: '',
  menuLocal: undefined,
  more: undefined,
  moreCounts: '',
  moreCss: undefined,
  pushType: undefined,
  // 20261117-chenweihua：应用按钮位置（iconLocal：0左/1右），复用「更多设置=是」的位置字段
  iconLocal: undefined,
  pointUrl: '',
  windowWidth: '',
  windowHeight: '',
  menuTypeId: '',
  color: '#409EFF',
  fontSize: '',
  subNameOneColor: 'rgba(0,0,0,1)',
  configs: []
});

// 图标列表
const fileList = ref<any[]>([]);

// 背景图列表
const backgroundList = ref<any[]>([]);

// 20260830-陈伟华-图标库选择弹窗
const libraryVisible = ref(false);

// 预定义颜色
const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  '#c7158580',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui
  '#008b8b',
  'rgba(80,130,220,0.73)'
];

// 更多设置选项
// 20261117-chenweihua：新增「应用」（顶栏九点应用按钮，类型级配置）与「剩余菜单」（占位未实现）
const moreShowList = [
  { label: '是', value: '1' },
  { label: '否', value: '0' },
  { label: '应用', value: 'app' },
  { label: '剩余菜单', value: 'rest' }
];

// 更多样式选项
const moreList = [
  { label: '样式 1', value: '1' },
  { label: '样式 2', value: '2' },
  { label: '样式 3', value: '3' },
  { label: '样式 4', value: '4' },
  { label: '样式 5', value: '5' },
  { label: '样式 6', value: '6' }
];

// 推送类型选项
const pushTypeList = [
  { label: '剩余菜单', value: '0' },
  { label: '指定URL', value: '1' },
  { label: '菜单', value: '2' }
];

// ==================== 方法 ====================

/** 加载菜单类型详情 */
function loadDetail() {
  if (!props.menuTypeId) return;
  fetchGetMenuTypeList({ id: props.menuTypeId }).then((res: any) => {
    const list = Array.isArray(res) ? res : (res as any)?.data || [];
    if (list.length > 0) {
      formMenu.value = { ...list[0] };
      // 处理configs数组
      if (!formMenu.value.configs) {
        formMenu.value.configs = [];
      }
      // 如果有旧的单条配置但数组为空，转换为数组
      if (formMenu.value.displayType && formMenu.value.effectPage && formMenu.value.configs.length === 0) {
        formMenu.value.configs.push({
          displayType: formMenu.value.displayType,
          effectPage: formMenu.value.effectPage,
          floatPosition: formMenu.value.floatPosition,
          isMovable: formMenu.value.isMovable,
          isCollapsed: formMenu.value.isCollapsed
        });
      }
      // 初始化图标
      fileList.value = [];
      if (formMenu.value.iconPath) {
        const imgs = formMenu.value.iconPath.split(',').filter(Boolean);
        imgs.forEach((imgUrl: string, index: number) => {
          fileList.value.push({
            uid: -index,
            name: '',
            url: getIconUrl(imgUrl),
            status: 'done'
          });
        });
      }
      // 初始化背景图
      backgroundList.value = [];
      if (formMenu.value.imgList) {
        const imgs = formMenu.value.imgList.split(',').filter(Boolean);
        imgs.forEach((imgUrl: string, index: number) => {
          backgroundList.value.push({
            uid: -index,
            name: '',
            url: getIconUrl(imgUrl),
            status: 'done'
          });
        });
      }
    }
  });
}

/** 处理图标URL */
function getIconUrl(iconPath: string): string {
  if (!iconPath) return '';
  if (iconPath.startsWith('http')) return iconPath;
  const path = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
  if (path.startsWith('/api/upload/')) {
    return path.replace('/api', '');
  }
  if (path.startsWith('/api/userfiles/')) {
    return path.replace('/api', '');
  }
  return path;
}

/** 位置选择 */
function positionSelect(val: string | null) {
  formMenu.value.menuLocal = val ?? undefined;
}

/** 更多设置选择 */
function moreShowSelect(val: string | null) {
  formMenu.value.more = val ?? undefined;
  if (!val) {
    formMenu.value.iconLocal = undefined;
    formMenu.value.moreCss = undefined;
    formMenu.value.pushType = undefined;
  }
  // 20261117-chenweihua：选「应用」时补默认子配置（类型=菜单、样式1、位置=左侧），已有值不覆盖（编辑回显场景）
  if (val === 'app') {
    if (!formMenu.value.pushType) formMenu.value.pushType = '2';
    if (!formMenu.value.moreCss) formMenu.value.moreCss = '1';
    if (!formMenu.value.iconLocal) formMenu.value.iconLocal = '0';
  }
}

/** 更多样式选择 */
function moreChangeSelect(val: string | null) {
  formMenu.value.moreCss = val ?? undefined;
}

/** 推送类型选择 */
function psuhChangeSelect(val: string | null) {
  formMenu.value.pushType = val ?? undefined;
  if (val !== '1') {
    formMenu.value.pointUrl = '';
    formMenu.value.windowWidth = '';
    formMenu.value.windowHeight = '';
  }
}

/** 图标上传（统一附件上传 custom-request）：上传依赖表图标，追加到 iconPath（逗号分隔） */
async function handleIconChange({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const url = fileInfo?.fileHref || '';
    if (url) {
      formMenu.value.iconPath = formMenu.value.iconPath ? `${formMenu.value.iconPath},${url}` : url;
    }
    fileList.value = [...fileList.value, { uid: Date.now(), name: rawFile.name, url: getIconUrl(url), status: 'done' }];
    window.$message?.success('图标上传成功');
  } catch {
    window.$message?.error('图标上传失败');
  }
}

/** 背景图上传（统一附件上传 custom-request）：上传背景图，追加到 imgList（逗号分隔，支持多选） */
async function handleBgChange({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const url = fileInfo?.fileHref || '';
    if (url) {
      formMenu.value.imgList = formMenu.value.imgList ? `${formMenu.value.imgList},${url}` : url;
    }
    backgroundList.value = [
      ...backgroundList.value,
      { uid: Date.now(), name: rawFile.name, url: getIconUrl(url), status: 'done' }
    ];
    window.$message?.success('背景图上传成功');
  } catch {
    window.$message?.error('背景图上传失败');
  }
}

/** 删除图标 */
function handleIconRemove() {
  formMenu.value.iconPath = '';
  fileList.value = [];
}

/**
 * 20260830-陈伟华-图标库选择回调
 * 选中图标后把 URL 追加到 iconPath（逗号分隔），与本地上传行为一致
 */
function handleLibrarySelect(icon: SysIcon, imageUrl: string) {
  if (!imageUrl) return;
  formMenu.value.iconPath = formMenu.value.iconPath ? `${formMenu.value.iconPath},${imageUrl}` : imageUrl;
  fileList.value = [
    ...fileList.value,
    { uid: Date.now(), name: icon.name || '图标库图标', url: getIconUrl(imageUrl), status: 'done' }
  ];
  libraryVisible.value = false;
  message.success(`已选择图标：${icon.name || ''}`);
}

/** 删除背景图 */
function handleBgRemove() {
  formMenu.value.imgList = '';
  backgroundList.value = [];
}

/** 复制URL */
function copyUrl(data: any, type: number) {
  let link = '';
  const host = window.location.host;
  if (type === 1) {
    link = `${host}/commerceMenu?menuId=${data.id}`;
  } else if (type === 9) {
    link = `${host}/menuCommerce?menuId=${data.id}`;
  } else {
    link = `${host}/menuUrlStyle?menuId=${data.id}&style=${type}`;
  }
  navigator.clipboard
    .writeText(link)
    .then(() => {
      message.success('复制成功');
    })
    .catch(() => {
      message.error('复制失败');
    });
}

/** 添加菜单类型配置项 */
function addMenuTypeConfig() {
  if (!formMenu.value.configs) {
    formMenu.value.configs = [];
  }
  formMenu.value.configs.push({
    displayType: '',
    effectPage: '',
    floatPosition: '',
    isMovable: '',
    isCollapsed: ''
  });
}

/** 删除菜单类型配置项 */
function removeMenuTypeConfig(index: string | number) {
  formMenu.value.configs?.splice(Number(index), 1);
}

/** 提交表单 */
async function handleSubmit() {
  if (!formMenu.value.name) {
    message.warning('请输入菜单类型名称');
    return;
  }
  if (formMenu.value.fontSize && !/^\d+$/.test(String(formMenu.value.fontSize))) {
    message.warning('字体大小请输入数字');
    return;
  }
  // 更多设置没有打开时清空
  if (!formMenu.value.more) {
    formMenu.value.more = undefined;
    formMenu.value.moreCounts = '';
    formMenu.value.moreCss = undefined;
  }
  // 过滤空配置
  if (formMenu.value.configs && formMenu.value.configs.length > 0) {
    formMenu.value.configs = formMenu.value.configs.filter((c: any) => c.displayType && c.effectPage);
  }
  submitting.value = true;
  try {
    const res: any = await fetchAddMenuType(formMenu.value);

    // 20260519-陈伟华-菜单管理对齐：兼容多种返回结构，成功请求优先判定为成功
    const code = String(res?.code ?? res?.data?.code ?? '').trim();
    const rawMsg = String(res?.msg ?? res?.message ?? res?.data?.msg ?? '').trim();

    if (!code || code === '0' || code === '200' || code.toLowerCase() === 'success') {
      message.success('操作成功');
      emit('success');
      return;
    }

    if (rawMsg.includes('Menu type name already exists')) {
      message.warning('菜单名称已存在，请更换后再保存');
    } else {
      message.error(rawMsg || '保存失败');
    }
  } catch (e: any) {
    const rawMsg = String(e?.response?.data?.msg || e?.response?.data?.message || e?.msg || e?.message || '').trim();

    if (rawMsg.includes('Menu type name already exists')) {
      message.warning('菜单名称已存在，请更换后再保存');
    } else if (rawMsg.includes('字体') || rawMsg.toLowerCase().includes('fontsize')) {
      message.warning('字体大小格式不正确，请输入数字');
    } else {
      message.error(rawMsg || '保存失败，请稍后重试');
    }
  } finally {
    submitting.value = false;
  }
}

// ==================== 生命周期 ====================
watch(
  () => props.menuTypeId,
  () => {
    if (props.menuTypeId) {
      loadDetail();
    } else {
      // 重置表单
      formMenu.value = {
        name: '',
        subNameOne: '',
        subNameTwo: '',
        subNameTre: '',
        menuLocal: undefined,
        more: undefined,
        moreCounts: '',
        moreCss: undefined,
        pushType: undefined,
        // 20261117-chenweihua：重置时同步清掉应用按钮位置
        iconLocal: undefined,
        pointUrl: '',
        windowWidth: '',
        windowHeight: '',
        menuTypeId: '',
        color: '#409EFF',
        fontSize: '',
        subNameOneColor: 'rgba(0,0,0,1)',
        configs: []
      };
      fileList.value = [];
      backgroundList.value = [];
    }
  },
  { immediate: true }
);

watch(
  () => props.stairDetailData,
  data => {
    if (data && Object.keys(data).length > 0) {
      formMenu.value = { ...data };
      if (!formMenu.value.configs) {
        formMenu.value.configs = [];
      }
      // 处理图标
      fileList.value = [];
      if (formMenu.value.iconPath) {
        const imgs = formMenu.value.iconPath.split(',').filter(Boolean);
        imgs.forEach((imgUrl: string, index: number) => {
          fileList.value.push({
            uid: -index,
            name: '',
            url: getIconUrl(imgUrl),
            status: 'done'
          });
        });
      }
      // 处理背景图
      backgroundList.value = [];
      if (formMenu.value.imgList) {
        const imgs = formMenu.value.imgList.split(',').filter(Boolean);
        imgs.forEach((imgUrl: string, index: number) => {
          backgroundList.value.push({
            uid: -index,
            name: '',
            url: getIconUrl(imgUrl),
            status: 'done'
          });
        });
      }
    }
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <div class="add-stair-form">
    <NForm label-placement="left" label-width="100">
      <NGrid :cols="3" :x-gap="16" :y-gap="8">
        <!-- 菜单名称 + 颜色选择 -->
        <NGi>
          <NFormItem label="菜单名称">
            <NInput
              v-model:value="formMenu.name"
              placeholder="请输入菜单名称"
              style="width: 200px; margin-right: 8px"
            />
            <span class="color-picker-wrap">
              <NColorPicker
                v-model:value="formMenu.color"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
                size="small"
              />
            </span>
          </NFormItem>
        </NGi>
        <!-- 字体大小 -->
        <NGi>
          <NFormItem label="字体大小">
            <NInput v-model:value="formMenu.fontSize" placeholder="字体大小" style="width: 200px" />
          </NFormItem>
        </NGi>
        <!-- 副名称1 + 颜色 -->
        <NGi>
          <NFormItem label="副名称1">
            <NInput
              v-model:value="formMenu.subNameOne"
              placeholder="请输入副名称"
              style="width: 200px; margin-right: 8px"
            />
            <span class="color-picker-wrap">
              <NColorPicker
                v-model:value="formMenu.subNameOneColor"
                :swatches="predefineColors"
                :show-alpha="true"
                :modes="['hex', 'rgb', 'hsl']"
                size="small"
              />
            </span>
          </NFormItem>
        </NGi>
        <!-- 副名称2 -->
        <NGi>
          <NFormItem label="副名称2">
            <NInput v-model:value="formMenu.subNameTwo" placeholder="请输入副名称" style="width: 200px" />
          </NFormItem>
        </NGi>
        <!-- 副名称3 -->
        <NGi>
          <NFormItem label="副名称3">
            <NInput v-model:value="formMenu.subNameTre" placeholder="请输入副名称" style="width: 200px" />
          </NFormItem>
        </NGi>
        <!-- 位置 -->
        <NGi>
          <NFormItem label="位置">
            <NSelect
              v-model:value="formMenu.menuLocal"
              :options="[
                { label: '左侧', value: '0' },
                { label: '居中', value: '1' },
                { label: '右侧', value: '2' }
              ]"
              placeholder="请选择"
              clearable
              style="width: 200px"
              @update:value="positionSelect"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 菜单类型配置区域 -->
      <NGrid :cols="1" :y-gap="8">
        <NGi>
          <NFormItem label="菜单类型">
            <!-- 添加按钮（单独一个块级容器，确保独占一行） -->
            <div class="menu-type-btn-wrap">
              <NButton type="warning" dashed size="small" @click="addMenuTypeConfig">添加菜单类型配置</NButton>
            </div>
            <!-- 已有配置列表（包块级容器） -->
            <div v-for="(config, index) in formMenu.configs" :key="'config-' + index" class="menu-type-config-item">
              <NSelect
                v-model:value="config.displayType"
                placeholder="选择类型"
                style="width: 120px"
                :options="[
                  { label: '悬浮', value: 'hover' },
                  { label: '右键', value: 'rightclick' }
                ]"
                clearable
              />
              <NInput
                v-model:value="config.effectPage"
                placeholder="输入路由URL，如：/menuAdmin/list"
                style="width: 220px; margin-left: 8px"
              />
              <template v-if="config.displayType === 'hover'">
                <NSelect
                  v-model:value="config.floatPosition"
                  placeholder="选择位置"
                  style="width: 120px; margin-left: 8px"
                  :options="[
                    { label: '左中', value: 'left-center' },
                    { label: '左下', value: 'left-bottom' },
                    { label: '右中', value: 'right-center' },
                    { label: '右下', value: 'right-bottom' }
                  ]"
                  clearable
                />
                <NSelect
                  v-model:value="config.isMovable"
                  placeholder="是否可移动"
                  style="width: 120px; margin-left: 8px"
                  :options="[
                    { label: '是', value: 'yes' },
                    { label: '否', value: 'no' }
                  ]"
                  clearable
                />
                <NSelect
                  v-model:value="config.isCollapsed"
                  placeholder="是否默认收起"
                  style="width: 130px; margin-left: 8px"
                  :options="[
                    { label: '是', value: 'yes' },
                    { label: '否', value: 'no' }
                  ]"
                  clearable
                />
              </template>
              <NButton type="error" size="small" style="margin-left: 8px" @click="removeMenuTypeConfig(index)">
                删除
              </NButton>
            </div>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 更多设置 -->
      <NGrid :cols="1" :y-gap="8">
        <NGi>
          <NFormItem label="更多设置">
            <NSelect
              v-model:value="formMenu.more"
              :options="moreShowList"
              placeholder="是否显示"
              clearable
              style="width: 120px"
              @update:value="moreShowSelect"
            />
            <template v-if="formMenu.more === '1'">
              <NSelect
                v-model:value="formMenu.iconLocal"
                :options="[
                  { label: '左侧', value: '0' },
                  { label: '右侧', value: '1' }
                ]"
                placeholder="位置"
                clearable
                style="width: 120px; margin-left: 10px"
              />
              <NInput
                v-model:value="formMenu.moreCounts"
                placeholder="显示数量"
                style="width: 120px; margin-left: 10px"
              />
              <NSelect
                v-model:value="formMenu.moreCss"
                :options="moreList"
                placeholder="样式"
                clearable
                style="width: 120px; margin-left: 10px"
                @update:value="moreChangeSelect"
              />
              <NSelect
                v-model:value="formMenu.pushType"
                :options="pushTypeList"
                placeholder="类型"
                clearable
                style="width: 120px; margin-left: 10px"
                @update:value="psuhChangeSelect"
              />
              <template v-if="formMenu.pushType === '1'">
                <NInput
                  v-model:value="formMenu.pointUrl"
                  placeholder="指定URL"
                  style="width: 190px; margin-left: 10px"
                />
                <NInput
                  v-model:value="formMenu.windowWidth"
                  placeholder="宽度"
                  style="width: 55px; margin-left: 10px"
                />
                <NInput
                  v-model:value="formMenu.windowHeight"
                  placeholder="高度"
                  style="width: 55px; margin-left: 10px"
                />
              </template>
              <template v-if="formMenu.pushType === '2'">
                <NSelect
                  v-model:value="formMenu.menuTypeId"
                  placeholder="选择菜单"
                  clearable
                  style="width: 140px; margin-left: 10px"
                />
              </template>
            </template>
            <!--
              20261117-chenweihua：更多设置=应用 → 顶栏九点应用按钮（类型级配置）。
              全部映射现有字段：pushType(2菜单/1URL/0剩余) iconLocal(0左/1右) moreCss(样式1-6)
              pointUrl/windowWidth/windowHeight，保存走既有 fetchAddMenuType，无需新增字段。
            -->
            <template v-if="formMenu.more === 'app'">
              <NSelect
                v-model:value="formMenu.pushType"
                :options="pushTypeList"
                placeholder="类型"
                style="width: 120px; margin-left: 10px"
                @update:value="psuhChangeSelect"
              />
              <NSelect
                v-model:value="formMenu.iconLocal"
                :options="[
                  { label: '左侧', value: '0' },
                  { label: '右侧', value: '1' }
                ]"
                placeholder="位置"
                style="width: 120px; margin-left: 10px"
              />
              <!-- 类型=菜单：弹框按样式1-6展示整套默认菜单的应用网格 -->
              <NSelect
                v-if="formMenu.pushType === '2'"
                v-model:value="formMenu.moreCss"
                :options="moreList"
                placeholder="样式"
                style="width: 120px; margin-left: 10px"
                @update:value="moreChangeSelect"
              />
              <!-- 类型=URL：弹框 iframe 加载指定URL，宽高未配置时运行时默认 960x640 -->
              <template v-if="formMenu.pushType === '1'">
                <NInput
                  v-model:value="formMenu.pointUrl"
                  placeholder="指定URL"
                  style="width: 190px; margin-left: 10px"
                />
                <NInput
                  v-model:value="formMenu.windowWidth"
                  placeholder="宽度"
                  style="width: 55px; margin-left: 10px"
                />
                <NInput
                  v-model:value="formMenu.windowHeight"
                  placeholder="高度"
                  style="width: 55px; margin-left: 10px"
                />
              </template>
              <!-- 类型=剩余菜单：功能占位，后续版本实现 -->
              <span v-if="formMenu.pushType === '0'" class="app-rest-tip">剩余菜单功能暂未实现</span>
            </template>
            <!-- 20261117-chenweihua：更多设置=剩余菜单：功能占位，后续版本实现 -->
            <span v-if="formMenu.more === 'rest'" class="app-rest-tip">剩余菜单功能暂未实现</span>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 图标上传 -->
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="图标">
            <NImageGroup v-if="fileList.length > 0">
              <NSpace>
                <NImage
                  v-for="(file, idx) in fileList"
                  :key="idx"
                  :src="file.url"
                  width="48"
                  height="48"
                  object-fit="contain"
                  style="border: 1px solid #e8e8e8; border-radius: 4px"
                />
              </NSpace>
            </NImageGroup>
            <NSpace vertical align="center" style="margin-top: 4px">
              <!--
 20260822-修复：不能绑定 :file-list（受控列表会让 Naive UI 的 mergedFileList 恒为空，导致 custom-request 不触发）。
                   预览由上方 NImageGroup 基于 fileList 独立渲染，上传组件本身 show-file-list=false，无需受控列表。 
-->
              <NUpload :custom-request="(o: any) => handleIconChange(o)" :show-file-list="false" accept="image/*">
                <NButton size="small">
                  <template #icon>
                    <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                  </template>
                  上传图标
                </NButton>
              </NUpload>
              <!-- 20260830-陈伟华-从图标库选择 -->
              <NButton size="small" @click="libraryVisible = true">从图标库选择</NButton>
              <NButton v-if="fileList.length > 0" size="small" type="error" @click="handleIconRemove">删除</NButton>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="背景图">
            <NImageGroup v-if="backgroundList.length > 0">
              <NSpace>
                <NImage
                  v-for="(file, idx) in backgroundList"
                  :key="idx"
                  :src="file.url"
                  width="60"
                  height="60"
                  object-fit="cover"
                  style="border: 1px solid #e8e8e8; border-radius: 4px"
                />
              </NSpace>
            </NImageGroup>
            <NSpace vertical align="center" style="margin-top: 4px">
              <!-- 20260822-修复：同图标上传，不绑定 :file-list，避免受控列表导致 custom-request 不触发。 -->
              <NUpload
                :custom-request="(o: any) => handleBgChange(o)"
                :show-file-list="false"
                accept="image/*"
                multiple
              >
                <NButton size="small">
                  <template #icon>
                    <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                  </template>
                  上传背景图
                </NButton>
              </NUpload>
              <NButton v-if="backgroundList.length > 0" size="small" type="error" @click="handleBgRemove">删除</NButton>
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 复制URL链接（编辑时显示） -->
      <NGrid v-if="formMenu.id" :cols="1">
        <NGi>
          <div class="copy-links">
            <NButton size="tiny" @click="copyUrl(formMenu, 1)">复制电商样式url</NButton>
            <NButton size="tiny" @click="copyUrl(formMenu, 4)">复制方形样式1url</NButton>
            <NButton size="tiny" @click="copyUrl(formMenu, 5)">复制方形样式2url</NButton>
            <NButton size="tiny" @click="copyUrl(formMenu, 6)">复制应用样式url</NButton>
            <NButton size="tiny" @click="copyUrl(formMenu, 7)">复制一级样式url</NButton>
            <NButton size="tiny" @click="copyUrl(formMenu, 8)">复制二级样式url</NButton>
            <NButton size="tiny" @click="copyUrl(formMenu, 9)">复制三级样式url</NButton>
          </div>
        </NGi>
      </NGrid>

      <!-- 提交按钮 -->
      <div class="form-actions">
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </div>
    </NForm>
    <!-- 20260830-陈伟华-图标库选择弹窗 -->
    <IconLibrarySelector
      v-model:show="libraryVisible"
      title="选择图标"
      :enable-edit="false"
      @select="handleLibrarySelect"
    />
  </div>
</template>

<style scoped>
.add-stair-form {
  padding: 8px 0;
}

.color-picker-wrap {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.color-picker-wrap :deep(.n-color-picker-trigger__value) {
  display: none;
}

.color-picker-wrap :deep(.n-color-picker-trigger) {
  min-width: 56px;
  width: 56px;
}

.color-picker-wrap :deep(.n-form-item-blank) {
  flex-wrap: nowrap !important;
  flex-direction: row !important;
}

.menu-type-btn-wrap {
  flex-basis: 100%;
  width: 100%;
  margin-bottom: 8px;
}

/* 20261117-chenweihua：剩余菜单占位提示（功能暂未实现） */
.app-rest-tip {
  margin-left: 10px;
  color: #999;
  font-size: 12px;
}

:deep(.n-form-item-blank) {
  display: flex;
  flex-wrap: wrap;
}

.menu-type-config-item {
  flex-basis: 100%;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 8px;
  padding: 10px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  border: 1px solid var(--line-color);
}

.copy-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 0;
}

.form-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
  display: flex;
  justify-content: flex-start;
}
</style>
