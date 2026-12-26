<script setup lang="ts">
/**
 * 响应内容设置弹窗组件
 * 功能对照j前端 resContentModal.vue 实现
 *
 * 功能清单（完全对齐）：
 * 1. 选择应用 - 调用 AppSelector 组件
 * 2. 选择文章 - 调用 ArticleSelector 组件
 * 3. 选择菜单 - 调用 menuSelector 组件
 * 4. 选择文件 - 调用 FileSelector 组件
 * 5. 相关数据选择 - 调用 dataSelector 组件
 * 6. 新建流程选择 - 调用 flowSelector 组件
 * 7. 富文本编辑
 */
import { ref, watch } from 'vue';
import { NButton, NCard, NFormItem, NGi, NGrid, NInput, NModal, NSpace, NTag, useMessage } from 'naive-ui';
import { fetchGetOssAccessUrl } from '@/service/api/system/personal-setting';
// 20261019-安全整改：CKEditor 5（GPL-2.0+ 双授权 + 两个编辑器内 XSS CVE）→ RichTextEditor（tiptap 3.32.0，MIT）
// 报告编号：SEC-16-04（P1 GPL 授权）/ SEC-12-06（P2 粘贴型 XSS）。
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import FileSelector from '@/views/_business/file-library/file-library/selector/FileSelector.vue';
import dataSelector from '@/views/_business/workflow/workflow/freeflow/dataSelector.vue';
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';
import FlowSelector from '@/views/_business/workflow/workflow/components/FlowSelector.vue';
import menuSelector from '@/views/_common/menu-admin/components/menuSelector.vue';
import ArticleSelector from './components/ArticleSelector.vue';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({ name: 'ResContentModal' });

interface Props {
  show: boolean;
  currentItem?: {
    wordContent?: string;
    menus?: string;
    datas?: string;
    applactions?: string;
    flows?: string;
    articles?: string;
    files?: string;
    meeting?: string;
    functions?: string;
  } | null;
}

interface Emits {
  (e: 'update:show', value: boolean): void;
  (
    e: 'ok',
    appList: Array<{ appName: string; id: string | number; webIcon?: string }>,
    relevantDataList: Array<{ moduleName: string; dataContent: string }>,
    flowList: Array<{ name: string }>,
    fileList: Array<{ fileShowName: string }>,
    menuList: Array<{ name: string }>,
    articleList: Array<{ name: string }>,
    wordContent: string
  ): void;
}

const message = useMessage();

/**
 * 对齐j前端 showModal 方法
 * 外部通过 ref.showModal(data) 调用
 * @param rec 当前编辑项数据
 */
function showModal(rec: any) {
  // 加载富文本内容
  wordContent.value = rec.wordContent || '';

  // 解析菜单列表
  if (rec.menus) {
    try {
      menuList.value = JSON.parse(rec.menus);
    } catch {
      menuList.value = [];
    }
  } else {
    menuList.value = [];
  }

  // 解析相关数据列表
  if (rec.datas) {
    try {
      relevantDataList.value = JSON.parse(rec.datas);
    } catch {
      relevantDataList.value = [];
    }
  } else {
    relevantDataList.value = [];
  }

  // 解析应用列表
  if (rec.applactions) {
    try {
      appList.value = JSON.parse(rec.applactions);
    } catch {
      appList.value = [];
    }
  } else {
    appList.value = [];
  }

  // 解析流程列表
  if (rec.flows) {
    try {
      flowList.value = JSON.parse(rec.flows);
    } catch {
      flowList.value = [];
    }
  } else {
    flowList.value = [];
  }

  // 解析文章列表
  if (rec.articles) {
    try {
      articleList.value = JSON.parse(rec.articles);
    } catch {
      articleList.value = [];
    }
  } else {
    articleList.value = [];
  }

  // 解析文件列表
  if (rec.files) {
    try {
      fileList.value = JSON.parse(rec.files);
    } catch {
      fileList.value = [];
    }
  } else {
    fileList.value = [];
  }

  // 打开弹窗
  emit('update:show', true);
}

// 暴露方法给外部调用
defineExpose({
  showModal
});

// 组件引用

/** 应用选择器引用 */
const appselector = ref();
/** 文章选择器引用 */
const articleselector = ref();
/** 菜单选择器引用 */
const menuSelectorRef = ref();
/** 流程选择器引用 */
const flowSelectorRef = ref();
/** 数据选择器引用 */
const dataSelectorRef = ref();

