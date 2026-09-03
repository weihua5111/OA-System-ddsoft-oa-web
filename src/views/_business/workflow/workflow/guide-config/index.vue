/**
 * GuideConfig - 引导配置页面
 * 与j前端 旧tr/src/views/flow/guideConfig/index.vue 100%功能对齐
 */
<script setup lang="ts">
import { defineOptions } from 'vue';
import { reactive, ref, watch, computed, nextTick } from 'vue';
import { useMessage } from 'naive-ui';
import {
  AddCircleOutline,
  RemoveCircleOutline
} from '@vicons/ionicons5';;

defineOptions({ name: 'GuideConfig' });
import {
  NModal,
  NCard,
  NButton,
  NInput,
  NCheckbox,
  NSelect,
  NUpload,
  NTabs,
  NTabPane,
  NForm,
  NFormItem,
  NIcon,
  NSpace
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { localStg } from '@/utils/storage';
import {
  fetchGuideConfigList,
  fetchSaveGuideConfig,
  type BootSettingsParams
} from '@/service/api/workflow';

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  definitionId: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'saved'): void;
}>();

const message = useMessage();

// 内部可见状态
const internalVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
});

// ==================== 数据结构（与j前端完全一致） ====================

/** 头部按钮数据结构 */
interface HeadSettingItem {
  title: string;
  icon: string;
  fileList: any[];
  content: string;
}

/** Tab设置项数据结构 */
interface TabListItem {
  title: string;
  content: string;
  fileList: any[];
}

/** Tab数据结构 */
interface TabSettingItem {
  tabName: string;
  tabList: TabListItem[];
}

/** 右区按钮数据结构 */
interface BtnItem {
  btnName: string;
  type?: string;
}

/** 右区数据结构 */
interface RightSettingItem {
  title: string;
  content: string;
  btnList: BtnItem[];
}

/** 表单数据结构（与j前端 formData 完全一致） */
interface FormData {
  id?: string;
  bootCreateStatus: number | string;
  bootCreateValue: string;
  traditionCreateValue: string;
  traditionCreateStatus: number | string;
  css: string;
  tabCss: string;
  headSetting: HeadSettingItem[];
  tabSetting: TabSettingItem[];
  rightSetting: RightSettingItem[];
  title: string;
  backGroundList: any[];
  flowId: string;
  content: string;
  backgroundPicture?: string;
}

// ==================== 状态（与j前端 data() 完全一致） ====================

/** 当前激活的Tab */
const tabKey = ref('1');

/** 表单数据 */
const formData = reactive<FormData>({
  bootCreateStatus: 0,
  bootCreateValue: '',
  traditionCreateValue: '',
  traditionCreateStatus: 0,
  css: '1',
  tabCss: '1',
  headSetting: [],
  tabSetting: [],
  rightSetting: [],
  title: '',
  backGroundList: [],
  flowId: '',
  content: ''
});

/** 背景图片文件列表 */
const fileList = ref<any[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saving = ref(false);

/** 上传请求头 */
function getUploadHeaders() {
  // 与 axios request/index.ts 的请求拦截器保持一致
  const rawToken = localStg.get('token');
  const token = rawToken || localStorage.getItem('sso_token') || '';
  return {
    Authorization: token ? `Bearer ${token}` : '',
    clientid: import.meta.env.VITE_APP_CLIENT_ID
  };
}

/** 上传地址（需要 /dev-api 前缀以通过 Vite 代理） */
const fileAction = '/dev-api/admin/file_upload/direct';

/** 图片基础路径 - 用于预览历史附件 */
const imageBaseUrl = '/dev-api';

/**
 * 格式化图片URL - 如果是相对路径则添加baseUrl
 */
function formatImageUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return imageBaseUrl + url;
}

/** 上传参数 */
const uploadData = reactive({
  direName: 'flow'
});

// ==================== 初始化方法（与j前端完全一致） ====================

/** 初始化头部按钮数据 */
function initListData(): HeadSettingItem {
  return {
    title: '',
    icon: '',
    fileList: [],
    content: ''
  };
}

/** 初始化Tab数据 */
function initTabData(): TabSettingItem {
  return {
    tabName: '',
    tabList: [
      {
        title: '',
        content: '',
        fileList: []
      }
    ]
  };
}

/** 初始化右区数据 */
function initRightData(): RightSettingItem {
  return {
    title: '',
    content: '',
    btnList: [
      {
        btnName: ''
      }
    ]
  };
}

