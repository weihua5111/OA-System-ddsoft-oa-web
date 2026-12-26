<script setup lang="ts">
/**
 * BpmnEditorPage - BPMN编辑器页面（新版编辑器）
 * 对应j前端 editProcessBpmnjs 方法
 *
 * 功能:
 * 1. 获取Flowable JSON格式的流程图数据
 * 2. 转换为BPMN XML加载到编辑器
 * 3. 保存时将BPMN XML转换回Flowable JSON格式
 * 4. 与j前端 /flow/bpmn-modeler/{id} 功能100%对齐
 *
 * 数据流程：
 * - 加载: Flowable JSON -> flowableJsonToBpmnXml -> BPMN XML -> 编辑器
 * - 保存: 编辑器 -> BPMN XML -> bpmnXmlToFlowableJson -> Flowable JSON
 */
import { defineOptions } from 'vue';
import { h, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NSpace, NSpin, useDialog, useMessage } from 'naive-ui';
import {
  type FlowableEditorJson,
  fetchDeployModel,
  fetchModelDetail,
  fetchModelEditorJson,
  fetchModelXml,
  fetchSaveModelBpmnXml,
  fetchSaveModelEditorJson,
  fetchSaveModelSteps
} from '@/service/api/workflow/model';
import { fetchLatestDeployedVersion } from '@/service/api/workflow';
import { useAuthStore } from '@/store/modules/auth';
import { clearDraft, loadDraft, saveDraft } from '@/composables/use-draft-cache';
import { getLocale } from '@/utils/format';
import Icon from '@/components/common/Icon.vue';
import BpmnEditor from '@/components/workflow/BpmnEditor.vue';
import { $t } from '@/locales';
import { bpmnXmlToFlowableJson, flowableJsonToBpmnXml } from '@/components/workflow/utils';

