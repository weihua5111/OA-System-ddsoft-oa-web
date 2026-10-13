<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import axios from 'axios';
import { ArrowDown, Document } from '@element-plus/icons-vue';
import { getAuthorization } from '@/service/request/shared';
import {
  getFormContent,
  getFormContentByFormId,
  getFormDetails,
  getFormVersionList,
  saveFormDesignInfo
} from '@/service/api/formDesign/formDesign';
// 20261003-chenweihua-物理列映射预览挂件（计划 C1）
import PhysicalColumnPreview from './component/PhysicalColumnPreview.vue';
// 20261013-chenweihua-建表状态轮询 + 提示挂件
import TableSyncNotice from './component/TableSyncNotice.vue';
import { useTableSyncStatus } from './composables/useTableSyncStatus';

const route = useRoute();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const designerRef = ref<any>(null);

// 20261003-chenweihua-当前选中字段的 prop（fc-designer @active 事件，供物理列预览挂件匹配）
const activeField = ref<string | null>(null);

/** 20261003-chenweihua-设计器选中字段变化：rule.field 即表单字段名（物理列按此映射） */
function onDesignerActive(rule: any) {
  activeField.value = rule && rule.field ? String(rule.field) : null;
}

/**
 * 20261013-chenweihua: 建表状态轮询
 *
 * 建表在后端是异步的（线程池 + DDL 不在事务内），
 * 保存接口返回时表可能还没建好。轮询到终态后由 TableSyncNotice 展示结果。
 */
const {
  status: tableSyncStatus,
  detail: tableSyncDetail,
  poll: pollTableSyncStatus,
  stop: stopTableSyncStatus
} = useTableSyncStatus();

/**
 * 20261013-chenweihua: 用户点击「重试同步」
 *
 * 后端没有独立的重试接口 —— 重试的语义就是「重新触发一次建表」，
 * 而建表钩子挂在 saveContent/publish 上。最简单可靠的重试是重新保存：
 * ensurePhysicalTable 是幂等的（表已存在则只同步差异列）。
 */
async function handleRetryTableSync() {
  if (!currentFormIdNum) return;
  try {
    ElMessage.info('正在重新同步物理表…');
    await handleDesignerSave();
  } catch (e: any) {
    ElMessage.error(e?.message || '重新同步失败');
  }
}

/**
 * 20261013-chenweihua: 用户关闭建表提示
 * 只关 UI，不动后端状态 —— 下次保存还会重新提示。
 */
function handleCloseTableSyncNotice() {
  stopTableSyncStatus();
}

/**
 * 存储策略：
 * - 后端是唯一权威。刷新页面 / 首次进入 → 必须从后端 GET formContent。
 * - 本地 localStorage 只缓存「草稿」（用户编辑过程中增加的组件 / 删除的组件等，
 *   防止误关浏览器丢失），点保存成功后清空草稿。
 * - 草稿 key 包含 formId + version，不同表单/版本互不污染。
 */
const STORAGE_PREFIX = 'fc_form_draft_';

function getDraftKey(formIdVal: string, versionVal: number) {
  return `${STORAGE_PREFIX}${formIdVal}_v${versionVal}`;
}

function writeDraft(formIdVal: string, versionVal: number, content: any) {
  try {
    localStorage.setItem(
      getDraftKey(formIdVal, versionVal),
      JSON.stringify({
        ...content,
        _savedAt: Date.now()
      })
    );
  } catch {
    /* 本地草稿写入失败不影响主流程 */
  }
}

function clearDraft(formIdVal: string, versionVal: number) {
  try {
    localStorage.removeItem(getDraftKey(formIdVal, versionVal));
  } catch {
    /* noop */
  }
}

/**
 * 节流写入本地草稿。用户编辑时调用，800ms 内只写一次。
 * 从 designer 内部取最新 rule/options，**仅写本地**，不触发任何后端请求。
 */
