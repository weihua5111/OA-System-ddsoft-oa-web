<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchGetFlowableInfo, fetchGuideConfigList } from '@/service/api/workflow';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import Top from '../components/Top.vue';
import ProcessLeft from '../components/ProcessLeft.vue';
import type { HeadSetting } from '../types';

/** 流程统计数据 */
interface FlowInfo {
  nowMoth: number;
  nowMothJB: number;
  nowMothYD: number;
  nowMothTH: number;
}

/** 头部按钮项：在 Top 组件契约 HeadSetting（id/title/icon）基础上保留后端额外字段 */
interface HeadSettingItem extends HeadSetting {
  icon?: string;
  fileList?: any[];
  content?: string;
}

/** Tab步骤项 */
interface TabListItem {
  title: string;
  content: string;
  fileList: any[];
}

/** Tab设置项 */
interface TabSettingItem {
  tabName: string;
  tabList: TabListItem[];
}

/** 右区按钮项 */
interface BtnItem {
  btnName: string;
  type?: string;
}

/** 右区设置项 */
interface RightSettingItem {
  title: string;
  content: string;
  btnList: BtnItem[];
}

/** 表单数据 - 与TR完全一致 */
interface FormData {
  id?: string;
  flowId: string;
  bootCreateStatus: number;
  bootCreateValue: string;
  traditionCreateValue: string;
  traditionCreateStatus: number;
  css: string;
  tabCss: string;
  headSetting: HeadSettingItem[];
  tabSetting: TabSettingItem[];
  rightSetting: RightSettingItem[];
  title: string;
  content: string;
  backgroundPicture?: string;
}

type LoadState = 'loading' | 'ready' | 'error';

interface UiErrorState {
  title: string;
  message: string;
  retryable: boolean;
}

const route = useRoute();
const router = useRouter();

/** 表单数据 - 与TR formData 完全一致 */
const formData = reactive<FormData>({
  flowId: '',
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
  content: ''
});

const loadState = ref<LoadState>('loading');
const loadError = ref<UiErrorState>({
  title: '流程应用加载失败',
  message: '请稍后重试',
  retryable: true
});

const flowId = ref<string>('');
const modelid = ref<string>('');

const flowInfo = reactive<FlowInfo>({
  nowMoth: 0,
  nowMothJB: 0,
  nowMothYD: 0,
  nowMothTH: 0
});

function goStart() {
  router.push({ path: '/workflow/workflow/start' });
}

async function retryLoad() {
  await loadPage();
}

function handleBtnClick(btn: BtnItem) {
  if (btn.type === '1') {
    handleStartFlow();
    return;
  }
  router.push({
    path: '/workflow/workflow/start',
    query: modelid.value ? { definitionId: modelid.value } : undefined
  });
}

function handleStartFlow() {
  router.push({
    path: '/workflow/workflow/start',
    query: modelid.value ? { definitionId: modelid.value } : undefined
  });
}

/**
 * 加载引导配置数据 - 与TR getFindByFlow() 100%对齐
 * API返回 BootSettingsVO，headSetting/tabSetting/rightSetting 是JSON字符串
 */
async function getProcessApp(id: string) {
  const res = await fetchGuideConfigList(id);
  if (res) {
    // 直接赋值（与TR一致）
    Object.assign(formData, res);

    // 解析 JSON 字符串（与TR完全一致）
    if (formData.headSetting && typeof formData.headSetting === 'string') {
      formData.headSetting = JSON.parse(formData.headSetting);
    }
    if (formData.tabSetting && typeof formData.tabSetting === 'string') {
      formData.tabSetting = JSON.parse(formData.tabSetting);
    }
    if (formData.rightSetting && typeof formData.rightSetting === 'string') {
      formData.rightSetting = JSON.parse(formData.rightSetting);
    }

    // 确保默认值（与TR一致）
    if (!formData.headSetting || !Array.isArray(formData.headSetting)) {
      formData.headSetting = [];
    }
    if (!formData.tabSetting || !Array.isArray(formData.tabSetting)) {
      formData.tabSetting = [];
    }
    if (!formData.rightSetting || !Array.isArray(formData.rightSetting)) {
      formData.rightSetting = [];
    }
  }
}

/**
 * 加载流程统计信息 - 与TR完全一致
 */