// ==================== 核心业务方法（与j前端完全一致） ====================

/**
 * 加载数据 - 与j前端 initData() 100%对齐
 */
async function loadData(id: string) {
  loading.value = true;

  try {
    const response = await fetchGuideConfigList(id);
    // request的transform已经提取了response.data.data，所以response就是BootSettingsDTO对象
    // 但为了兼容可能返回包装对象的情况，做一下兜底判断
    const data = response?.data !== undefined ? response.data : response;
    console.log('[GuideConfig] loadData - API返回数据:', response);
    console.log('[GuideConfig] loadData - 提取的data:', data);

    if (data) {
      // 先重置所有数据
      resetFormData(id);

      // 调试日志：打印完整data对象
      console.log('[GuideConfig] loadData - 完整data对象:', JSON.stringify(data, null, 2));

      // 直接赋值字段
      if (data.id !== undefined) formData.id = data.id;
      if (data.bootCreateStatus !== undefined) formData.bootCreateStatus = data.bootCreateStatus;
      if (data.bootCreateValue !== undefined) formData.bootCreateValue = data.bootCreateValue;
      if (data.traditionCreateStatus !== undefined) formData.traditionCreateStatus = data.traditionCreateStatus;
      if (data.traditionCreateValue !== undefined) formData.traditionCreateValue = data.traditionCreateValue;
      if (data.css !== undefined) formData.css = data.css;
      if (data.tabCss !== undefined) formData.tabCss = data.tabCss;
      if (data.title !== undefined) formData.title = data.title;
      if (data.content !== undefined) formData.content = data.content;

      // 背景图 - 直接从 data 读取并设置
      console.log('[GuideConfig] loadData - data.backgroundPicture:', data.backgroundPicture);
      if (data.backgroundPicture) {
        formData.backgroundPicture = data.backgroundPicture;
        console.log('[GuideConfig] loadData - 赋值后formData.backgroundPicture:', formData.backgroundPicture);

        // 从 URL 提取文件名
        const fileName = data.backgroundPicture.split('/').pop() || 'background.png';
        // 格式化URL用于预览
        const previewUrl = formatImageUrl(data.backgroundPicture);
        fileList.value.splice(0, fileList.value.length, {
          id: '0',
          name: fileName,
          status: 'finished',
          url: previewUrl
        });
        console.log('[GuideConfig] loadData - 设置后fileList:', fileList.value);
      } else {
        console.log('[GuideConfig] loadData - 背景图为空，不设置fileList');
        fileList.value.splice(0, fileList.value.length);
      }

      // 解析 JSON 字符串或直接使用对象（处理HTML实体编码）
      let headSetting = data.headSetting;
      let tabSetting = data.tabSetting;
      let rightSetting = data.rightSetting;

      console.log('[GuideConfig] 解析前 - headSetting:', headSetting, 'type:', typeof headSetting);

      // 处理HTML实体编码（如 &#34; 转回 "）
      if (typeof headSetting === 'string') {
        headSetting = JSON.parse(decodeHTMLEntities(headSetting));
      }
      if (typeof tabSetting === 'string') {
        tabSetting = JSON.parse(decodeHTMLEntities(tabSetting));
      }
      if (typeof rightSetting === 'string') {
        rightSetting = JSON.parse(decodeHTMLEntities(rightSetting));
      }

      console.log('[GuideConfig] 解析后 - headSetting:', headSetting);

      // 使用 splice 触发响应式更新（如果API返回空数组，保持初始化状态）
      if (headSetting && headSetting.length > 0) {
        formData.headSetting.splice(0, formData.headSetting.length, ...headSetting);
      }
      if (tabSetting && tabSetting.length > 0) {
        formData.tabSetting.splice(0, formData.tabSetting.length, ...tabSetting);
      }
      if (rightSetting && rightSetting.length > 0) {
        formData.rightSetting.splice(0, formData.rightSetting.length, ...rightSetting);
      }

      console.log('[GuideConfig] 最终formData.headSetting:', formData.headSetting);
    } else {
      console.log('[GuideConfig] data为空，执行resetFormData');
      resetFormData(id);
    }
  } catch (error) {
    console.error('[GuideConfig] Load error:', error);
    message.error('加载数据失败');
    resetFormData(id);
  } finally {
    loading.value = false;
  }
}