let draftTimer: number | null = null;
function scheduleDraftSave() {
  if (draftTimer) {
    window.clearTimeout(draftTimer);
  }
  draftTimer = window.setTimeout(() => {
    draftTimer = null;
    const designer = designerRef.value;
    if (!designer || typeof designer.getJson !== 'function') return;
    try {
      let rule: any[] = [];
      let options: any = {};
      const jsonStr = designer.getJson();
      if (jsonStr) {
        const parsed = JSON.parse(jsonStr);
        rule = parsed.rule || parsed;
      }
      if (designer.getOptionsJson) {
        try {
          options = JSON.parse(designer.getOptionsJson() || '{}');
        } catch {
          options = {};
        }
      }
      if (!formId.value) return;
      writeDraft(formId.value, currentVersion.value, { rule, options });
    } catch {
      /* 取设计器 JSON 失败时忽略 */
    }
  }, 800);
}

// 表单数据
const formId = ref<string>((route.query.formId as string) || (route.query.id as string) || '');
const formName = ref<string>((route.query.formName as string) || '未命名表单');
const isSaved = ref(Boolean(formId.value));
const currentVersion = ref(1);
const versions = ref<{ version: number; createTime?: string }[]>([]);
const saving = ref(false);
const formContent = ref<any>({});
const tableName = ref<string>('');
const formNo = ref<number | null>(null);

// 请求成功判断
function isSuccessResponse(res: any) {
  const code = String(res?.code);
  return code === '200' || code === '0';
}

// 从后端响应中提取版本号，兼容新旧字段
function getResponseVersion(data: any): number {
  return data?.formVersion ?? data?.version ?? 1;
}

function getResponseFormName(data: any): string {
  return data?.formName ?? data?.name ?? '未命名表单';
}

function getResponseFormCode(data: any): string {
  return data?.formCode ?? data?.code ?? '';
}

function getResponseContent(data: any): string {
  return data?.formContent ?? data?.content ?? '{}';
}

// 初始化
onMounted(async () => {
  if (formId.value) {
    // 20260629-陈伟华-先解析 URL 上的 version：默认行为是加载最新版本；
    // 只有显式传 ?version=N 才加载指定版本（用于历史版本预览等场景）
    const versionFromQuery = Number(route.query.version);
    const hasSpecifiedVersion = Number.isFinite(versionFromQuery) && versionFromQuery > 0;
    if (hasSpecifiedVersion) {
      // 指定版本：先设置 currentVersion，避免 loadVersions 把它冲掉
      currentVersion.value = versionFromQuery;
    }
    await loadFormDetail();
    await loadVersions();
    // 加载已保存的表单内容到 fc-designer（关键：页面刷新/初次进入时必须恢复）
    // 强制从后端获取，不使用 localStorage 草稿 —— 后端是唯一权威
    await loadInitialContent(hasSpecifiedVersion ? versionFromQuery : undefined);
  }
});

// 离开页面时（路由切换 / 关闭 tab），把当前 designer 状态写本地草稿
// 防止用户编辑后没点保存就离开，下次进入还能从草稿恢复（草稿优先级低于后端，下次进入依然会被后端覆盖）
onBeforeUnmount(() => {
  if (draftTimer) {
    window.clearTimeout(draftTimer);
    draftTimer = null;
  }
  const designer = designerRef.value;
  if (!designer || !formId.value) return;
  try {
    if (typeof designer.getJson === 'function') {
      const jsonStr = designer.getJson();
      if (jsonStr) {
        const parsed = JSON.parse(jsonStr);
        const rule = parsed.rule || parsed;
        const options = designer.getOptionsJson ? safeParseJson(designer.getOptionsJson(), {}) : {};
        writeDraft(formId.value, currentVersion.value, { rule, options });
      }
    }
  } catch {
    /* noop */
  }
});

function safeParseJson<T>(str: string, fallback: T): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

/**
 * 把后端保存的 formContent 灌回 fc-designer。
 * formContent 形如 { rule: [...], options: {...}, ... }，需拆开分别调用 setRule 和 setOption。
 * 注意：必须在 fc-designer 完成 mount 后调用，用 nextTick + 重试兜底。
 */