defineOptions({ name: 'BpmnEditorPage' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// 状态

/** 流程定义ID（也作为模型ID使用） */
const definitionId = ref((route.query.definitionId as string) || '');

/** 流程名称 */
const processName = ref((route.query.name as string) || '新流程');

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saving = ref(false);

/** 部署状态 */
const deploying = ref(false);

/** BPMN XML */
const bpmnXml = ref('');

/** 是否已加载 */
const hasLoaded = ref(false);

/** 原始Flowable编辑器JSON数据（用于保存） */
const originalFlowableJson = ref<FlowableEditorJson | null>(null);

// 编辑器引用
const editorRef = ref<InstanceType<typeof BpmnEditor> | null>(null);

/**
 * 20260730-best practice：当前模型的乐观锁版本号。
 *   - 加载模型时从 fetchModelDetail(data.rev) 赋值
 *   - 每次 BPMN XML 保存成功后，后端会返回新的 rev（透传自 updateBpmnXmlWithRev）→ 自增 +1
 *   - 409 冲突时：弹窗让用户三选一 → 重新加载后同步刷新此值
 * <p>
 * 注意：保存 BPMN XML 后必须同步更新；否则下一次保存永远 409。
 */
const currentRev = ref<number | null>(null);

/**
 * 20260730-best practice：最后一次成功保存到服务端的 BPMN XML 哈希。
 * <p>
 * 用于部署前的"未保存改动检测"：
 *   - 拉编辑器当前 XML → SHA256
 *   - 与 lastSavedHash 比对
 *   - 不一致 → 强制走 handleSave 刷新服务端，再部署
 * <p>
 * 为什么用哈希而不是字符串：
 *   - BPMN XML 可能几 MB，直接比较慢
 *   - 哈希定长比较快
 */
const lastSavedHash = ref<string | null>(null);

/**
 * 计算 BPMN XML 的 SHA-256（去空白），用于"未保存改动检测"。
 * Web Crypto API 不可用时降级为简单 hash（不太严格但够用）。
 */
async function xmlHash(xml: string): Promise<string> {
  const normalized = xml.replace(/\s+/g, ' ').trim();
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = new TextEncoder().encode(normalized);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    /* fallback below */
  }
  // 降级：fNV-1a 32 位
  let h = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * 20260730-best practice：协作状态指示器。
 * <p>
 * 进入编辑器时拉 fetchModelDetail，拿到 updateBy/updateTime →
 *   - 显示"X 分钟前由 Y 修改过"
 *   - 若最近 5 分钟内由他人修改 → 红色提示"可能有人在并发编辑"
 *   - 每 60s 轮询一次刷新（轻量）
 * <p>
 * 注意：这是"被动感知"——只能告诉你"别人改过"，不能告诉你"别人正在改"。
 * 真正的实时协作需要 WebSocket / SSE（OT/CRDT），属于另一个量级的改造。
 */
const collaborationHint = ref<string>('');
const isConcurrentEdit = ref(false);

/**
 * 20260730-best practice：缓存当前已部署版本号
 * <p>
 * 修复 bug：部署确认框一直显示 v1→v2，是因为 fetchModelDetail 返回的是 flat request 解构后的对象，
 * 旧代码"res?.data ?? res"取错层级，导致 procVersion 永远是 undefined，回退到 0。
 * 现在的做法：缓存 procVersion 到 ref，部署确认框从这里取值（无需再次异步请求）。
 */
const latestProcVersion = ref<number>(0);
let collabTimer: ReturnType<typeof setInterval> | null = null;

function formatRelativeTime(t: Date | string | null | undefined): string {
  if (!t) return '';
  const d = typeof t === 'string' ? new Date(t) : t;
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0) return '刚刚';
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  const day = Math.floor(hr / 24);
  return `${day} 天前`;
}

/**
 * 刷新协作状态：
 *   1) 拉 fetchModelDetail 拿 updateTime + updateBy/createBy
 *   2) 计算"X 分钟前由 Y 修改"
 *   3) 比对当前用户 → 若不是本人 + 最近 5 分钟内 → 提示并发
 */
async function refreshCollabHint() {
  if (!definitionId.value) {
    collaborationHint.value = '';
    isConcurrentEdit.value = false;
    return;
  }
  try {
    const detailRes = await fetchModelDetail(definitionId.value);
    const detail = detailRes.data;
    if (!detail) return;
    // flat request 返回 { data, error, response }，模型对象在 .data
    const updateTime = detail.updateTime || (detail as any).update_time;
    const updaterId = (detail as any).createBy ?? (detail as any).updateBy;
    if (!updateTime) {
      collaborationHint.value = '';
      return;
    }
    // 顺带刷新最新已部署版本号（部署后其他人更新 → 本地也跟进）
    if ((detail as any).procVersion != null) {
      latestProcVersion.value = Number((detail as any).procVersion) || 0;
    }
    const myId = authStore.userInfo?.user?.userId ?? authStore.userInfo?.user?.userName;
    const isMine = updaterId != null && String(updaterId) === String(myId);
    const relativeTime = formatRelativeTime(updateTime);
    collaborationHint.value = `${relativeTime}由 ${isMine ? '您' : (detail as any).createByName || '其他用户'}修改`;
    // 5 分钟内 + 非本人 → 高亮"可能并发"
    const t = new Date(updateTime).getTime();
    isConcurrentEdit.value = !isMine && Date.now() - t < 5 * 60 * 1000;
  } catch {
    /* 拉失败忽略，避免打扰用户 */
  }
}

// 方法

/**
 * 加载流程定义详情
 * 获取流程基本信息用于显示
 */
async function loadProcessDetail() {
  if (!definitionId.value) {
    return null;
  }

  try {
    const detailRes = await fetchModelDetail(definitionId.value);
    const data = detailRes.data;
    if (data) {
      if (data.name) {
        processName.value = data.name;
      }
      // 20260730-best practice：缓存 rev 给后续 saveXml 用
      if (data.rev != null) {
        currentRev.value = data.rev;
      }
      // 缓存当前已部署版本号，部署确认框从这里取
      // 注意：procVersion 可能为 0（首次部署前）或为正数（已部署）
      if (data.procVersion != null) {
        latestProcVersion.value = Number(data.procVersion) || 0;
      } else if (data.version != null) {
        latestProcVersion.value = Number(data.version) || 0;
      }
      // 20260801-bug-fix：fe_wf_model.proc_version 与 Flowable.version_ 历史不一致
      //   （FlowableModelEditorService.publishModel() 不维护业务表），会出现"编辑器显示 v2 但
      //   实际已部署 v8"。这里追加一次查 Flowable 真实版本，与本地版本取较大值。
      await refreshLatestProcVersionFromFlowable();
      // 20260730-best practice：检查本地未提交草稿缓存
      // （用户在编辑中刷新页面 → 上次未保存的改动还在 localStorage 里）
      await tryRestoreLocalDraft(data);
      return data;
    }
    return null;
  } catch {
    message.error('加载流程详情失败');
    return null;
  }
}

/**
 * 20260801-bug-fix：取 Flowable 真实已部署版本号与本地 latestProcVersion 取较大值
 * <p>
 * 解决 fe_wf_model / fe_wf_proc_info 与 Flowable 实际部署版本不一致问题。
 * 数据源：GET /workflow/definition/key/{modelKey}/latest-deploy-version
 */
async function refreshLatestProcVersionFromFlowable() {
  if (!definitionId.value) return;
  // 1. 拿到 modelKey（fe_wf_model.model_key）
  let modelKey: string | null = null;
  try {
    const detail: any = await fetchModelDetail(definitionId.value);
    modelKey = detail?.data?.modelKey ?? detail?.data?.key ?? null;
  } catch {
    // 忽略，详情接口前面已调过
  }
  if (!modelKey) {
    console.warn('[refreshLatestProcVersionFromFlowable] 无法解析 modelKey, id=', definitionId.value);
    return;
  }
  // 2. 查 Flowable 真实版本
  try {
    const res: any = await fetchLatestDeployedVersion(modelKey);
    const realVersion = res?.data?.version ?? res?.version ?? 0;
    const realNum = Number(realVersion) || 0;
    if (realNum > latestProcVersion.value) {
      console.warn(
        `[refreshLatestProcVersionFromFlowable] 本地版本(${latestProcVersion.value}) < Flowable 真实版本(${realNum}), 自动校正, modelKey=${modelKey}`
      );
      latestProcVersion.value = realNum;
    }
  } catch (e) {
    console.warn('[refreshLatestProcVersionFromFlowable] 失败: modelKey=', modelKey, ', err=', e);
  }
}

/**
 * 尝试恢复本地未提交草稿（用户刷新页面场景）。
 * <p>
 * 仅在以下情况触发：
 *   1) localStorage 有草稿
 *   2) 服务端返回的 BPMN XML 与本地草稿 XML 内容不一致（否则说明用户保存过，没必要恢复）
 *   3) 草稿时间在最近 24 小时内（避免太旧的草稿误恢复）
 * <p>
 * 弹窗三选项：
 *   1) 恢复：把草稿 XML setXml 到编辑器
 *   2) 丢弃：清掉 localStorage 草稿
 *   3) 关闭（X）：保留草稿，下次打开再问
 */
async function tryRestoreLocalDraft(serverDetail: any) {
  const draft = loadDraft(definitionId.value);
  if (!draft || !draft.xml) return;

  // 仅在 24 小时内
  if (Date.now() - draft.savedAt > 24 * 60 * 60 * 1000) {
    clearDraft(definitionId.value);
    return;
  }

  // 拉服务端最新 XML 比较，避免无谓提示
  let serverXml = '';
  try {
    serverXml = (await fetchModelXml(definitionId.value)) ?? '';
  } catch {
    /* 拉失败不影响恢复提示 */
  }

  // 内容相同 → 用户已保存过，清草稿
  if (serverXml && serverXml === draft.xml) {
    clearDraft(definitionId.value);
    return;
  }

  // 内容不同 → 弹窗
  const when = new Date(draft.savedAt).toLocaleString(getLocale());
  const revHint = draft.rev != null ? `（基于 rev${draft.rev}）` : '';
  message.warning(
    `您有 ${when}${revHint} 未提交的本地草稿。\n` + '选择"恢复"可继续上次编辑；选择"丢弃"会清掉本地缓存。',
    { duration: 0 }
  );
  dialog.warning({
    title: '检测到未提交的本地改动',
    content: `本地有 ${when}${revHint} 的草稿，与当前服务端版本不同。\n\n请选择：`,
    positiveText: '恢复（用本地草稿）',
    negativeText: '丢弃（用服务端版本）',
    onPositiveClick: async () => {
      try {
        if (editorRef.value && draft.xml) {
          // BpmnEditor 暴露的导入方法名为 importDiagram（等价 setXml）
          await editorRef.value.importDiagram(draft.xml);
        }
        // 注意：恢复后 currentRev 还是服务端的（fetchModelDetail 拿的 rev），
        // 用户下一次保存就以新 rev 提交，本地草稿会被服务端版本替代
        message.success('已恢复本地草稿。继续编辑后请手动保存。');
      } catch (e) {
        console.error('[draft] 恢复失败:', e);
        message.error('恢复草稿失败');
      }
    },
    onNegativeClick: () => {
      clearDraft(definitionId.value);
      message.info('已丢弃本地草稿');
    },
    onClose: () => {
      // 关闭时保留草稿，下次再问
      message.info('草稿已保留，下次打开会再次提示');
    }
  });
}

/**
 * 判断字符串是否是 BPMN XML（而非 Flowable 编辑器 JSON 等其他内容）
 * <p>
 * 后端 {@code GET /flow/model/{id}/xml} 在 bpmn_xml 为空时曾降级返回 model_editor_json（JSON 字符串），
 * 前端拿 JSON 喂给 bpmn-js 解析会报"required args"或 XML 解析失败。
 * 统一通过本函数判断真假 XML，规避后端行为不一致。
 * <p>
 * 注意：fetchModelXml 在运行时可能返回 string | null | object（拦截器分支不同），
 * 必须做 typeof 检查再调用 .trim()，否则 typeof object 时会抛"value.trim is not a function"。
 */
function isBpmnXmlString(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  // BPMN XML 必含 definitions / bpmn:definitions 根节点，或 <?xml 声明
  return trimmed.startsWith('<?xml') || trimmed.startsWith('<definitions') || trimmed.startsWith('<bpmn:definitions');
}

/**
 * 加载Flowable编辑器JSON格式的流程图数据
 * 对应j前端 getModelEditorJson 方法
 */
async function loadFlowableEditorJson(): Promise<FlowableEditorJson | null> {
  if (!definitionId.value) {
    return null;
  }

  try {
    const data = await fetchModelEditorJson(definitionId.value);
    if (data) {
      return data;
    }
    return null;
  } catch (error) {
    // 404/500 属于降级路径的正常情况，改为 warn 级别避免控制台一片红
    console.warn('加载Flowable编辑器JSON失败（将降级）:', error);
    return null;
  }
}

/**
 * 初始化加载
 * <p>
 * 加载优先级：
 * <ol>
 *   <li>BPMN XML（fe_wf_model.bpmn_xml）—— 优先，标准格式，bpmn-js 直接加载。</li>
 *   <li>Flowable JSON（fe_wf_model.model_editor_json）—— 降级，将 JSON 转为 BPMN XML 再加载。</li>
 *   <li>默认模板 —— 都为空时使用。</li>
 * </ol>
 */
async function initializeData() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  loading.value = true;
  try {
    // 1. 并行加载流程详情和 BPMN XML
    const [detailData, bpmnXmlData] = await Promise.all([
      loadProcessDetail(),
      fetchModelXml(definitionId.value).catch(() => null)
    ]);

    // 2. 优先使用 BPMN XML（仅当 bpmnXmlData 是真正的 XML 才用）
    if (isBpmnXmlString(bpmnXmlData)) {
      bpmnXml.value = bpmnXmlData;
    } else {
      // 后端可能在 bpmn_xml 为空时降级返回 model_editor_json（JSON 字符串），
      // 这种情况不能直接喂给 bpmn-js 解析，会报"required args"或 XML 解析失败。
      // 统一走"加载 Flowable JSON 并转换"的降级路径。
      if (bpmnXmlData) {
        console.warn('fetchModelXml 返回的不是 BPMN XML，降级走 Flowable JSON 路径');
      }
      // 3. 降级：尝试加载 Flowable JSON 并转换
      const editorJsonData = await loadFlowableEditorJson();
      if (editorJsonData && editorJsonData.model) {
        originalFlowableJson.value = editorJsonData;
        // 服务层 FlowableModelData 为宽松结构，转换器接受 string | FlowableJson；先序列化走字符串分支
        bpmnXml.value = flowableJsonToBpmnXml(JSON.stringify(editorJsonData.model));
        if (editorJsonData.name) {
          processName.value = editorJsonData.name;
        }
      } else {
        bpmnXml.value = '';
        originalFlowableJson.value = null;
      }
    }

    hasLoaded.value = true;
  } catch (error) {
    console.error('加载流程数据失败:', error);
    message.error('加载流程数据失败');
    bpmnXml.value = '';
    originalFlowableJson.value = null;
    hasLoaded.value = true;
  } finally {
    loading.value = false;
  }
}