async function loadFlowInfo(dateStr: string = '') {
  try {
    const params = {
      modelId: modelid.value || flowId.value,
      data: dateStr
    };
    const res = await fetchGetFlowableInfo(params);
    const info = res?.data;
    if (info) {
      flowInfo.nowMoth = Number(info.nowMoth || 0);
      flowInfo.nowMothJB = Number(info.nowMothJB || 0);
      flowInfo.nowMothYD = Number(info.nowMothYD || 0);
      flowInfo.nowMothTH = Number(info.nowMothTH || 0);
    }
  } catch {
    // 统计加载失败不影响主流程
  }
}

function handleMonthChange(monthValue: string) {
  loadFlowInfo(monthValue);
}

async function loadPage() {
  loadState.value = 'loading';
  try {
    await getProcessApp(modelid.value || flowId.value);
    await loadFlowInfo();
    loadState.value = 'ready';
  } catch (error: any) {
    loadError.value = {
      title: '流程应用加载失败',
      message: error?.message || '请稍后重试',
      retryable: true
    };
    loadState.value = 'error';
  }
}

onMounted(async () => {
  flowId.value = String(route.query.flowId || route.query.definitionId || '');
  modelid.value = String(route.query.modelid || route.query.definitionId || flowId.value || '');
  await loadPage();
});
</script>

<template>
  <div v-if="loadState === 'loading'" class="process-home-error">流程应用加载中...</div>
  <div v-else-if="loadState === 'error'" class="process-home-error">
    <div class="error-panel">
      <div class="error-title">{{ loadError.title }}</div>
      <div class="error-desc">{{ loadError.message }}</div>
      <div class="error-actions">
        <NButton v-if="loadError.retryable" type="primary" @click="retryLoad">重试</NButton>
        <NButton tertiary @click="goStart">返回发起页</NButton>
      </div>
    </div>
  </div>
  <div v-else class="process-home">
    <Top
      :head-setting="formData.headSetting"
      :form-data="formData"
      :flow-info="flowInfo"
      :modelid="modelid"
      @month-change="handleMonthChange"
    />
    <div class="process-content">
      <div class="process-left">
        <ProcessLeft :tab-setting="formData.tabSetting" :tab-css="formData.tabCss" />
      </div>
      <div class="process-right">
        <div v-for="(item, index) in formData.rightSetting" :key="index" class="right-box">
          <NTabs default-value="1">
            <NTabPane name="1" :tab="item.title">
              <div class="right-box-content" v-html="sanitizeRichTextHtml(item.content)"></div>
              <div class="right-box-btns">
                <NGrid :cols="2" :x-gap="24" :y-gap="10">
                  <NGi v-for="(btn, idx) in item.btnList" :key="idx">
                    <NButton :type="btn.type == '1' ? 'primary' : 'default'" block @click="handleBtnClick(btn)">
                      {{ btn.btnName }}
                    </NButton>
                  </NGi>
                </NGrid>
              </div>
            </NTabPane>
          </NTabs>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.process-home {
  width: 100%;
  min-height: 100%;
}

.process-home-error {
  width: 100%;
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #d03050;
  font-size: 14px;
}

.error-panel {
  max-width: 560px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #f5c2c7;
  border-radius: 10px;
  padding: 20px;
}

.error-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
}

.error-desc {
  margin-bottom: 14px;
}

.error-actions {
  display: flex;
  gap: 10px;
}

.process-content {
  width: 1400px;
  margin: 0 auto;
  display: flex;
  justify-content: center;
}

.process-left {
  margin-left: 18px;
  flex: 1;
}

.process-right {
  width: 320px;
  margin-left: 20px;
}

.right-box {
  background: rgb(var(--container-bg-color));
  margin-top: 18px;
  border-radius: 12px;
  overflow: hidden;

  :deep(.n-tabs-tab) {
    padding: 12px 16px;
    font-size: 16px;
  }

  :deep(.n-tab-pane) {
    padding: 16px;
  }
}

.right-box-content {
  font-size: 14px;
  color: var(--text-1);
  padding: 0 5px;
  height: 120px;
  overflow: auto;
  margin-bottom: 15px;
  line-height: 1.6;
}

.right-box-btns {
  margin-top: 12px;
}
</style>