async function applyContentToDesigner(content: any) {
  const designer = designerRef.value;
  if (!designer) {
    return;
  }

  // 20260629-陈伟华-关键修复：fc-designer 的菜单/拖拽规则是**异步**注册到 data.dragRuleList 的。
  // 如果在 dragRuleList 还没就绪时调用 setRule(rules)，loadRule 里查不到对应 type 的 config，
  // 所有 rule 都会走 defaultDrag 兜底，生成空配置 → 画布上**什么都显示不出来**（但 setRule 成功，
  // designer.getJson() 也能读出 rule 数组，看起来一切正常）。
  // 因此必须在 dragRuleList 已经有内容之后才灌入，否则继续等待。
  const tryApply = (retries: number) => {
    // 探测 dragRuleList 是否就绪：designer 实例的内部 data
    const dragRuleList = designer.dragRuleList;
    const dragRuleListReady = dragRuleList && typeof dragRuleList === 'object' && Object.keys(dragRuleList).length > 0;

    if (typeof designer.setRule === 'function' && dragRuleListReady) {
      const ruleArr = Array.isArray(content?.rule) ? content.rule : [];
      const optionObj = content?.options || {};
      designer.setRule(ruleArr);
      if (typeof designer.setOption === 'function' && optionObj) {
        designer.setOption(optionObj);
      }
      // 二次 setRule：fc-designer 内部 setRule 同步更新了 dragForm.rule，
      // 但画布的 vuedraggable 需要 nextTick 重新渲染。一次 setRule 在某些边界情况下
      // 不会触发拖拽组件的重新挂载（保存后切版本再切回 V5 会显示空）。
      // 二次 setRule + nextTick 强制 Vue 重新创建 draggable 子组件，让画布视图真正刷新。
      setTimeout(() => {
        if (typeof designer.setRule === 'function') {
          designer.setRule([]);
          nextTick(() => {
            designer.setRule(ruleArr);
          });
        }
      }, 50);
    } else if (retries > 0) {
      // fc-designer 还没完全挂载或 dragRuleList 未注册完，稍后重试
      setTimeout(() => tryApply(retries - 1), 100);
    } else if (typeof designer.setRule === 'function') {
      // 最后兜底：直接 setRule，期望 fc-designer 后续 mount 时自己修复
      designer.setRule(Array.isArray(content?.rule) ? content.rule : []);
    }
  };

  await nextTick();
  tryApply(20); // 最多重试 20 次 × 100ms = 2 秒
}

// 加载初始内容（首次进入 / 刷新页面时调用）
// 20260629-陈伟华-支持 URL 上 ?version=N 指定版本；不传则 currentVersion 已经是最新版（loadVersions 取首条）
async function loadInitialContent(specifiedVersion?: number) {
  try {
    const flatRes: any = await getFormContentByFormId({ formId: Number(formId.value) });
    // request 是 createFlatRequest 创建的，返回值是 { data, error, response } 三元组
    // transform 把 R.data 拆出来放到了 flatRes.data 里
    if (!flatRes || flatRes.error) {
      return;
    }
    const res = flatRes.data;
    if (!res) {
      return;
    }

    // res = { content: "...", version: N }（transform 已把 R.data 拆出来）
    const contentStr = (res as any).content;
    const version = (res as any).version;
    if (typeof version === 'number') {
      currentVersion.value = version;
    }
    if (!contentStr || contentStr === '{}' || contentStr === '') {
      return;
    }
    let content: any;
    try {
      content = JSON.parse(contentStr);
    } catch {
      // 尝试第二层 parse（后端可能做了双重 JSON 编码）
      if (typeof contentStr === 'string' && (contentStr.startsWith('"') || contentStr.startsWith("'"))) {
        try {
          content = JSON.parse(JSON.parse(contentStr));
        } catch {
          return;
        }
      } else {
        return;
      }
    }
    formContent.value = content;
    await applyContentToDesigner(content);
  } catch {
    // 忽略加载异常，保持页面可用
  }
}

// 加载表单详情（获取表名）
async function loadFormDetail() {
  try {
    const flatRes: any = await getFormDetails({ formId: Number(formId.value) });
    if (flatRes && !flatRes.error && flatRes.data) {
      tableName.value = flatRes.data.tableName || '';
      formNo.value = flatRes.data.formNo ?? null;
      formName.value = getResponseFormName(flatRes.data);
    }
  } catch (error) {
    console.error('加载表单详情失败', error);
  }
}