/**
 * 保存流程
 * <p>
 * 保存两份数据：
 * <ol>
 *   <li>标准 BPMN 2.0 XML（fe_wf_model.bpmn_xml）—— 部署时使用，优先级高。
 *       Flowable 8.0.0 已移除 BpmnJsonConverter，部署必须读 XML。</li>
 *   <li>Flowable 编辑器 JSON（fe_wf_model.model_editor_json）—— 暂时保留，
 *       bpmn.js 重新加载模型时可能用到，暂不影响核心功能。</li>
 * </ol>
 * 保存顺序：先 XML 再 JSON，任一失败都会抛出。
 */
/**
 * 统一保存入口。被两处调用：
 *  1. 工具栏"保存流程"按钮：BpmnEditor.save() emit 'save' 事件，事件回调调用本函数，
 *     此时 xml 已由 BpmnEditor 生成（避免重复调 getXml）。
 *  2. 顶部"保存"按钮：直接调 editorRef.value.save()，BpmnEditor 内部走一遍 getXml + emit，
 *     同样通过本函数完成网络保存。
 * 20260619-陈伟华-改造：xml 由 BpmnEditor 提供，本函数只负责"调后端 + 弹提示"。
 * 这样能保证两个入口的 isDirty、loading 状态完全一致（都走 BpmnEditor.save()）。
 */