/** 重置表单数据（与j前端 else 分支一致） */
function resetFormData(id: string) {
  formData.id = undefined;
  formData.bootCreateStatus = 0;
  formData.traditionCreateStatus = 0;
  formData.bootCreateValue = '';
  formData.traditionCreateValue = '';
  formData.css = '1';
  formData.tabCss = '1';
  formData.headSetting = [initListData()];
  formData.tabSetting = [initTabData()];
  formData.rightSetting = [initRightData()];
  formData.title = '';
  formData.backGroundList = [];
  formData.flowId = id;
  formData.content = '';
  formData.backgroundPicture = '';
  fileList.value = [];
}

/** 关闭弹窗 - 与j前端 handleCancel() 一致 */
function handleCancel() {
  emit('update:visible', false);
}

/**
 * 提交保存 - 与j前端 handleSubmit() 100%对齐
 */
async function handleSubmit() {
  // 验证引导新建文案（与j前端一致，使用字符串比较）
  const bootStatus = Number(formData.bootCreateStatus);
  if (bootStatus === 1) {
    if (formData.bootCreateValue === '') {
      message.error('请填写引导新建文案');
      return;
    }
  }

  // 验证传统新建文案（与j前端一致，使用字符串比较）
  const tradStatus = Number(formData.traditionCreateStatus);
  if (tradStatus === 1) {
    if (formData.traditionCreateValue === '') {
      message.error('请填写传统新建文案');
      return;
    }
  }

  saving.value = true;

  try {
    // 构建请求参数（与j前端一致）
    const params: BootSettingsParams = {
      flowId: formData.flowId,
      bootCreateStatus: String(formData.bootCreateStatus),
      traditionCreateStatus: String(formData.traditionCreateStatus),
      bootCreateValue: formData.bootCreateValue,
      traditionCreateValue: formData.traditionCreateValue,
      css: formData.css,
      tabCss: formData.tabCss,
      title: formData.title,
      content: formData.content,
      backgroundPicture: formData.backgroundPicture || '',
      headSetting: JSON.stringify(formData.headSetting),
      tabSetting: JSON.stringify(formData.tabSetting),
      rightSetting: JSON.stringify(formData.rightSetting)
    };

    console.log('[GuideConfig] 保存参数:', params);

    if (formData.id) {
      params.id = formData.id;
    }

    const res = await fetchSaveGuideConfig(params);
    console.log('[GuideConfig] 保存结果:', res);
    // 处理返回格式: { data: "保存成功", error, response }
    const resultData = res?.data ?? res;
    if (resultData) {
      message.success(typeof resultData === 'string' ? resultData : '保存成功');
      emit('update:visible', false);
      emit('saved');
    }
  } catch {
    // 错误已在拦截器处理
  } finally {
    saving.value = false;
  }
}

// ==================== 工具函数 ====================

/**
 * 解码HTML实体（如 &#34; -> "）
 */
function decodeHTMLEntities(str: string): string {
  if (!str) return str;
  const textarea = document.createElement('textarea');
  textarea.innerHTML = str;
  return textarea.value;
}

// ==================== Tab切换回调（与j前端 callBack() 一致） ====================

/**
 * Tab切换回调 - 与j前端 callBack() 100%对齐
 * 用于刷新编辑器状态
 */
function handleTabChange(key: string) {
  tabKey.value = key;
}

// ==================== 文件上传处理（与j前端完全一致） ====================

/**
 * 图片增删回调 - 与j前端 handleChange() 100%对齐
 */
function handleChange(listObj: any, key: string) {
  return (fileList: any[]) => {
    listObj[key] = updateImg(fileList);
  };
}

/**
 * 将 fileList 转化为图片文本 - 与j前端 updateImg() 100%对齐
 */
function updateImg(fileList: any[]): string {
  const arr: string[] = [];
  fileList.forEach((file: any) => {
    const url = file.url || (file.response && file.response.data && file.response.data.url);
    if (url) {
      arr.push(url);
    }
  });
  return arr.join(',');
}

/**
 * 更新背景图片 - 与j前端 updateBackImg() 100%对齐
 */
function updateBackImg() {
  const arr: string[] = [];
  fileList.value.forEach((file: any) => {
    // 从 url 或 fullPath 获取（不要加 /dev-api 前缀，代理会自动处理）
    const url = file.url || file.fullPath;
    if (url) {
      arr.push(url);
    }
  });
  formData.backgroundPicture = arr.join(',');
  console.log('[GuideConfig] updateBackImg - backgroundPicture:', formData.backgroundPicture);
}