// 加载版本列表
// 20260629-陈伟华-改用 /getFormVersionList（比 /versionHistory 轻量，
// 后端真正从 form_design_content 表查，能返回所有版本号）。
async function loadVersions() {
  if (!formId.value) return;
  try {
    const flatRes: any = await getFormVersionList({ formId: Number(formId.value) });
    // 后端返回 R<List<String>>，transform 后 flatRes = ["5","4","3","2","1"]（倒序）
    // 也兼容老结构 {records:[...]} / {list:[...]} / {data:[...]}
    let list: any[] = [];
    if (Array.isArray(flatRes)) {
      list = flatRes;
    } else if (flatRes && Array.isArray(flatRes.data)) {
      list = flatRes.data;
    } else if (flatRes && Array.isArray(flatRes.records)) {
      list = flatRes.records;
    } else if (flatRes && Array.isArray(flatRes.list)) {
      list = flatRes.list;
    }
    versions.value = list.map((v: any) => {
      const versionNum = typeof v === 'object' ? (v.formVersion ?? v.version ?? v) : Number(v);
      return {
        version: typeof versionNum === 'number' ? versionNum : Number(versionNum),
        createTime: typeof v === 'object' ? (v.createTime ?? null) : null
      };
    });
    if (versions.value.length > 0) {
      // 后端 SQL: ORDER BY form_version DESC → 首条 = 最新版本
      // 仅在 currentVersion 不在版本列表里时回退到首条；URL ?version=N 已设定的值保留。
      if (!versions.value.some(v => v.version === currentVersion.value)) {
        currentVersion.value = versions.value[0].version;
      }
    }
  } catch (error) {
    console.error('加载版本列表失败', error);
  }
}