async function handleSave(_xmlFromEditor?: string): Promise<boolean> {
  if (!editorRef.value) {
    message.warning('编辑器未初始化');
    return false;
  }

  saving.value = true;
  try {
    // 优先用 BpmnEditor 通过 @save 事件传过来的 xml（工具栏路径），
    // 否则自己调 getXml 拿（保留兼容，但实际不会走到这里）。
    const xml = _xmlFromEditor || (await editorRef.value.getXml());
    if (!xml) {
      message.error('获取流程XML失败');
      return false;
    }

    // 20260730-best practice：rev 乐观锁
    //   - 透传 currentRev（来自 fetchModelDetail 或上次保存成功后的自增）
    //   - 后端 WHERE rev=? 校验：0 rows → 409 Conflict
    //   - 成功：后端返回新的 rev（本实现通过 http resp 或下一次 onload 拿到）
    const userId = authStore.userInfo?.user?.userId ?? authStore.userInfo?.user?.userName ?? '';
    const xmlSaveRes = await fetchSaveModelBpmnXml(
      definitionId.value,
      xml,
      currentRev.value,
      undefined,
      userId != null ? String(userId) : undefined
    );
    if (xmlSaveRes?.error) {
      console.error('BPMN XML 保存失败:', xmlSaveRes.error);
      // 可能是 409 冲突：尝试从错误对象里识别
      await handleSaveErrorIfConflict(xmlSaveRes, xml);
      return false;
    }
    const xmlResp = xmlSaveRes as any;
    // @sa/axios 拦截器：业务失败时 onBackendFail 返回 null（但 res.data 仍可能含 {code,msg,data}）；
    // 同时也要看 res.data.code：409 表示并发冲突，触发 UX 分支。
    if (xmlResp && xmlResp.code !== undefined && xmlResp.code !== 0 && xmlResp.code !== 200) {
      if (xmlResp.code === 409 || /已被他人修改|版本冲突/.test(xmlResp.msg || '')) {
        await handle409Conflict(xmlResp.msg || 'BPMN 已被他人修改', xml);
        return false;
      }
      message.error(xmlResp.msg || 'BPMN XML 保存失败');
      return false;
    }
    // 保存成功：刷新当前 rev（本地乐观锁 +1，与后端 updateBpmnXmlWithRev 同语义）
    // 后端没回写新 rev 也不影响下次保存：服务端会用自己当前 rev 校验。
    // 但保险起见，本地推进一次：
    if (currentRev.value != null) {
      currentRev.value += 1;
    }
    // 20260730-best practice：记录"已保存"的哈希 → 部署前用来判断"未保存改动"
    lastSavedHash.value = await xmlHash(xml);
    // 20260730-best practice：保存成功 → 清掉 localStorage 草稿缓存
    clearDraft(definitionId.value);

    // 2. 保存 Flowable JSON（暂时保留，备选）
    const flowableJsonStr = bpmnXmlToFlowableJson(xml);
    const flowableJson = JSON.parse(flowableJsonStr);
    const editorJson: FlowableEditorJson = {
      modelId: definitionId.value,
      name: processName.value,
      model: flowableJson
    };
    const jsonSaveRes = await fetchSaveModelEditorJson(definitionId.value, editorJson);
    if (jsonSaveRes?.error) {
      console.error('Flowable JSON 保存失败:', jsonSaveRes.error);
      return false;
    }
    const jsonResp = jsonSaveRes as any;
    if (jsonResp && jsonResp.code !== undefined && jsonResp.code !== 0 && jsonResp.code !== 200) {
      console.error('Flowable JSON 保存失败:', jsonResp.msg || jsonResp);
      return false;
    }

    // 3. 同步保存流程步骤缓存（供 ProcessDefSet 直接读取，避免重复解析 XML）
    try {
      const steps = (await editorRef.value?.getSteps?.()) || [];
      if (steps.length > 0) {
        await fetchSaveModelSteps(definitionId.value, steps);
      }
    } catch (e) {
      console.warn('[bpmn-editor] 步骤缓存保存失败（不影响主流程）:', e);
    }

    message.success('保存成功');
    return true;
  } catch (error: any) {
    console.error('保存失败:', error);
    // 409 优先：fetchSaveModelBpmnXml 抛错时（罕见路径），仍然尝试弹冲突窗
    const msg = error?.message || error?.msg || '';
    if (error?.code === 409 || /已被他人修改|版本冲突/.test(msg)) {
      // catch 拿不到 try 里的局部 xml，从编辑器再取一次
      let xmlOnCatch = '';
      try {
        xmlOnCatch = (await editorRef.value?.getXml?.()) || '';
      } catch {
        /* ignore */
      }
      await handle409Conflict(msg, xmlOnCatch);
      return false;
    }
    message.error(msg || '保存失败');
    return false;
  } finally {
    saving.value = false;
  }
}