/**
 * 背景图片上传变化处理 - 与j前端 handleBackChange() 一致
 */
function handleBackChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  console.log('[GuideConfig] handleBackChange - options:', options);
  // 不要直接替换，而是更新整个列表（保留原有文件状态）
  fileList.value = [...options.fileList];
  updateBackImg();
}

/**
 * 背景图片删除处理
 */
function handleBackRemove() {
  fileList.value = [];
  formData.backgroundPicture = '';
}

/**
 * 清除背景图（用于重新上传覆盖）
 */
function handleClearBackground() {
  fileList.value = [];
  formData.backgroundPicture = '';
}

/**
 * 头部图标上传完成处理 - 与j前端一致
 */
function handleHeadIconUploadDone(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }, index: number) {
  if (options.file.status === 'finished') {
    const url = (options.file.response as any)?.data?.url || options.file.url;
    if (url) {
      formData.headSetting[index].icon = url;
      formData.headSetting[index].fileList = options.fileList;
    }
  }
}

/**
 * Tab内步骤文件上传变化处理 - 与j前端 handleChangeFile() 100%对齐
 */
function handleChangeFile(info: any, tabIndex: number, index: number) {
  let fileListLocal = [...info.fileList];
  fileListLocal = fileListLocal.map((file: any) => {
    if (file.response) {
      file.url = file.response.data.url;
      file.relativeUrl = file.response.data.relativeUrl;
    }
    return file;
  });
  formData.tabSetting[tabIndex].tabList[index].fileList = fileListLocal;
}

// ==================== 列表操作方法（与j前端完全一致） ====================

/**
 * 添加列表项 - 与j前端 copyList() 100%对齐
 */
function copyList(type: string) {
  if (type === 'btn') {
    formData.headSetting.push(initListData());
  } else if (type === 'tab') {
    formData.tabSetting.push(initTabData());
  } else if (type === 'right') {
    formData.rightSetting.push(initRightData());
  }
}

/**
 * 添加Tab内步骤 - 与j前端 copyTabList() 100%对齐
 */
function copyTabList(index: number) {
  const obj: TabListItem = {
    title: '',
    content: '',
    fileList: []
  };
  formData.tabSetting[index].tabList.push(obj);
}

/**
 * 删除Tab内步骤 - 与j前端 removeTabList() 100%对齐
 */
function removeTabList(index: number, idx: number) {
  formData.tabSetting[index].tabList.splice(idx, 1);
}

/**
 * 添加右区按钮 - 与j前端 copybtnList() 100%对齐
 */
function copybtnList(index: number) {
  const obj: BtnItem = {
    btnName: ''
  };
  formData.rightSetting[index].btnList.push(obj);
}

/**
 * 删除右区按钮 - 与j前端 removebtnList() 100%对齐
 */
function removebtnList(index: number, idx: number) {
  formData.rightSetting[index].btnList.splice(idx, 1);
}

/**
 * 删除列表项 - 与j前端 removeList() 100%对齐
 */
function removeList(index: number, type: string) {
  if (type === 'btn') {
    formData.headSetting.splice(index, 1);
  } else if (type === 'tab') {
    formData.tabSetting.splice(index, 1);
  } else if (type === 'right') {
    formData.rightSetting.splice(index, 1);
  }
}

// ==================== 监听器 ====================

/** 监听 visible 变化，每次打开都强制重新加载数据 */
watch(
  () => props.visible,
  (newVal, oldVal) => {
    // 每次打开弹窗（从 false 变为 true）都重新加载数据
    if (newVal && props.definitionId) {
      //console.log('[GuideConfig] Modal opened, loading data for:', props.definitionId);
      // 强制重置数据后再加载
      resetFormData(props.definitionId);
      loadData(props.definitionId);
    }
  }
);