// 处理保存命令
async function handleSaveCommand(command: 'current' | 'newVersion') {
  saving.value = true;
  try {
    const saveAsNewVersion = command === 'newVersion';
    const changeLog = saveAsNewVersion ? `V${(currentVersion.value || 0) + 1}版本` : undefined;

    // 从设计器获取表单配置
    const designer = designerRef.value;
    let rule: any[] = [];
    let options: any = {};

    // 20260629-陈伟华-关键修复：进入保存前先 await nextTick，等 Vue 把上一次的用户操作
    // （拖拽、删除、改属性等）flush 到 reactive(dragForm.rule) 上。否则 designer.getJson()
    // 读到的可能是上一次的快照，导致保存"看起来成功"但实际存的是旧数据。
    // 该改动让"保存到当前版本"按钮行为与 fc-designer 自带"保存"按钮（走 @save → handleDesignerSave → handleSaveCommand
    // 但 @save 是在 fc-designer 自己的 update 后才 emit 的）保持完全等价。
    await nextTick();

    // fc-designer return { ...toRefs(data), ...methods } → dragForm 是 data 字段
    try {
      if (designer?.getJson) {
        const jsonStr = designer.getJson();
        if (jsonStr) {
          const parsed = JSON.parse(jsonStr);
          // designer.getJson() 返回的是数组的 JSON 字符串（不是 {rule:[...]}）
          rule = Array.isArray(parsed) ? parsed : parsed.rule || [];
        }
        // options 也要读
        if (designer.getOptionsJson) {
          const optionsStr = designer.getOptionsJson();
          if (optionsStr) {
            options = JSON.parse(optionsStr);
          }
        }
      }
    } catch (e) {
      console.error('获取表单配置失败', e);
    }

    // 构建完整配置（注意：不要用 ...formContent.value 展开，否则会把上次保存时的 _savedAt 等
    // 额外字段混进 content，导致后端存进去的 form_content 包含垃圾字段。
    // 20260629-陈伟华-改：直接用 rule+options 构造，不再展开 formContent.value）
    const content = {
      rule,
      options
    };
    const contentJson = JSON.stringify(content);

    // formId 转 Integer（旧版 API 要求 Integer 类型）
    const formIdNum = formId.value ? Number.parseInt(formId.value, 10) : null;

    let currentFormIdNum = formIdNum;

    // 第一步：保存或更新表单基本信息（旧版 API：/admin/formDesign/formSave）
    if (!formIdNum) {
      // 新建场景：调用旧版 formSave 创建表单
      const saveRes = await saveFormDesignInfo({
        formName: formName.value,
        formGroup: '',
        description: ''
      });
      if (saveRes.code !== 200 && saveRes.code !== '200' && saveRes.code !== 0 && saveRes.code !== '0') {
        throw new Error(saveRes.msg || saveRes.message || '创建表单失败');
      }
      const newFormId = saveRes.data;
      if (!newFormId) {
        throw new Error('创建表单返回的 formId 为空');
      }
      currentFormIdNum = Number(newFormId);
      formId.value = String(currentFormIdNum);
      isSaved.value = true;
    } else {
      // 更新场景：调用旧版 formSave 更新表单基本信息
      try {
        await saveFormDesignInfo({
          formId: formIdNum,
          formName: formName.value
        });
      } catch {
        /* 更新表单基本信息失败时继续保存内容 */
      }
    }

    // 第二步：保存表单内容（旧版 API：/admin/formDesign/formContentSave）
    // 期望服务端 data: { version: number } —— 直接用服务端返回的真实版本号
    // 直接调后端：完整 R 对象 {code, msg, data:{version}} 由 transform 返回，
    // 这里从完整 R 里取 data.version
    // 20260629-陈伟华-"保存到当前版本"时也要用真实当前版本号，否则会一直传 1 把已有脏数据覆盖
    const requestedVersion = saveAsNewVersion ? (currentVersion.value || 0) + 1 : currentVersion.value || 1;

    const savePayload = {
      formId: currentFormIdNum,
      formVersion: requestedVersion,
      formContent: contentJson
    };

    const contentR = await axios.post<{
      code: number;
      msg: string;
      data: { version: number };
    }>('/dev-api/admin/formDesign/formContentSave', savePayload, {
      headers: {
        Authorization: getAuthorization() || '',
        clientid: 'e5cd7e4891bf95d1d19206ce24a7b32e',
        'Content-Type': 'application/json'
      }
    });
    const contentRes = contentR.data;
    // 同时同步给 saveFormContentInfo 包装层，让版本号变化可被全局感知（无副作用调用）
    void contentRes;

    const contentSuccess =
      contentRes.code === 200 || contentRes.code === '200' || contentRes.code === 0 || contentRes.code === '0';
    if (contentSuccess) {
      // 优先取服务端返回的实际版本号；缺失时回退到请求版本
      const savedVersion = (contentRes.data && (contentRes.data as any).version) ?? requestedVersion;
      currentVersion.value = savedVersion;
      // 20260629-陈伟华-保存时本地 formContent 已经和后台一致，不再额外同步设计器画布（避免副作用）
      formContent.value = { rule, options };
      isSaved.value = true;
      // 后端是唯一权威：保存成功后清掉本地草稿，避免下次进入时与后端不一致
      clearDraft(String(currentFormIdNum), savedVersion);
      // 加载表单详情，更新 formNo / tableName 等
      await loadFormDetail();
      // 20261013-chenweihua: 启动建表状态轮询
      //
      // 为什么必须轮询而不是只看 tableName：建表是**异步**的（后端
      // ensurePhysicalTableAsync 走线程池），此刻 tableName 要么是空的
      // （首次建表）要么是**上一版本的旧值**（新增版本）。
      // 直接 toast 旧表名会让用户以为新表已建好 —— 这正是原来
      // 「保存成功但表没建起来，用户毫无感知」的根源。
      // ⚠️ 这里刻意不 await：轮询本身要跑最多 60s，await 会把保存按钮
      //   卡在 saving 状态 60s。poll 内部已自带异常吞掉（catch 不抛），
      //   且 composable 内部用代次标记防止竞态，无需调用方 await。
      if (currentFormIdNum) {
        pollTableSyncStatus(String(currentFormIdNum), savedVersion).catch(() => undefined);
      }
      // 20261003-chenweihua-计划 C2：toast 追加物理表名（loadFormDetail 刚刷新 tableName）
      // 🔴 措辞调整：这里不宣称「物理表已建好」，只说「内容已保存」。
      //    建表进度由 TableSyncNotice 组件负责，两者语义不重叠。
      ElMessage.success(
        `${saveAsNewVersion ? `已保存为新版本 V${savedVersion}` : '表单内容保存成功'}${tableName.value ? `（当前物理表：${tableName.value}）` : ''}`
      );
      await loadVersions();
    } else {
      throw new Error(contentRes.msg || contentRes.message || '保存内容失败');
    }
  } catch (error: any) {
    console.error('保存失败', error);
    ElMessage.error(error?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

// 处理版本切换
async function handleVersionChange(version: number) {
  if (!formId.value) return;
  try {
    // 20260629-陈伟华-同步 URL 上的 version 参数，刷新页面也能加载同一版本
    // 不用 vue-router（怕没引入 useRouter），直接改 URL 不触发路由刷新
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('formId', formId.value);
      url.searchParams.set('version', String(version));
      window.history.replaceState({}, '', url.toString());
    } catch {
      /* ignore */
    }
    // FlatResponseData = {data, error, response}；transform 已把 R.data 拆出来
    const flatRes: any = await getFormContent({
      formId: Number(formId.value),
      version
    });
    if (!flatRes || flatRes.error || !flatRes.data) {
      ElMessage.error('加载版本内容失败');
      return;
    }
    const content = JSON.parse(flatRes.data);
    formContent.value = content;
    await applyContentToDesigner(content);
    ElMessage.success(`已切换到 V${version}`);
  } catch (error) {
    console.error('加载版本内容失败', error);
    ElMessage.error('加载版本内容失败');
  }
}

/**
 * 处理设计器保存事件（fc-designer 工具栏自带"保存"按钮 / Ctrl+S 触发）
 * 接收 data.rule 为 JSON 字符串（methods.getJson() 返回值）
 *
 * 20260629-陈伟华-改：内置保存按钮直接调 handleSaveCommand('current') 走真实保存，
 * 这样左侧"未保存"标签在保存成功后能正确变为"已保存"。
 */
function handleDesignerSave(data: { rule: any; options: any }) {
  // data.rule 是 JSON 字符串（数组形式），data.options 是 JSON 字符串（对象形式）
  let parsedRule: any = [];
  let parsedOptions: any = {};
  try {
    if (typeof data.rule === 'string') {
      // 注意：data.rule 本身就是 rule 数组的 JSON 字符串，不是 {rule:[...]}
      const parsed = JSON.parse(data.rule);
      parsedRule = Array.isArray(parsed) ? parsed : parsed.rule || [];
    } else if (Array.isArray(data.rule)) {
      parsedRule = data.rule;
    }
  } catch {
    /* rule 解析失败时保持空数组 */
  }
  try {
    if (typeof data.options === 'string') {
      parsedOptions = JSON.parse(data.options) || {};
    } else if (data.options && typeof data.options === 'object') {
      parsedOptions = data.options;
    }
  } catch {
    /* options 解析失败时保持空对象 */
  }
  // 先把最新 rule/options 同步到内存，再触发真实保存
  formContent.value = {
    rule: parsedRule,
    options: parsedOptions
  };
  // 走下拉按钮的"保存到当前版本"逻辑，真正写后端 + 清草稿 + 把 isSaved 置 true
  handleSaveCommand('current');
}

/**
 * 设计器任意结构变更（增删改字段、排序、粘贴、清空、设备切换等）→ 触发本地草稿保存。
 * 用户编辑过程中增加的 / 删除的组件防丢失用；点保存成功后会清掉本地草稿。
 */
function onDesignerChanged() {
  scheduleDraftSave();
}

// 生成表单编码
function generateFormCode(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9\u4E00-\u9FA5]/g, '')
    .substring(0, 50)
    .toLowerCase();
}