// 状态定义

/** 文件选择器打开状态 */
const fsFlag = ref(false);

/** 富文本内容 */
const wordContent = ref('');

/** 应用列表 */
const appList = ref<Array<{ appName: string; id: string | number; webIcon?: string }>>([]);

/** 文章列表 */
const articleList = ref<Array<{ name: string }>>([]);

/** 菜单列表 */
const menuList = ref<Array<{ name: string }>>([]);

/** 文件列表 */
const fileList = ref<Array<{ fileShowName: string }>>([]);

/** 相关数据列表 */
const relevantDataList = ref<Array<{ moduleName: string; dataContent: string; urlHerf?: string }>>([]);

/** 流程列表 */
const flowList = ref<Array<{ name: string }>>([]);

// 方法定义 - 完全对齐j前端

/**
 * 重置表单数据
 * 对应j前端重置逻辑
 */
function resetForm() {
  wordContent.value = '';
  appList.value = [];
  articleList.value = [];
  menuList.value = [];
  fileList.value = [];
  relevantDataList.value = [];
  flowList.value = [];
}

/**
 * 打开文件选择器
 * 对应j前端 fsOpen() 方法
 */
function fsOpen() {
  fsFlag.value = true;
}

/**
 * 关闭文件选择器
 * 对应j前端 fsClose() 方法
 */
function fsClose() {
  fsFlag.value = false;
}

/**
 * 确定选择文件
 * 对应j前端 selectedFile(file) 方法
 */
function selectedFile(file: { fileShowName: string }) {
  fileList.value.push(file);
}

/**
 * 移除文件
 * 对应j前端 removeFile(index) 方法
 */
function removeFile(index: number) {
  fileList.value.splice(index, 1);
}

/**
 * 打开应用选择器
 * 对应j前端 getUserApp() 方法
 */
function getUserApp() {
  appselector.value?.show(appList.value);
}

/**
 * 选中应用回调
 * 对应j前端 apptusr(apps) 方法
 */
function apptusr(apps: Array<{ appName: string; id: string | number; webIcon?: string }>) {
  const nameList: string[] = [];
  const arr: Array<{ appName: string; id: string | number; webIcon?: string }> = [];

  for (const i in apps) {
    nameList.push(apps[i].appName);
    arr.push({
      appName: apps[i].appName,
      id: apps[i].id,
      webIcon: apps[i].webIcon
    });
  }

  appList.value = arr;
}

/**
 * 移除应用
 * 对应j前端 removeApp(index) 方法
 */
function removeApp(index: number) {
  appList.value.splice(index, 1);
}

/**
 * 打开数据选择器
 * 对应j前端 getDataList() 方法
 */
function getDataList() {
  dataSelectorRef.value?.showData();
}

/**
 * 选中数据回调 - 业务逻辑完全对齐j前端
 * 对应j前端 selectData(row, obj) 方法
 * 支持业务流程、文件系统等多种模块类型的数据处理
 */