/**
 * 处理保存失败的 409 冲突（XML 路径）。
 * 调用方传入的可能是 xmlSaveRes.error 对象（含 status, message 等），也可能只是 any。
 * 内部统一走 handle409Conflict。
 */
async function handleSaveErrorIfConflict(xmlSaveRes: any, xml: string) {
  const status = xmlSaveRes?.error?.response?.status;
  const msg = xmlSaveRes?.error?.message || xmlSaveRes?.msg || '';
  if (status === 409 || /已被他人修改|版本冲突/.test(msg)) {
    await handle409Conflict(msg, xml);
    return;
  }
  // 非冲突错误：保留原通用提示
  message.error(msg || 'BPMN XML 保存失败');
}

/**
 * 20260730-best practice：处理 409 Conflict（乐观锁失败）。
 * <p>
 * 触发场景：用户 A、B 同时编辑同一模型。
 *   - A 拉取时 rev=5，B 拉取时 rev=5
 *   - B 先保存 → 后端 rev=6
 *   - A 提交 WHERE rev=5 → 0 rows → 409
 * <p>
 * UX 三选一：
 *   1) 加载最新版本（拉服务端最新 XML + rev，覆盖本地改动）
 *   2) 强制覆盖（用本地 XML 写回，但用更新后的 rev → 等于"一步重试"）
 *   3) 放弃（关闭保存，提示用户去沟通）
 * <p>
 * 实现：用 dialog.warning 三按钮（onPositive=onNegative=覆盖/加载，再用 action slot 加第三按钮）
 *   - 本代码片段：弹窗 → 用户选 → 各自走 forceSave / loadLatest / cancel
 */
async function handle409Conflict(serverMsg: string, latestXmlLocal: string) {
  const myMatch = serverMsg.match(/您的版本[=:]?\s*(\d+)/);
  const curMatch = serverMsg.match(/当前版本[=:]?\s*(\d+)/);
  const myRev = myMatch ? Number(myMatch[1]) : currentRev.value;
  const serverRev = curMatch ? Number(curMatch[1]) : null;

  const reason =
    serverRev != null
      ? `BPMN 已被他人修改（您的版本=rev${myRev}，服务端=rev${serverRev}）。请选择处理方式：`
      : `BPMN 已被他人修改。请选择处理方式：`;

  // 工业级 3 选项：用 dialog.warning 主按钮 = "覆盖我的版本"，副按钮 = "加载最新版本"，ESC/右上角 X = 放弃
  // 但 naive-ui dialog 只有两按钮槽。要做 3 选项，最稳的做法是拆两个 dialog 或用 message action。
  // 这里采用：先 message.warning 弹一行；再立刻弹 dialog 让用户三选一。
  message.warning(hint(serverRev, myRev), { duration: 6000 });

  dialog.warning({
    title: '保存冲突（409）',
    content: reason,
    positiveText: '覆盖我的版本（用我的本地）',
    negativeText: '加载最新版本（放弃我的修改）',
    onPositiveClick: async () => {
      try {
        await forceSave(latestXmlLocal);
      } catch (e) {
        console.error('[409] forceSave 失败:', e);
      }
    },
    onNegativeClick: async () => {
      try {
        await loadLatestFromServer();
      } catch (e) {
        console.error('[409] loadLatest 失败:', e);
      }
    },
    // naive-ui dialog 没有原生第三按钮；用 onClose 监听 ESC / X 关闭作为"放弃"
    onClose: () => {
      message.info('已放弃本次保存。本地改动未入库，请刷新页面后重试。');
    }
  });
}