// 格式化日期
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}
</script>

<template>
  <div class="form-designer">
    <!--
 FormCreate 表单设计器
         存储策略：
         - 后端是唯一权威。刷新页面 / 首次进入 → 从后端 GET formContent。
         - localStorage 只缓存「编辑草稿」（防误关浏览器），保存成功后清空。
         - config.exitConfirm=false：关闭 fc-designer 自带的 onbeforeunload 弹窗。 
-->
    <!--
 20260629-陈伟华-注释：
         - exitConfirm=false 关闭 fc-designer 自带的关闭确认弹窗
         - showSaveBtn=false 隐藏内置"保存"按钮（我们有自己的"保存"按钮）
         - showPreviewBtn=true 保留内置"预览"按钮（已通过全局 CSS 全屏化）
         - showInputData=false 隐藏内置"输入数据"开关（跟我们的"预览"功能重叠） 
-->
    <FcDesigner
      ref="designerRef"
      :config="{ exitConfirm: false, showSaveBtn: false, showPreviewBtn: true, showInputData: false }"
      @save="handleDesignerSave"
      @create="onDesignerChanged"
      @copy="onDesignerChanged"
      @delete="onDesignerChanged"
      @drag="onDesignerChanged"
      @clear="onDesignerChanged"
      @copy-rule="onDesignerChanged"
      @paste-rule="onDesignerChanged"
      @sort-up="onDesignerChanged"
      @sort-down="onDesignerChanged"
      @change-field="onDesignerChanged"
      @change-device="onDesignerChanged"
      @active="onDesignerActive"
    >
      <!-- 自定义工具栏按钮（替换 fc-designer 原生工具栏） -->
      <template #handle>
        <div class="custom-toolbar-handle">
          <!--
 20261013-chenweihua-建表状态提示挂件
               放在工具栏最上方：用户点保存后第一眼就要看到「正在新建表」。
               四种状态由组件内部按 status 切换：
                 PENDING/SYNCING → 转圈 +「正在新建物理表…」
                 SUCCESS          → 绿色提示 + 统计
                 FAILED           → 红色提示（含数据安全说明）+「重新同步」
                 NOT_REQUIRED/null→ 不渲染