/** 监听 definitionId 变化 */
watch(
  () => props.definitionId,
  (newVal) => {
    // 如果弹窗已经打开，definitionId 变化时重新加载
    if (newVal && props.visible) {
      //console.log('[GuideConfig] definitionId changed to:', newVal);
      resetFormData(newVal);
      loadData(newVal);
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="internalVisible"
    preset="card"
    title="引导设置"
    class="guide-config-modal"
    :style="{ width: '1100px', maxHeight: '80vh' }"
    :bordered="false"
    :closable="true"
    :mask-closable="false"
  >
    <template #header-extra>
      <NSpace>
        <NButton type="primary" :loading="saving" @click="handleSubmit">保存</NButton>
        <NButton @click="handleCancel">取消</NButton>
      </NSpace>
    </template>
    <div class="guide-config-content">
      <NTabs
        type="line"
        v-model:value="tabKey"
      >
        <!-- Tab 1: 头部设置 -->
        <NTabPane name="1" tab="头部设置">
          <div class="tab-content">
            <!-- 综合设置 - 与j前端完全一致 -->
            <NFormItem label="综合设置" :show-feedback="false" class="form-item-row">
              <div class="comprehensive-settings">
                <!-- 引导新建复选框 - 与j前端完全一致 -->
                <NCheckbox
                  :checked="Number(formData.bootCreateStatus) === 1"
                  @update:checked="(val) => { formData.bootCreateStatus = val ? 1 : 0; }"
                  style="margin-right: 10px"
                />
                <div style="display: flex; align-items: center; margin-right: 20px">
                  <span style="color: #ee0a24; margin-right: 2px">*</span>
                  <NInput
                    v-model:value="formData.bootCreateValue"
                    placeholder="引导新建"
                    style="width: 150px"
                  />
                </div>

                <!-- 选择样式 -->
                <span class="label-text">选择样式：</span>
                <NSelect
                  v-model:value="formData.css"
                  :options="[
                    { label: '样式1', value: '1' },
                    { label: '样式2', value: '2' },
                    { label: '样式3', value: '3' }
                  ]"
                  style="width: 120px; margin-right: 10px"
                  placeholder="选择样式"
                />

                <!-- Tab样式 -->
                <span class="label-text">tab样式：</span>
                <NSelect
                  v-model:value="formData.tabCss"
                  :options="[
                    { label: '横', value: '1' },
                    { label: '竖', value: '2' }
                  ]"
                  style="width: 100px; margin-right: 20px"
                  placeholder="选择样式"
                />

                <!-- 传统新建复选框 -->
                <NCheckbox
                  :checked="Number(formData.traditionCreateStatus) === 1"
                  @update:checked="(val) => { formData.traditionCreateStatus = val ? 1 : 0; }"
                  style="margin-right: 10px"
                />
                <div style="display: flex; align-items: center">
                  <span style="color: #ee0a24; margin-right: 2px">*</span>
                  <NInput
                    v-model:value="formData.traditionCreateValue"
                    placeholder="传统新建"
                    style="width: 150px"
                  />
                </div>
              </div>
            </NFormItem>

            <!-- 头部设置 - 与j前端完全一致 -->
            <NFormItem label="头部设置" :show-feedback="false" class="form-item-row">
              <div v-for="(item, index) in formData.headSetting" :key="index" class="tab-set">
                <!-- 按钮名称 -->
                <div class="head-item">
                  <span style="color: #ee0a24; margin-right: 4px">*</span>
                  <NInput
                    v-model:value="item.title"
                    placeholder="按钮名称"
                    style="width: 200px; margin-right: 5px"
                  />

                  <!-- 添加按钮（仅第一个显示） -->
                  <NIcon
                    v-if="index === 0"
                    :size="20"
                    class="circle"
                    @click="copyList('btn')"
                   aria-hidden="true">
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </NIcon>

                  <!-- 删除按钮 -->
                  <NIcon
                    v-if="formData.headSetting.length > 1" aria-hidden="true"
                    :size="20"
                    class="circle"
                    @click="removeList(index, 'btn')"
                  >
                    <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                  </NIcon>
                </div>

                <!-- 选择图标 -->
                <div class="head-item">
                  <span class="field-label">选择图标：</span>
                  <NUpload
                    v-model:file-list="item.fileList"
                    :action="fileAction"
                    :headers="getUploadHeaders()"
                    :data="uploadData"
                    :max="1"
                    name="upfile"
                    @finish="(options: any) => handleHeadIconUploadDone(options, index)"
                    @error="(options: any) => console.error('[Upload error]', options)"
                  >
                    <NButton size="small">点击上传</NButton>
                  </NUpload>
                </div>
              </div>
            </NFormItem>

            <!-- 标题 -->
            <NFormItem label="标题" :show-feedback="false" class="form-item-row">
              <span style="color: #ee0a24; margin-right: 4px">*</span>
              <NInput
                v-model:value="formData.title"
                placeholder="标题"
                style="width: 100%"
              />
            </NFormItem>

            <!-- 内容 -->
            <NFormItem label="内容" :show-feedback="false" class="form-item-row">
              <NInput
                v-model:value="formData.content"
                type="textarea"
                :rows="4"
                placeholder="请输入内容"
                style="margin-top: 10px; width: 100%"
              />
            </NFormItem>

            <!-- 上传背景图 -->
            <NFormItem label="上传背景图" :show-feedback="false" class="form-item-row">
              <div class="upload-with-actions">
                <NUpload
                  v-model:file-list="fileList"
                  :action="fileAction"
                  :headers="getUploadHeaders()"
                  :data="uploadData"
                  :max="1"
                  name="upfile"
                  @change="handleBackChange"
                  @remove="handleBackRemove"
                >
                  <NButton>点击上传</NButton>
                </NUpload>
                <NButton
                  v-if="fileList.length > 0"
                  size="small"
                  style="margin-left: 8px"
                  @click="handleClearBackground"
                >
                  清除
                </NButton>
              </div>
            </NFormItem>
          </div>
        </NTabPane>

        <!-- Tab 2: 中间tab设置 -->
        <NTabPane name="2" tab="中间tab设置">
          <div class="tab-content">
            <NFormItem label="中间tab设置" :show-feedback="false" class="form-item-row">
              <div v-for="(tab, tabIndex) in formData.tabSetting" :key="tabIndex" class="tab-set">
                <!-- Tab名称和操作按钮 -->
                <div class="tab-header-row">
                  <NInput
                    v-model:value="tab.tabName"
                    placeholder="请输入tab名"
                    style="width: 200px; margin-right: 5px"
                  />

                  <!-- 添加Tab按钮（仅第一个显示） -->
                  <NIcon
                    v-if="tabIndex === 0"
                    :size="20"
                    class="circle"
                    @click="copyList('tab')"
                   aria-hidden="true">
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </NIcon>

                  <!-- 删除Tab按钮 -->
                  <NIcon
                    v-if="formData.tabSetting.length > 1" aria-hidden="true"
                    :size="20"
                    class="circle"
                    @click="removeList(tabIndex, 'tab')"
                  >
                    <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                  </NIcon>
                </div>

                <!-- Tab内步骤列表 -->
                <div v-for="(stepItem, index) in tab.tabList" :key="index" class="step-item">
                  <!-- 步骤标题 -->
                  <div class="step-header-row">
                    <NInput
                      v-model:value="stepItem.title"
                      placeholder="标题"
                      style="width: 400px; margin-right: 5px"
                    />

                    <!-- 添加步骤按钮（仅第一个显示） -->
                    <NIcon
                      v-if="index === 0"
                      :size="20"
                      class="circle"
                      @click="copyTabList(tabIndex)"
                     aria-hidden="true">
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </NIcon>

                    <!-- 删除步骤按钮 -->
                    <NIcon
                      v-if="tab.tabList.length > 1" aria-hidden="true"
                      :size="20"
                      class="circle"
                      @click="removeTabList(tabIndex, index)"
                    >
                      <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                    </NIcon>
                  </div>

                  <!-- 步骤内容 -->
                  <NInput
                    v-model:value="stepItem.content"
                    type="textarea"
                    :rows="3"
                    placeholder="请输入内容"
                    style="margin-top: 10px; width: 100%"
                  />

                  <!-- 步骤附件上传 -->
                  <div style="margin-top: 10px">
                    <NUpload
                      v-model:file-list="stepItem.fileList"
                      :action="fileAction"
                      :headers="getUploadHeaders()"
                      :data="uploadData"
                      name="upfile"
                      @change="(info: any) => handleChangeFile(info, tabIndex, index)"
                    >
                      <NButton size="small">点击上传</NButton>
                    </NUpload>
                  </div>
                </div>
              </div>
            </NFormItem>
          </div>
        </NTabPane>

        <!-- Tab 3: 右区设置 -->
        <NTabPane name="3" tab="右区设置">
          <div class="tab-content">
            <NFormItem label="右区设置" :show-feedback="false" class="form-item-row">
              <div v-for="(right, rightIndex) in formData.rightSetting" :key="rightIndex" class="tab-set">
                <!-- 标题和操作按钮 -->
                <div class="right-header-row">
                  <NInput
                    v-model:value="right.title"
                    placeholder="请输入标题"
                    style="width: 400px; margin-right: 5px"
                  />

                  <!-- 添加按钮（仅第一个显示） -->
                  <NIcon
                    v-if="rightIndex === 0"
                    :size="20"
                    class="circle"
                    @click="copyList('right')"
                   aria-hidden="true">
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </NIcon>

                  <!-- 删除按钮 -->
                  <NIcon
                    v-if="formData.rightSetting.length > 1" aria-hidden="true"
                    :size="20"
                    class="circle"
                    @click="removeList(rightIndex, 'right')"
                  >
                    <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                  </NIcon>
                </div>

                <!-- 内容 -->
                <NInput
                  v-model:value="right.content"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入内容"
                  style="margin-top: 10px; width: 100%"
                />

                <!-- 按钮设置 -->
                <div
                  v-for="(btn, btnIdx) in right.btnList"
                  :key="btnIdx"
                  class="btn-item"
                >
                  <!-- 按钮文案 -->
                  <NInput
                    v-model:value="btn.btnName"
                    placeholder="按钮文案"
                    style="width: 200px; margin-right: 5px"
                  />

                  <!-- 事件类型 -->
                  <NSelect
                    v-model:value="btn.type"
                    :options="[
                      { label: '启动本业务', value: '1' },
                      { label: '自定义事件', value: '2' }
                    ]"
                    placeholder="请选择事件"
                    style="width: 140px"
                    clearable
                  />

                  <!-- 添加按钮（仅第一个显示） -->
                  <NIcon
                    v-if="btnIdx === 0"
                    :size="20"
                    class="circle"
                    @click="copybtnList(rightIndex)"
                   aria-hidden="true">
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </NIcon>

                  <!-- 删除按钮 -->
                  <NIcon
                    v-if="right.btnList.length > 1" aria-hidden="true"
                    :size="20"
                    class="circle"
                    @click="removebtnList(rightIndex, btnIdx)"
                  >
                    <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                  </NIcon>
                </div>
              </div>
            </NFormItem>
          </div>
        </NTabPane>
      </NTabs>
    </div>
  </NModal>