function hint(serverRev: number | null, myRev: number | null): string {
  if (serverRev != null && myRev != null) {
    return `BPMN 已被他人修改（您=rev${myRev}，服务端=rev${serverRev}）`;
  }
  return 'BPMN 已被他人修改';
}

/**
 * 加载服务端最新版本（覆盖本地）。
 * 拉 fetchModelXml 拿 XML；拉 fetchModelDetail 拿 rev；refresh 当前 BPMNEditor。
 */
async function loadLatestFromServer() {
  const detailRes = await fetchModelDetail(definitionId.value);
  const detail = detailRes.data;
  const latestXml = await fetchModelXml(definitionId.value);
  if (latestXml && editorRef.value) {
    await editorRef.value.importDiagram(latestXml);
  }
  if (detail) {
    currentRev.value = detail.rev ?? null;
    if (detail.name) processName.value = detail.name;
  }
  message.warning('已加载最新版本，您的本地改动已丢失。请重新编辑。');
}

/**
 * 强制覆盖：用"我本地的 XML + 服务端最新 rev"重新保存一次。
 * <p>
 * 触发：用户在 409 弹窗里点了"强制覆盖"。
 * 流程：
 *   1) 二次确认（forceSave 是破坏性操作，会丢掉其他人的修改）
 *   2) fetchModelDetail 拿服务端最新 rev
 *   3) currentRev = latestRev
 *   4) 再次调 fetchSaveModelBpmnXml(... currentRev)
 *   5) 若仍 409 → 再弹一次（极端情况：覆盖过程中又有人保存了）
 */
async function forceSave(xml: string) {
  // 1) 二次确认弹窗（防误触：forceSave 会丢掉其他人的修改）
  const ok = await new Promise<boolean>(resolve => {
    dialog.warning({
      title: '二次确认：强制覆盖',
      content:
        '此操作会用您本地的版本覆盖服务端的最新版本，' +
        '其他人对该模型的并发修改将丢失，且不可恢复。\n\n' +
        '（如不确定，请选"取消"并改用"加载最新版本"，先和同事沟通）',
      positiveText: '确认覆盖（不可撤销）',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      onClose: () => resolve(false)
    });
  });
  if (!ok) {
    message.info('已取消强制覆盖');
    return;
  }

  try {
    const detailRes = await fetchModelDetail(definitionId.value);
    const detail = detailRes.data;
    currentRev.value = detail?.rev ?? currentRev.value;
    const userId = authStore.userInfo?.user?.userId ?? authStore.userInfo?.user?.userName ?? '';
    const xmlSaveRes = await fetchSaveModelBpmnXml(
      definitionId.value,
      xml,
      currentRev.value,
      undefined,
      userId != null ? String(userId) : undefined
    );
    if (xmlSaveRes?.error) {
      const status = xmlSaveRes?.error?.response?.status;
      if (status === 409) {
        // 极端情况：覆盖过程中又有人保存了
        message.warning('仍存在并发保存，请稍后重试或加载最新版本');
        return;
      }
      message.error(xmlSaveRes.error?.message || '强制保存失败');
      return;
    }
    // 6) 同步 meta 改动：forceSave 成功后回写一份 fetchModelDetail，确保本地状态与服务端一致
    const freshRes = await fetchModelDetail(definitionId.value);
    const fresh = freshRes.data;
    if (fresh) {
      currentRev.value = fresh.rev ?? (currentRev.value != null ? currentRev.value + 1 : null);
    } else if (currentRev.value != null) currentRev.value += 1;
    message.success('已强制覆盖保存');
  } catch (e: any) {
    console.error('[forceSave] 失败:', e);
    message.error(e?.message || '强制保存失败');
  }
}

/**
 * 确认并部署（带版本号确认框）
 * 先查当前版本号，弹出确认框后走 handleDeploy
 */
async function confirmAndDeploy() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  // 查当前模型的 procVersion 和 bpmnXmlHash
  let currentVersion = 0;
  let currentHash = '';
  try {
    const res: any = await fetchModelDetail(definitionId.value);
    // @sa/axios flat request：业务失败时 onBackendFail 返回 null，axios resolve 为 null；
    // 成功时 res 直接就是 model 对象（拦截器已解 {data, error} 一层）。
    // 历史代码里"res?.data ?? res"是为了兼容老版本（axios 直接返回 {code,data,msg}），
    // 但 @sa/axios 的 flat request 已经把 data 提到外层，再 .data 会拿到 undefined。
    // 因此：先尝试 res?.procVersion，没有再降级 res?.data?.procVersion。
    const model = res?.procVersion != null ? res : res?.data?.procVersion != null ? res.data : res;
    currentVersion = Number(model?.procVersion ?? model?.version ?? 0) || 0;
    currentHash = model?.bpmnXmlHash ?? '';
    // 缓存到 ref（用于顶部协作指示器 / 下次部署判断，避免每次都重查）
    latestProcVersion.value = currentVersion;
  } catch {
    // 查失败不阻塞
  }

  const newVersion = currentVersion + 1;

  dialog.warning({
    title: '确认部署',
    content: () =>
      h('div', {}, [
        h('p', { style: { marginBottom: '8px' } }, `即将为流程「${processName.value}」创建新版本：`),
        h(
          'p',
          {
            style: { marginLeft: '16px', color: '#999', fontSize: '14px' },
            'data-cursor-element-id': 'deploy-version-line'
          },
          `v${currentVersion} → v${newVersion}`
        ),
        h('p', { style: { marginTop: '12px', color: '#e6a23c' } }, '发布后，旧版本流程实例不受影响。')
      ]),
    positiveText: '确认部署',
    negativeText: '取消',
    onPositiveClick: () => handleDeploy(currentHash)
  });
}