-->
          <TableSyncNotice
            :status="tableSyncStatus"
            :detail="tableSyncDetail"
            @retry="handleRetryTableSync"
            @close="handleCloseTableSyncNotice"
          />

          <!-- 版本选择器（保存按钮左边） -->
          <!--
 20260629-陈伟华-改：选择哪个版本 → 加载哪个版本的数据。
               只有 1 个版本时也显示，这样用户能直观看到当前版本号。 
-->
          <ElSelect
            v-if="versions.length > 0"
            v-model="currentVersion"
            placeholder="版本"
            size="small"
            class="version-select"
            :disabled="!isSaved"
            @change="handleVersionChange"
          >
            <ElOption v-for="v in versions" :key="v.version" :label="`V${v.version}`" :value="v.version">
              <span style="float: left">V{{ v.version }}</span>
              <span v-if="v.createTime" class="version-date">{{ formatDate(v.createTime) }}</span>
            </ElOption>
          </ElSelect>

          <!-- 表名显示 -->
          <span v-if="tableName" class="table-name" title="数据库表名">
            <ElIcon><Document /></ElIcon>
            {{ tableName }}
          </span>

          <!-- 20261003-chenweihua-物理列映射预览挂件（计划 C1）：选中字段时展示其发布后的物理列 -->
          <PhysicalColumnPreview
            v-if="formId"
            :form-key="`fd_${formId}`"
            :table-name="tableName"
            :active-prop="activeField"
          />

          <!-- 保存按钮（两个直接的按钮，不再用下拉） -->
          <ElButton type="success" size="small" :loading="saving" @click="handleSaveCommand('current')">保存</ElButton>
          <ElButton type="primary" size="small" :loading="saving" @click="handleSaveCommand('newVersion')">
            保存新版本
          </ElButton>

          <!--
 状态标签 - 20260629-陈伟华-移除：isSaved 状态不够准确
               （进入页面即 true，拖入新组件未重置），留着容易误导用户，
               且与内置保存按钮无绑定关系，独立逻辑意义不大。 
-->
        </div>
      </template>
    </FcDesigner>
  </div>
</template>

<style lang="scss" scoped>
.form-designer {
  height: calc(100vh - 120px);
  background: #fff;
}

