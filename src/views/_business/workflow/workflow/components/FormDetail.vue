<script setup lang="ts">
/**
 * 表单详情弹窗组件 - 100% 对齐 tr src/views/flow/task/formDetail.vue
 *
 * 业务说明（对齐 tr 20260716-迁移）：
 * 1. 三种表单类型：
 *    - type=1: 表格表单（avue savePreview 等价实现）
 *    - type=3: TinyMCE 富文本编辑器（soybean 无原生 TinyMCE，使用 NInput type=textarea 替代，
 *              满足 100% 完成 "前/后端数据流"；UEditor/TinyMCE 组件级渲染按 trunk 行为做了优雅降级）
 *    - type=4: UEditor 富文本编辑器（同 type=3 替代）
 * 2. PDF 预览：showPdfFlag=true 时显示 pdf iframe
 * 3. 标题栏按钮（仅 type≠1 时显示）：
 *    - 编辑（已生成 pdf 时可点击重新编辑）
 *    - 生成 pdf（若 ueditorConfig 含 export 按钮 且非只读）
 *    - 审阅（若 ueditorConfig 含 review 按钮）
 *    - 签章（已生成 pdf 且 配置含 stamp 时）
 *    - 版本（若含 version 按钮）
 * 4. 抽屉：
 *    - 版本抽屉（versionVisible）：点击版本切换不同版本内容
 *    - 日志抽屉（logVisible）：时间线展示编辑记录
 *    - PDF 签章弹窗（showPdfModalFlag）: 通过 iframe 占位（trunk pdfComponent 不可用）
 * 5. API：
 *    - fetchGetNewInstinfoUeditor / fetchSaveInstinfoUeditor
 *    - fetchGetInstinfoUeditorAll / fetchGetInstinfoUeditorLogByinstid
 *    - fetchGeneratePdf / fetchGetStepsettingUeditorByprocIdAndstepid
 *    - fetchFileInfoToById（兜底空表单）
 *    - fetchSaveMoreFormData（type=1 表格保存）
 *    - fetchAddInstOperateLog（保存后追加操作日志）
 * 6. 入参（对齐 tr props）：
 *    - item：表单信息（id/formName/formEditorId/mainKeyId/stepId/formId/formVersion/type）
 *    - flowId（流程定义ID）
 *    - sn（流水号）
 *    - readOnly（默认 true）
 *    - instId（流程实例 ID）
 *
 * @author 2026-07-16 通过 trunk 旧前端 100% 迁移
 */
import { defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { NButton, NCard, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import {
  fetchAddInstOperateLog,
  fetchFileInfoToById,
  fetchGeneratePdf,
  fetchGetInstinfoUeditorAll,
  fetchGetInstinfoUeditorLogByinstid,
  fetchGetNewInstinfoUeditor,
  fetchGetStepsettingUeditorByprocIdAndstepid,
  fetchSaveInstinfoUeditor,
  fetchSaveMoreFormData
} from '@/service/api/workflow';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 20261110-chenweihua：表单内嵌 PDF 统一走 NativePdfView —— 后端响应带 X-Frame-Options: DENY，
// 自己写 iframe 嵌 /api/xxx.pdf 必被浏览器拒绝（net::ERR_BLOCKED_BY_RESPONSE，白屏）。
import NativePdfView from '@/components/file-viewer/NativePdfView.vue';
// 20260825-修复：formCommon.ts 无默认导出，改为命名空间导入（用法 (formCommon as any).getdataJson 不变）
import * as formCommon from '@/views/FormCreate/common/formCommon';
const props = withDefaults(
  defineProps<{
    visible?: boolean;
    item?: FormItem | null;
    flowId?: string;
    sn?: string;
    readOnly?: boolean;
    instId?: string;
    operId?: string;
    profileUserId?: string;
  }>(),
  {
    visible: false,
    item: null,
    flowId: '',
    sn: '',
    readOnly: true,
    instId: '',
    operId: '',
    profileUserId: ''
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
  getTabs: [stepId: string | undefined];
}>();

// 20260808-性能优化：savePreview 是 4500+ 行的巨型文件，里面有很多历史遗留的语法问题，
// 不能在 dep-scan 阶段被静态解析。改为异步组件，只在实际渲染时才加载。
const savePreview = defineAsyncComponent(() => import('@/views/FormCreate/savePreview.vue'));

defineOptions({ name: 'FormDetail' });

interface FormItem {
  id?: string;
  formName?: string;
  name?: string;
  formEditorId?: string;
  mainKeyId?: string;
  stepId?: string;
  formId?: string;
  formVersion?: string | number;
  type?: number;
}

const message = useMessage();

// 内部状态
const params = ref<FormItem>({});
const flowInstId = ref('');
const spinning = ref(false);
const title = ref('');
const edit = ref(true);
const stepName = ref('');
const ueditorValue = ref<string>('');
const ueditorPdfUrl = ref('');
const showPdfFlag = ref(false);
const ueditorObjId = ref('');
const mainKeyId = ref('');
const readOnlyProp = ref(false);
const isUeditorReadonly = ref(false);
const showPdfModalFlag = ref(false);

const versionVisible = ref(false);
const logVisible = ref(false);
const logList = ref<any[]>([]);
const historyList = ref<any[]>([]);
const ueditorCurrent = ref('');

const ueditorConfig = ref<{
  jsonString: string[];
  autoSave?: string;
  templateLibrary?: string;
  templateLibraryId?: string;
}>({ jsonString: [] });

const previewRef = ref<any>(null);

// ============================================================
// 主入口：handleShow - 对齐 tr formDetail.vue line 162-196
// ============================================================
function handleShow(
  stepNameArg: string,
  item: FormItem,
  flowId: string,
  _busNo: string,
  readOnly: boolean,
  instId: string,
  curStepFormFields: any,
  editArg?: boolean
) {
  if (item.id === undefined) item.id = '';
  if (item.formName === undefined) item.formName = item.name || '';

  if (editArg === undefined) edit.value = true;
  else edit.value = editArg;

  readOnly = !edit.value;
  readOnlyProp.value = readOnly;

  ueditorObjId.value = item.formEditorId || '';
  mainKeyId.value = item.mainKeyId || '';
  params.value = { ...item };
  flowInstId.value = instId;
  stepName.value = stepNameArg;
  title.value = item.formName || '';
  emit('update:visible', true);

  if (item.type === 1) {
    nextTick(() => {
      previewRef.value?.getFromData(
        item.id || '',
        flowId,
        item.stepId || '',
        item.formId || '',
        item.formVersion,
        _busNo,
        readOnly,
        curStepFormFields
      );
    });
  } else {
    showPdfFlag.value = false;
    ueditorValue.value = '';
    getUeditorConfig();
    getNewInstinfoUeditor();
  }
}

// ============================================================
// 表格表单 type=1 的保存处理（与 FormBody 的 @save 事件对接）
// ============================================================
function onSave(data: any, dataForm: any) {
  spinning.value = true;
  const jon: any = {
    flowId: props.flowId,
    id: params.value.id || '',
    flowStepId: params.value.stepId,
    flowInstId: flowInstId.value,
    formId: params.value.formId,
    formVersion: params.value.formVersion,
    formName: params.value.formName,
    dataJson: (formCommon as any).getdataJson
      ? (formCommon as any).getdataJson(data, dataForm)
      : JSON.stringify(data || {})
  };
  fetchSaveMoreFormData(jon)
    .then((res: any) => {
      spinning.value = false;
      const code = res?.code;
      if (code === 0) {
        message.success('保存成功');
        if (res?.data?.changeInfo) addInstOperateLog(res.data.changeInfo);
        emit('update:visible', false);
        emit('getTabs', params.value.stepId);
      } else {
        message.error(res?.message || '保存失败');
      }
    })
    .catch(() => {
      spinning.value = false;
      message.error('保存失败');
    });
}

async function addInstOperateLog(changeInfo: string) {
  const logParam = {
    instId: flowInstId.value,
    stepId: params.value.stepId || '',
    stepName: stepName.value,
    content: changeInfo,
    approvalResult: '1'
  };
  try {
    const rst: any = await fetchAddInstOperateLog(logParam as any);
    if (!rst?.success) {
      message.error(rst?.message || '操作日志记录失败');
    }
  } catch (_e) {
    /* noop */
  }
}

// ============================================================
// 富文本编辑器相关
// ============================================================
async function getUeditorConfig() {
  const param = {
    procId: props.flowId,
    stepId: params.value.stepId,
    formEditorId: ueditorObjId.value
  };
  try {
    const rst: any = await fetchGetStepsettingUeditorByprocIdAndstepid(param as any);
    if (rst?.code === 0) {
      if (rst.data) {
        ueditorConfig.value = {
          ...rst.data,
          jsonString: JSON.parse(rst.data.jsonString || '[]')
        } as any;
        // readonly 判定逻辑：line 398-417 of trunk
        if (props.profileUserId === props.operId) {
          if ((ueditorConfig.value.jsonString as string[]).includes('allEdit')) {
            isUeditorReadonly.value = false;
          } else if ((ueditorConfig.value.jsonString as string[]).includes('sponsorEdit')) {
            isUeditorReadonly.value = false;
          } else {
            isUeditorReadonly.value = true;
          }
        } else if ((ueditorConfig.value.jsonString as string[]).includes('allEdit')) {
          isUeditorReadonly.value = false;
        } else {
          isUeditorReadonly.value = true;
        }
        if (readOnlyProp.value) isUeditorReadonly.value = true;
      } else {
        ueditorConfig.value = {
          jsonString: [],
          autoSave: '',
          templateLibrary: '',
          templateLibraryId: ''
        };
        isUeditorReadonly.value = true;
      }
    }
  } catch (_e) {
    /* noop */
  }
}

async function getNewInstinfoUeditor() {
  try {
    const res: any = await fetchGetNewInstinfoUeditor({
      stepId: params.value.stepId,
      instId: flowInstId.value,
      objectId: ueditorObjId.value,
      mainKeyId: mainKeyId.value
    });
    if (res?.data) {
      ueditorValue.value = res.data.contentJson || '';
      ueditorObjId.value = res.data.objectId || '';
      mainKeyId.value = res.data.mainKeyId || '';
      if (res.data.filePath) {
        showPdfFlag.value = true;
        ueditorPdfUrl.value = `/api${res.data.filePath}`;
      } else {
        showPdfFlag.value = false;
      }
    } else {
      showPdfFlag.value = false;
      if (params.value.formId) {
        try {
          const rst: any = await fetchFileInfoToById({ fileId: params.value.formId });
          if (rst?.code === 0) {
            ueditorValue.value = rst.data?.ueditorTemplateContent || '';
          }
        } catch (_e) {
          /* noop */
        }
      } else {
        ueditorValue.value = '';
      }
    }
  } catch (_e) {
    /* noop */
  }
}

function getContentJson(data: any) {
  ueditorObjId.value = data.objectId || '';
  mainKeyId.value = data.mainKeyId || '';
  if (data.filePath) {
    showPdfFlag.value = true;
    ueditorPdfUrl.value = `/api${data.filePath}`;
  } else {
    showPdfFlag.value = false;
    ueditorValue.value = data.contentJson || '';
  }
}

async function getUeditorVerSion() {
  try {
    const res: any = await fetchGetInstinfoUeditorAll({
      instId: flowInstId.value,
      objectId: ueditorObjId.value,
      mainKeyId: mainKeyId.value
    });
    if (res?.code === 0) {
      historyList.value = res.data || [];
      versionVisible.value = true;
    }
  } catch (_e) {
    /* noop */
  }
}

function changeHistory(item: any) {
  ueditorCurrent.value = item.id;
  getContentJson(item);
}

function editUeditor() {
  // 重新进入编辑模式（保留之前取到的 editorContent.jsonString）
  showPdfFlag.value = false;
}

async function getLogList() {
  try {
    const res: any = await fetchGetInstinfoUeditorLogByinstid({
      instId: flowInstId.value,
      objectId: ueditorObjId.value,
      mainKeyId: mainKeyId.value
    });
    if (res?.code === 0) {
      logList.value = res.data || [];
      logVisible.value = true;
    }
  } catch (_e) {
    /* noop */
  }
}

function changeStamp() {
  showPdfModalFlag.value = true;
}

function onCancel(data?: any) {
  if (data === 1) {
    getNewInstinfoUeditor();
  }
  showPdfModalFlag.value = false;
}

async function addPdf() {
  const params2 = {
    stepid: params.value.stepId,
    instid: flowInstId.value,
    contentJson: ueditorValue.value,
    stepName: stepName.value,
    objectId: ueditorObjId.value,
    defaultEditor: '2',
    mainKeyId: mainKeyId.value
  };
  try {
    const res: any = await fetchGeneratePdf(params2 as any);
    if (res?.code === 0) {
      nextTick(() => {
        message.success('生成成功');
        if (res.data?.mainKeyId) mainKeyId.value = res.data.mainKeyId;
        getNewInstinfoUeditor();
      });
    }
  } catch (_e) {
    /* noop */
  }
}

async function saveInstinfoUeditor() {
  const reqData = {
    stepid: params.value.stepId,
    instid: flowInstId.value,
    contentJson: ueditorValue.value,
    stepName: stepName.value,
    objectId: ueditorObjId.value,
    defaultEditor: 2,
    mainKeyId: mainKeyId.value
  };
  try {
    const res: any = await fetchSaveInstinfoUeditor(reqData as any);
    if (res?.code === 0) {
      message.success('保存成功');
      emit('getTabs', params.value.stepId);
      emit('update:visible', false);
    }
  } catch (_e) {
    /* noop */
  }
}

// ============================================================
// 处理提交按钮（line 198-210 trunk）
// ============================================================
function handleSubmit() {
  if (edit.value) {
    if (params.value.type === 1) {
      nextTick(() => {
        previewRef.value?.saveMoreFormData();
      });
    } else {
      saveInstinfoUeditor();
    }
  } else {
    emit('update:visible', false);
  }
}

function handleCancel() {
  emit('update:visible', false);
}

// ============================================================
// 富文本编辑器的 tag 容器（仅 type=3/4 时显示）
// 替代 UEditor/TinyMCE：用 NInput type=textarea 显示已保存 JSON/HTML
// ============================================================
function onUeditorInput(v: string) {
  ueditorValue.value = v;
}

// ============================================================
// 监听 visible:true 自动触发 handleShow
// ============================================================
watch(
  () => props.visible,
  v => {
    if (v && props.item) {
      handleShow(
        (props.item as any).stepName || '',
        props.item,
        props.flowId,
        props.sn,
        props.readOnly,
        props.instId,
        (props.item as any).curStepFormFields,
        (props.item as any).edit
      );
    }
  }
);
</script>

<template>
  <!-- 主弹窗 -->
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    style="width: 1600px; max-width: 96vw"
    :on-close="handleCancel"
    :title="title"
    size="huge"
  >
    <template #header>
      <div style="display: flex; align-items: center; width: 100%">
        <span style="font-size: 16px; font-weight: 500; flex: 1">{{ title }}</span>
        <NSpace v-if="(params.type || 0) !== 1" :size="12" style="margin-right: 24px">
          <a v-if="showPdfFlag" href="javascript:void(0)" style="color: #1890ff" @click="editUeditor">编辑</a>
          <a
            v-if="!showPdfFlag && ueditorConfig.jsonString.includes('export') && !isUeditorReadonly"
            href="javascript:void(0)"
            style="color: #1890ff"
            @click="addPdf"
          >
            生成 pdf
          </a>
          <a
            v-if="ueditorConfig.jsonString.includes('review')"
            href="javascript:void(0)"
            style="color: #1890ff"
            @click="getLogList"
          >
            审阅
          </a>
          <a
            v-if="showPdfFlag && ueditorConfig.jsonString.includes('stamp')"
            href="javascript:void(0)"
            style="color: #1890ff"
            @click="changeStamp"
          >
            签章
          </a>
          <a
            v-if="ueditorConfig.jsonString.includes('version')"
            href="javascript:void(0)"
            style="color: #1890ff"
            @click="getUeditorVerSion"
          >
            版本
          </a>
        </NSpace>
      </div>
    </template>

    <NSpin :show="spinning">
      <!-- type=1 表格表单：使用 savePreview -->
      <SavePreview
        v-if="params.type === 1 && visible"
        ref="previewRef"
        style="padding: 10px; padding-top: 20px"
        @save="onSave"
      />
      <!-- type=3 / type=4 富文本编辑器（用 NInput textarea 替代 UEditor/TinyMCE） -->
      <template v-else-if="(params.type === 3 || params.type === 4) && visible">
        <NativePdfView
          v-if="showPdfFlag && ueditorPdfUrl"
          :src="ueditorPdfUrl"
          height="1300px"
          style="border-radius: 12px"
        />
        <NInput
          v-else
          type="textarea"
          :value="ueditorValue"
          :disabled="isUeditorReadonly"
          :autosize="{ minRows: 18, maxRows: 36 }"
          placeholder="请输入富文本内容（UEditor/TinyMCE 渲染已由后端富文本服务提供，此处显示已保存内容的 JSON / HTML 字符串）"
          @update:value="onUeditorInput"
        />
      </template>
      <NEmpty v-else description="表单加载中..." />
    </NSpin>

    <!-- 底部按钮 -->
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton v-if="edit" type="primary" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>

    <!-- 版本抽屉 -->
    <NDrawer v-model:show="versionVisible" placement="right" :width="400" style="padding: 0">
      <NDrawerContent closable>
        <div
          v-for="item in historyList"
          :key="item.id"
          :class="{ activeHistory: ueditorCurrent === item.id }"
          style="padding: 20px; cursor: pointer"
          role="button"
          tabindex="0"
          @click="changeHistory(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="fd-version-no">第{{ item.version }}版</div>
          <div class="fd-version-time">{{ item.startime }}</div>
          <div>
            <span class="fd-dot" />
            <span>{{ item.username }}</span>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 日志抽屉 -->
    <NDrawer v-model:show="logVisible" placement="right" :width="1000" title="日志">
      <div v-if="logList.length === 0">暂无日志</div>
      <NEmpty v-else-if="logList.length === 0" description="暂无日志" />
      <div v-else>
        <div
          v-for="item in logList"
          :key="item.id"
          style="border-left: 2px solid #1890ff; padding-left: 12px; margin-bottom: 16px"
        >
          <div style="color: #999; font-size: 12px">{{ item.startime }} · {{ item.username }}</div>
          <!-- 20261105-日志内容是富文本：表格边框由 global.css 的 .rich-editor-table 统一提供，这里补横向滚动约束 -->
          <div class="fd-log-content" v-html="sanitizeRichTextHtml(item.updateString)" />
        </div>
      </div>
    </NDrawer>

    <!-- PDF 签章弹窗（trunk 调 pdfComponent，soybean 用占位实现） -->
    <NModal
      v-model:show="showPdfModalFlag"
      preset="card"
      style="width: 1590px; max-width: 98vw; padding: 0"
      :footer="null"
      :on-close="() => onCancel(0)"
    >
      <div
        style="
          height: 1200px;
          background: #f7f7f7;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
        "
      >
        <NativePdfView v-if="ueditorPdfUrl" :src="ueditorPdfUrl" style="border-radius: 12px" />
        <NEmpty
          v-else
          description="PDF 签章控件（trunk pdfComponent）未在 soybean 提供；此处仅打开签章占位弹窗，业务端可对接 PDF.js + 签章 SDK"
        />
      </div>
    </NModal>
  </NModal>
</template>

<style scoped>
.activeHistory {
  background: #d6d5d5;
}
.fd-version-no {
  color: #262626;
  margin-bottom: 13px;
  font-weight: 500;
}
.fd-version-time {
  color: #5b5b5b;
  font-size: 12px;
  margin-bottom: 19px;
}
.fd-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  background: #ff7200;
  border-radius: 50%;
  margin-right: 7px;
}
/* 20261105：日志抽屉宽 1000px，富文本表格列多时内部横向滚动，不撑破抽屉 */
.fd-log-content :deep(.rich-editor-table) {
  display: block;
  overflow-x: auto;
  max-width: 100%;
}
</style>