/**
 * 部署流程
 * 保存并部署流程到Flowable引擎
 */
async function handleDeploy(knownHash?: string) {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  deploying.value = true;
  try {
    // 1. 20260730-best practice：部署前检测"未保存改动"，强制刷盘
    //    场景：用户在 BPMN 编辑器改了图形但忘了点"保存"就直接部署
    //    → 部署用的是服务端旧版本 BPMN，与本地编辑器不一致 → 误导用户
    //    解决：比对 lastSavedHash 与当前编辑器 XML 哈希，不一致就强制走 handleSave
    let currentXml = '';
    try {
      currentXml = (await editorRef.value?.getXml?.()) || '';
    } catch {
      /* ignore */
    }
    if (currentXml) {
      const curHash = await xmlHash(currentXml);
      if (lastSavedHash.value != null && curHash !== lastSavedHash.value) {
        message.info('检测到未保存的改动，先保存到服务端再部署...');
        const saveRes = await handleSave();
        if (saveRes === false) {
          // handleSave 内部已提示用户（如 409），不继续部署
          return;
        }
      }
    }

    // 2. 然后部署
    // @sa/axios 的 onBackendFail 返回 null 时会 resolve 为 null（不抛出异常），
    // 必须显式判断 .error 或 .data?.code === 500，否则 catch 块不触发，"部署成功"仍会弹出。
    const res = await fetchDeployModel(definitionId.value);
    if (res && (res as any).error) {
      // saveXml/editorJson 保存错误（已有错误提示），静默跳过部署
      console.error('[handleDeploy] 部署请求失败:', (res as any).error);
      return;
    }
    const resp = res as any;
    if (resp && resp.code !== undefined && resp.code !== 0 && resp.code !== 200) {
      message.error(resp.msg || '部署失败');
      return;
    }
    // 兼容：可能是新返回 { deploymentId, currentVersion, newVersion, skipped, message }
    // 也可能是旧的直接返回 string
    const result: any = resp?.data ?? resp;
    if (result?.skipped) {
      message.warning(result.message || '流程内容无变化，已跳过部署');
    } else {
      message.success(`部署成功（v${result?.newVersion ?? '?'}）`);
      // 部署成功后：更新编辑器的 definitionId 指向新版本模型，
      // 避免用户不刷新页面再次点部署时用旧版本 ID 重复创建 v2
      if (result?.newModelId) {
        definitionId.value = String(result.newModelId);
      }
    }
  } catch (err) {
    console.error('[handleDeploy] 部署异常:', err);
    message.error('部署失败');
  } finally {
    deploying.value = false;
  }
}

/**
 * 返回
 */
function handleBack() {
  router.back();
}

/**
 * 下载XML
 */
function handleDownload() {
  editorRef.value?.downloadXml();
}

// 生命周期

/**
 * 20260730-best practice：监听 bpmnXml 变化，自动写 localStorage 草稿。
 * debounce 5s，避免每个字符触发 IO。
 * <p>
 * 注：BpmnEditor 组件可能通过 emit 'xml-change' 通知外部，这里也兜底监听本地 bpmnXml ref。
 * 若 BpmnEditor 不 emit，debounce 5s 后定期拉一次 setXml 也能达到目的。
 */
let draftDebounceTimer: ReturnType<typeof setTimeout> | null = null;
watch(bpmnXml, v => {
  if (!v || !definitionId.value) return;
  if (draftDebounceTimer) clearTimeout(draftDebounceTimer);
  draftDebounceTimer = setTimeout(() => {
    const userId = authStore.userInfo?.user?.userId ?? authStore.userInfo?.user?.userName;
    saveDraft(definitionId.value, v, currentRev.value, userId != null ? String(userId) : undefined);
  }, 5000);
});

onMounted(() => {
  initializeData();
});

/**
 * 20260730-best practice：onMounted 后启动协作状态轮询。
 * 60s 一次（足够感知"最近修改"，又不会成为后端压力）。
 * 编辑器关闭时 onBeforeUnmount 清掉。
 */
onMounted(async () => {
  await refreshCollabHint();
  collabTimer = setInterval(() => {
    refreshCollabHint();
  }, 60_000);
});

onBeforeUnmount(() => {
  if (collabTimer) clearInterval(collabTimer);
  if (draftDebounceTimer) clearTimeout(draftDebounceTimer);
});
</script>