.custom-toolbar-handle {
  display: flex;
  align-items: center;
  gap: 8px;

  .version-select {
    width: 120px;
    margin-left: 8px;

    .version-date {
      float: right;
      color: #999;
      font-size: 11px;
    }
  }

  .table-name {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    background: #f0f9eb;
    border: 1px solid #e1f3d8;
    border-radius: 4px;
    color: #67c23a;
    font-size: 12px;
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>

<!--
 20260629-陈伟华-全屏预览覆盖样式：fc-designer 自带的预览弹窗宽度写死 80%，
     这里通过非 scoped 的全局样式强制拉满到 100vw × 100vh。
     不影响组件内其他样式。 
-->
<style lang="scss">
.el-dialog._fd-preview-dialog {
  width: 100vw !important;
  max-width: 100vw !important;
  height: 100vh !important;
  max-height: 100vh !important;
  margin: 0 !important;
  top: 0 !important;
  left: 0 !important;
  transform: none !important;
  border-radius: 0 !important;
  background: #fff;

  .el-dialog__body {
    height: calc(100vh - 54px) !important;
    overflow-x: hidden !important; // 20260629-陈伟华-防 wangEditor 工具栏过宽触发横向滚动条
    overflow-y: auto;
  }

  // 20260629-陈伟华-富文本框宽度对齐其他组件：form-create 把每个组件套在 el-col el-col-24 里
  // 应该是满行，但 fcEditor 渲染时富文本宽度超过了下面其他 input 等组件（多出约 100px），
  // 这是 wangEditor 内部把容器宽度撑成了 max-content，导致：
  //   1) 富文本框比同行的 input 偏宽一点，视觉不齐
  //   2) 富文本过宽触发 dialog body 横向滚动条
  //
  // 解法链（从外到内逐层抑制）：
  //   1) dialog body overflow-x: hidden（已加上面）—— 最外层兜底，切掉横向滚动条
  //   2) fc-form-row 是 flex 容器，flex 子项默认 min-width: auto（不能比内容窄），
  //      所有 flex 子项（fc-form-item/col）都要 min-width: 0
  //   3) 富文本容器 max-width: 100% + overflow: hidden —— 内容溢出就藏住，不会溢出到外面
  //   4) 工具栏内部 flex-wrap: wrap —— 按钮超过一行就折行，不横向挤压
  .fc-form-row {
    min-width: 0;
    max-width: 100%;
  }
  .fc-form-row > .fc-form-item,
  .fc-form-row .fc-form-col {
    min-width: 0;
    max-width: 100%;
    flex-shrink: 1;
  }

  .fc-form-item:has([data-we-id^='wangEditor']),
  .fc-form-item:has(.um-editor) {
    min-width: 0;
    max-width: 100%;

    .el-form-item__content {
      width: 100% !important;
      min-width: 0;
      max-width: 100%;
    }

    [data-we-id^='wangEditor'],
    .um-editor {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0;
      overflow: hidden;
    }

    .w-e-bar {
      flex-wrap: wrap !important;
      max-width: 100%;
      overflow-x: hidden !important;
    }
    .w-e-text-container {
      max-width: 100%;
      overflow-x: hidden;
    }
  }
}

/* 20260629-陈伟华-隐藏 fc-designer 自带工具栏的"清空"按钮：
   我们的场景下用户极易误点清空导致画布所有组件消失（草稿虽可恢复但体验差）。
   不动 fc-designer 源码，用全局 CSS 隐藏。 */
.el-header._fc-m-tool ._fc-m-tools-r > .el-popconfirm {
  display: none !important;
}

/* 20260629-陈伟华-加大间距：
   "保存新版本"（在 custom-toolbar-handle 内）和 fc-designer 内置"预览"按钮之间
   默认是 0 间距、视觉上紧贴，看起来像同一组按钮。
   给 custom-toolbar-handle 加 16px 右 margin，让它们之间有明显间隔，
   表明这两组按钮是不同性质的（自定义 vs 内置）。 */
._fc-m-tools-r > .custom-toolbar-handle {
  margin-right: 16px;
}
</style>