async function selectData(row: any, obj: { module: string; detailUrl?: string; detailArg?: string }) {
  const arr: string[] = [];
  const arrName: string[] = [];

  // 根据模块类型分别处理
  if (obj.module === '业务流程') {
    // 业务流程模块处理 - 构建流程链接
    const link = obj.detailUrl;
    for (const i in row) {
      // 构建完整的流程跳转URL
      row[i].urlHerf = `${link}flowId=${row[i].procid}&stepId=${row[i].stepid}&formId=${row[i].formid}&frmVer=${
        row[i].frmver
      }&instId=${row[i].instid}&taskId=${row[i].taskid}&stepName=${row[i].curstep}&readOnly=true&open=link`;
      arr.push(row[i].urlHerf);
      arrName.push(row[i].name);
    }

    // 将业务流程数据添加到相关数据列表
    for (const j in arr) {
      if (Number(j) < arr.length - 1) {
        // 非最后一项使用换行标签
        relevantDataList.value.push({
          moduleName: '业务流程',
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a></br>`
        });
      } else {
        // 最后一项不使用换行
        relevantDataList.value.push({
          moduleName: '业务流程',
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a>`
        });
      }
    }
  } else if (obj.module === '文件系统') {
    // 文件系统模块：根据 fileId 调用 /system/oss/accessUrl 拼出永久可访问链接
    const requests = (row as any[]).map(async file => {
      const fileId = file.id;
      const fileName = file.name || '文件';
      try {
        const res = await fetchGetOssAccessUrl({ fileId: Number(fileId), accessType: 'permanent' });
        const url = res?.data?.url || `/resource/${fileId}`;
        relevantDataList.value.push({
          moduleName: '文件系统',
          dataContent: `<a href="${url}" target="_blank">${fileName}</a>`
        });
      } catch {
        relevantDataList.value.push({
          moduleName: '文件系统',
          dataContent: `<span>${fileName} (ID: ${fileId})</span>`
        });
      }
    });
    await Promise.all(requests);
  } else {
    // 其他模块处理 - 通用数据模块
    const link = `${obj.detailUrl ?? ''}${obj.detailArg ?? ''}=`;
    for (const i in row) {
      row[i].id = link + row[i].id;
      arr.push(row[i].id);
      arrName.push(row[i].title);
    }

    // 将通用数据添加到相关数据列表
    for (const j in arr) {
      if (Number(j) < arr.length - 1) {
        relevantDataList.value.push({
          moduleName: obj.module,
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a></br>`
        });
      } else {
        relevantDataList.value.push({
          moduleName: obj.module,
          dataContent: `<a href="${arr[j]}" rel="noopener noreferrer" target="_blank">${arrName[j]}</a>`
        });
      }
    }
  }
}

/**
 * 移除相关数据
 * 对应j前端 removeRelevant(index) 方法
 */
function removeRelevant(index: number) {
  relevantDataList.value.splice(index, 1);
}

/**
 * 打开流程选择器
 * 对应j前端 getFlow() 方法
 */
function getFlow() {
  flowSelectorRef.value?.show(flowList.value);
}

/**
 * 选中流程回调
 * 对应j前端 selectFlow(data) 方法
 */
function selectFlow(data: { name?: string } | Array<{ name?: string }>) {
  // FlowSelector 确认时可能回传单条或数组，统一归一化为本地列表形状
  const rows = Array.isArray(data) ? data : [data];
  flowList.value = rows.map(item => ({ name: item.name ?? '' }));
}

/**
 * 移除流程
 * 对应j前端 removeFlow(index) 方法
 */
function removeFlow(index: number) {
  flowList.value.splice(index, 1);
}

/**
 * 打开菜单选择器
 * 对应j前端 getMenu() 方法
 */
function getMenu() {
  menuSelectorRef.value?.show(menuList.value);
}

/**
 * 选中菜单回调
 * 对应j前端 selectMenu(data) 方法
 */
function selectMenu(data: Array<{ name: string }>) {
  menuList.value = data;
}

/**
 * 移除菜单
 * 对应j前端 removeMenu(index) 方法
 */
function removeMenu(index: number) {
  menuList.value.splice(index, 1);
}

/**
 * 打开文章选择器
 * 对应j前端 getArticle() 方法
 */
function getArticle() {
  articleselector.value?.show(articleList.value);
}

/**
 * 选中文章回调
 * 对应j前端 selectArticle(data) 方法
 */
function selectArticle(data: Array<{ name: string }>) {
  articleList.value = data;
}

/**
 * 移除文章
 * 对应j前端 removeArticle(index) 方法
 */
function removeArticle(index: number) {
  articleList.value.splice(index, 1);
}

/**
 * 确认提交
 * 对齐j前端 handleSubmit() 方法
 * j前端使用 $emit('ok', this.appList, this.relevantDataList, this.flowList, this.fileList, this.menuList, this.articleList, this.wordContent)
 * 即传递7个独立的参数，而非一个对象
 * 触发 ok 事件并关闭弹窗
 */
function handleSubmit() {
  // 对齐j前端: $emit('ok', ...) 传递7个独立参数
  emit(
    'ok',
    appList.value,
    relevantDataList.value,
    flowList.value,
    fileList.value,
    menuList.value,
    articleList.value,
    wordContent.value
  );
  emit('update:show', false);
}

/**
 * 取消关闭
 * 对应j前端 handleCancel() 方法
 */
function handleCancel() {
  emit('update:show', false);
}

// 监听器

/**
 * 监听显示状态变化，初始化数据
 * 对应j前端 showModal(rec) 方法中的数据加载逻辑
 */
watch(
  () => props.show,
  newVal => {
    if (newVal && props.currentItem) {
      // 打印日志用于调试

      // 加载富文本内容
      wordContent.value = props.currentItem.wordContent || '';

      // 解析菜单列表
      if (props.currentItem.menus) {
        try {
          menuList.value = JSON.parse(props.currentItem.menus);
        } catch {
          menuList.value = [];
        }
      } else {
        menuList.value = [];
      }

      // 解析相关数据列表
      if (props.currentItem.datas) {
        try {
          relevantDataList.value = JSON.parse(props.currentItem.datas);
        } catch {
          relevantDataList.value = [];
        }
      } else {
        relevantDataList.value = [];
      }

      // 解析应用列表
      if (props.currentItem.applactions) {
        try {
          appList.value = JSON.parse(props.currentItem.applactions);
        } catch {
          appList.value = [];
        }
      } else {
        appList.value = [];
      }

      // 解析流程列表
      if (props.currentItem.flows) {
        try {
          flowList.value = JSON.parse(props.currentItem.flows);
        } catch {
          flowList.value = [];
        }
      } else {
        flowList.value = [];
      }

      // 解析文章列表
      if (props.currentItem.articles) {
        try {
          articleList.value = JSON.parse(props.currentItem.articles);
        } catch {
          articleList.value = [];
        }
      } else {
        articleList.value = [];
      }

      // 解析文件列表
      if (props.currentItem.files) {
        try {
          fileList.value = JSON.parse(props.currentItem.files);
        } catch {
          fileList.value = [];
        }
      } else {
        fileList.value = [];
      }
    } else if (!newVal) {
      resetForm();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="$t('page.personalSetting.resContent.text1')"
    :style="{ width: '1024px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <!-- 对齐j前端布局：使用 NGrid :cols="1" -->
    <NGrid :cols="1" :x-gap="12" :y-gap="12">
      <!-- 选择应用 -->
      <NGi>
        <NFormItem :label="$t('page.personalSetting.carousel.selectApplication')" :show-feedback="false">
          <NButton type="primary" @click="getUserApp">
            {{ $t('page.personalSetting.carousel.selectApplication') }}
          </NButton>
          <div v-if="appList.length > 0" style="margin-top: 8px; margin-left: 16px">
            <div
              v-for="(item, index) in appList"
              :key="index"
              style="display: inline-block; margin-right: 8px; margin-bottom: 8px"
            >
              <span class="titleNowrap" v-html="sanitizeRichTextHtml(item.appName)"></span>
              <a class="deleteIcon" @click="removeApp(index)">
                <NTag type="error" size="small" closable @close="removeApp(index)">×</NTag>
              </a>
            </div>
          </div>
        </NFormItem>
      </NGi>

      <!-- 选择文章 -->
      <NGi>
        <NFormItem :label="$t('page.personalSetting.resContent.text2')" :show-feedback="false">
          <NButton type="primary" @click="getArticle">{{ $t('page.personalSetting.resContent.text7') }}</NButton>
          <div v-if="articleList.length > 0" style="margin-top: 8px; margin-left: 16px">
            <div
              v-for="(item, index) in articleList"
              :key="index"
              style="display: inline-block; margin-right: 8px; margin-bottom: 8px"
            >
              <span class="titleNowrap" v-html="sanitizeRichTextHtml(item.name)"></span>
              <a class="deleteIcon" @click="removeArticle(index)">
                <NTag type="error" size="small" closable @close="removeArticle(index)">×</NTag>
              </a>
            </div>
          </div>
        </NFormItem>
      </NGi>

      <!-- 选择菜单 -->
      <NGi>
        <NFormItem :label="$t('page.personalSetting.marketConfig.selectMenu')" :show-feedback="false">
          <NButton type="primary" @click="getMenu">{{ $t('page.personalSetting.marketConfig.selectMenu') }}</NButton>
          <div v-if="menuList.length > 0" style="margin-top: 8px; margin-left: 16px">
            <div
              v-for="(item, index) in menuList"
              :key="index"
              style="display: inline-block; margin-right: 8px; margin-bottom: 8px"
            >
              <span class="titleNowrap" v-html="sanitizeRichTextHtml(item.name)"></span>
              <a class="deleteIcon" @click="removeMenu(index)">
                <NTag type="error" size="small" closable @close="removeMenu(index)">×</NTag>
              </a>
            </div>
          </div>
        </NFormItem>
      </NGi>

      <!-- 选择文件 -->
      <NGi>
        <NFormItem :label="$t('page.personalSetting.resContent.text3')" :show-feedback="false">
          <NButton type="primary" @click="fsOpen">{{ $t('page.personalSetting.resContent.text8') }}</NButton>
          <div v-if="fileList.length > 0" style="margin-top: 8px; margin-left: 16px">
            <div
              v-for="(item, index) in fileList"
              :key="index"
              style="display: inline-block; margin-right: 8px; margin-bottom: 8px"
            >
              <span class="titleNowrap" v-html="sanitizeRichTextHtml(item.fileShowName)"></span>
              <a class="deleteIcon" @click="removeFile(index)">
                <NTag type="error" size="small" closable @close="removeFile(index)">×</NTag>
              </a>
            </div>
          </div>
        </NFormItem>
      </NGi>

      <!-- 相关数据 -->
      <NGi>
        <NFormItem :label="$t('page.personalSetting.resContent.text4')" :show-feedback="false">
          <NButton type="primary" @click="getDataList">{{ $t('page.personalSetting.resContent.text9') }}</NButton>
          <div v-if="relevantDataList.length > 0" style="margin-top: 8px; margin-left: 16px">
            <div v-for="(item, index) in relevantDataList" :key="index" style="margin-bottom: 8px">
              <NTag type="info">{{ item.moduleName }}</NTag>
              <span
                class="titleNowrap"
                style="padding-bottom: 10px; display: inline-block"
                v-html="sanitizeRichTextHtml(item.dataContent)"
              ></span>
              <a class="deleteIcon" @click="removeRelevant(index)">
                <NTag type="error" size="small" closable @close="removeRelevant(index)">×</NTag>
              </a>
            </div>
          </div>
        </NFormItem>
      </NGi>

      <!-- 新建流程 -->
      <NGi>
        <NFormItem :label="$t('page.personalSetting.resContent.text5')" :show-feedback="false">
          <NButton type="primary" @click="getFlow">{{ $t('page.personalSetting.resContent.text10') }}</NButton>
          <div v-if="flowList.length > 0" style="margin-top: 8px; margin-left: 16px">
            <div
              v-for="(item, index) in flowList"
              :key="index"
              style="display: inline-block; margin-right: 8px; margin-bottom: 8px"
            >
              <span class="titleNowrap" v-html="sanitizeRichTextHtml(item.name)"></span>
              <a class="deleteIcon" @click="removeFlow(index)">
                <NTag type="error" size="small" closable @close="removeFlow(index)">×</NTag>
              </a>
            </div>
          </div>
        </NFormItem>
      </NGi>

      <!-- 富文本内容 - 原 CKEditor 已由 RichTextEditor（tiptap 3.32.0/MIT）替代 -->
      <NGi>
        <RichTextEditor
          v-if="show"
          v-model="wordContent"
          :placeholder="$t('page.personalSetting.resContent.text6')"
          :height="300"
        />
      </NGi>
    </NGrid>

    <!-- 底部按钮 -->
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('page.personalSetting.resContent.text11') }}</NButton>
        <NButton type="primary" @click="handleSubmit">{{ $t('page.personalSetting.resContent.text12') }}</NButton>
      </NSpace>
    </template>

    <!-- 文件选择器组件 -->
    <FileSelector :visible="fsFlag" @selected="selectedFile" @update:visible="fsClose" />

    <!-- 数据选择器组件 -->
    <DataSelector ref="dataSelectorRef" />

    <!-- 应用选择器组件 -->
    <AppSelector :visible="false" @confirm="apptusr" />

    <!-- 流程选择器组件 -->
    <FlowSelector ref="flowSelectorRef" :visible="false" @confirm="selectFlow" />

    <!-- 菜单选择器组件 -->
    <MenuSelector ref="menuSelectorRef" :visible="false" @ok="selectMenu" />

    <!-- 文章选择器组件 -->
    <ArticleSelector :visible="false" @ok="selectArticle" />
  </NModal>
</template>

<style scoped>
/**
 * 标题不换行样式 - 对齐j前端
 * 用于已选项显示
 */
.titleNowrap {
  padding-bottom: 10px;
  display: inline-block;
  color: rgb(24, 144, 255);
}

/**
 * 删除图标样式 - 对齐j前端
 */
.deleteIcon {
  display: inline-block;
  padding-left: 5px;
}
</style>