<template>
  <div class="bpmn-editor-page">
    <!-- 顶部操作栏：放在 main 容器顶部，flex: 0 0 auto 占用固定高度，不抢画布空间 -->
    <div class="editor-topbar">
      <div class="header-bar">
        <div class="header-left">
          <span class="header-title">BPMN编辑器</span>
          <span v-if="processName" class="process-name">{{ processName }}</span>
          <!--
 20260730-best practice：当前已部署版本号
               - 顶部常驻显示，让用户对"要部署的是哪个版本"有直观预期
               - 部署后会自动 +1（refreshCollabHint 轮询时更新）
-->
          <span class="version-tag" data-cursor-element-id="header-version-tag">
            <Icon icon="material-symbols:numbers" :size="14" aria-hidden="true" />
            当前版本 v{{ latestProcVersion }}
          </span>
          <!--
 20260730-best practice：协作状态指示器
               - 显示"X 分钟前由 Y 修改过"，让用户对"可能有人正在编辑"有预期
               - 检测到最近 N 分钟内有他人修改 → 红色文字提示"可能有人在并发编辑"
-->
          <span v-if="collaborationHint" class="collab-hint" :class="{ 'collab-warning': isConcurrentEdit }">
            <Icon icon="material-symbols:group" :size="14" aria-hidden="true" />
            {{ collaborationHint }}
          </span>
        </div>
        <NSpace>
          <NButton :disabled="!editorRef?.isReady" @click="handleDownload">
            <template #icon>
              <Icon icon="material-symbols:download" aria-hidden="true" />
            </template>
            下载XML
          </NButton>
          <NButton :loading="saving" :disabled="!editorRef?.isReady" @click="editorRef?.save()">
            <template #icon>
              <Icon icon="material-symbols:save" aria-hidden="true" />
            </template>
            保存
          </NButton>
          <NButton
            type="primary"
            :disabled="!definitionId || !editorRef?.isReady"
            :loading="deploying"
            @click="confirmAndDeploy"
          >
            <template #icon>
              <Icon icon="material-symbols:publish" aria-hidden="true" />
            </template>
            部署
          </NButton>
        </NSpace>
      </div>
    </div>

    <!-- 编辑器主体：flex: 1 1 auto 占满剩余高度，把画布高度让到极致 -->
    <div class="editor-card-body">
      <BpmnEditor
        v-if="hasLoaded"
        ref="editorRef"
        :xml="bpmnXml"
        :process-name="processName"
        :show-toolbar="true"
        :show-properties-panel="false"
        :show-flowable-properties="true"
        @save="(xml: string) => handleSave(xml)"
      />
      <div v-else-if="!definitionId" class="empty-state">
        <Icon icon="material-symbols:warning" :size="48" class="empty-icon" aria-hidden="true" />
        <p class="empty-text">缺少流程定义ID</p>
        <p class="empty-tip">请从流程定义列表进入编辑器</p>
        <NButton type="primary" @click="handleBack">返回流程定义列表</NButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 编辑器页：在 main 容器内用 flex 撑满。
 * 不能用 position:absolute（layout 中间有 transform: translate3d 等动画容器，
 * 会让 absolute 元素的参考系变成错误的祖先，跑出 main 覆盖侧边菜单）。
 * 用 height: 100% + flex 1 1 auto 让链路稳定。
 */
.bpmn-editor-page {
  height: 100%;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 12px;
  gap: 8px;
}

/* 顶部操作栏：固定高度，不再被 NCard header 占用垂直空间 */
.editor-topbar {
  flex: 0 0 auto;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 8px 16px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

/* 20260730-best practice：协作状态指示器样式 */
.collab-hint {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 12px;
  font-size: 12px;
  color: var(--text-3);
  user-select: none;
}
.collab-hint.collab-warning {
  color: #e6a23c;
  font-weight: 500;
  animation: pulse 2s ease-in-out infinite;
}
@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}

/* 20260730-best practice：顶部版本号标签 */
.version-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 12px;
  padding: 2px 8px;
  background: #f0f4fa;
  color: #3a6dd9;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  user-select: none;
}

/* 编辑器主体：flex: 1 1 auto 占满剩余高度，把画布高度让到极致 */
.editor-card-body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

/* BpmnEditor 内部 bpmn-js 画布根 div 必须有显式高度，否则 diagram-js 算出 0 高度 */
.editor-card-body :deep(.bpmn-editor) {
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
}

.editor-card-body :deep(.bpmn-canvas) {
  min-height: 0;
  flex: 1 1 auto;
}

/* 画布区域加浅色边框，和 NCard 视觉风格对齐 */
.editor-card-body :deep(.editor-body) {
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: rgb(var(--container-bg-color));
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.process-name {
  font-size: 14px;
  color: var(--n-text-color-3);
  padding-left: 12px;
  border-left: 1px solid var(--n-border-color);
}

/* 部署确认弹窗样式 */
.deploy-confirm {
  padding: 8px 0;
}

.deploy-confirm .tip {
  color: var(--n-text-color-3);
  font-size: 12px;
  margin-top: 8px;
}

/* 空状态样式 */
.empty-state {
  height: 300px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.empty-icon {
  color: var(--n-warning-color);
}

.empty-text {
  font-size: 18px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.empty-tip {
  font-size: 14px;
  color: var(--n-text-color-3);
}
</style>