</template>

<style scoped>
.guide-config-modal :deep(.n-card__content) {
  padding: 15px;
  padding-top: 10px;
  overflow: hidden !important;
}

.guide-config-modal :deep(.n-scrollbar) {
  overflow: hidden;
}

.guide-config-content {
  overflow-x: hidden;
  overflow-y: auto;
  max-height: calc(80vh - 100px);
}

.tab-content {
  padding: 15px 0;
  overflow: visible;
}

/* 与j前端 .ant-form-item 一致 */
.form-item-row {
  margin-bottom: 15px;
  width: 100%;
}

:deep(.n-form-item) {
  margin-bottom: 15px;
}

:deep(.n-form-item-blank) {
  width: 100% !important;
  max-width: 100% !important;
  display: flex !important;
  flex-wrap: wrap;
}

/* 与j前端 .tabSet 一致 */
.tab-set {
  width: 100%;
  border: 1px solid #ccc;
  padding: 20px;
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  max-width: 100%;
}

/* 步骤项 */
.step-item {
  margin-top: 15px;
  padding: 10px;
  border: 1px dashed #ccc;
  width: 100%;
  box-sizing: border-box;
  display: block;
}

/* 按钮项 */
.btn-item {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* 图标按钮（与j前端 .circle 一致） */
.circle {
  cursor: pointer;
  color: #1890ff;
  margin-right: 5px;
}

.circle:hover {
  color: #40a9ff;
}

/* 综合设置布局 */
.comprehensive-settings {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 5px;
}

/* 标签文本 */
.label-text {
  margin-left: 10px;
  color: #666;
}

/* 头部项 - 一行一个 */
.head-item {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  margin-bottom: 12px;
  overflow-x: visible;
}

.guide-config-modal :deep(.n-card__content) {
  padding: 15px;
  padding-top: 10px;
  overflow-x: hidden !important;
  overflow-y: auto !important;
  max-width: 100%;
}

.guide-config-modal :deep(.n-base-scroll) {
  overflow-x: hidden !important;
  overflow-y: auto !important;
}

.head-item > * {
  flex-shrink: 0;
}

.head-item .field-label {
  min-width: 80px;
  color: #666;
  flex-shrink: 0;
}

/* Tab头部行 */
.tab-header-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

/* 步骤头部行 */
.step-header-row {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

/* 右区头部行 */
.right-header-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}
</style>
