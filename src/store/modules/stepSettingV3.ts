/**
 * v3.0 步骤配置 Store —— 配合后端 v3.0 端点（PUT/GET /workflow/step/setting/v3/configs）
 *
 * @description
 * 核心变化（对比 v2.0）：
 * 1. procVersion 作为 state 一级字段，UI/Service 不再"自动重定向到 latest"
 * 2. 子组件 emit('patch') 提交 JSON Patch ops，前端只发改过的路径
 * 3. ETag 强校验：PATCH 必须带 If-Match，412 后调 diff 端点合屏
 * 4. dirtyPatch 在 store 累计，未保存的提交前不会丢失
 * 5. WS 实时推送 ETAG_CHANGED / PATCH_APPLIED / PROC_PUBLISHED，sub-second 同步
 *
 * @author weihua (v3.0 重构)
 * @since 2026-08-05
 */
import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { genUUID } from '@/utils/uuid';
import {
  type ConfigPatchDTO,
  type ConfigPatchResultVO,
  type ConfigTreeVO,
  type VersionVO,
  fetchConfigTree,
  fetchDiff,
  fetchFork,
  fetchPatchConfig,
  fetchPublish
} from '@/api-legacy/workflow/stepSettingV3';

export interface StepState {
  /** 完整 stepSet JSON（13 Tab 全部） */
  doc: Record<string, any>;
  /** 用户累计未提交的 JSON Patch ops */
  dirtyPatch: any[];
  /** 当前 store 缓存的 revision（PATCH 时 baseRevision） */
  lastSyncedRevision: number;
  /** 是否被他人锁定 */
  lockedByOther: boolean;
  /** 锁持有者 userId（用于 UI 提示） */
  lockedByUserId?: string;
}

export const useStepSettingV3Store = defineStore('step-setting-v3', () => {
  // 状态

  /** 当前编辑版本（强必填，不再让后端重定向） */
  const modelId = ref<number>(0);
  const procVersion = ref<number>(0);
  const modelKey = ref<string>('');
  /** draft / published / archived */
  const status = ref<'' | 'draft' | 'published' | 'archived'>('');
  /** 是否最新版本（draft + latest=true 才是可编辑的最新草稿） */
  const isLatest = ref<boolean>(false);

  /** 当前 etag（PATCH 时用作 If-Match） */
  const etag = ref<string>('');
  /** 加载时间（用于前端做缓存失效判断） */
  const loadedAt = ref<string>('');

  /** stepId -> step state */
  const perStep = ref<Record<string, StepState>>({});

  /** 锁：stepId -> {token, ttl, owner} */
  const locks = ref<Record<string, { token: string; ttl: number; owner: string }>>({});

  /** 版本列表（POST /configs/publish 后刷新） */
  const versionList = ref<VersionVO[]>([]);

  /** 加载中状态 */
  const loading = ref<boolean>(false);
  /** 保存中状态 */
  const saving = ref<boolean>(false);

  // 计算属性

  /** 是否有未保存修改 */
  const hasUnsaved = computed(() => Object.values(perStep.value).some(s => s.dirtyPatch.length > 0));

  /** 是否可编辑：仅 draft 状态 */
  const canEdit = computed(() => status.value === 'draft');

  /** 未保存的 stepId 列表（用于 UI 高亮） */
  const dirtyStepIds = computed(() =>
    Object.entries(perStep.value)
      .filter(([_, s]) => s.dirtyPatch.length > 0)
      .map(([id, _]) => id)
  );

  // Action

  /**
   * 加载版本列表。
   */
  async function loadVersions(modelKeyValue: string) {
    // TODO: 调 GET /configs/versions?modelKey=...
    return versionList.value;
  }

  /**
   * 切换到指定版本。
   * 会提示未保存修改、清空 perStep、重新加载。
   */
  async function switchVersion(newModelId: number, newProcVersion: number) {
    if (hasUnsaved.value) {
      const ok = window.confirm('当前有未保存修改，切换版本将丢失。是否继续？');
      if (!ok) return;
    }
    procVersion.value = newProcVersion;
    modelId.value = newModelId;
    perStep.value = {};
    etag.value = '';
    await loadTree();
  }

  /**
   * 全量加载某版本配置。
   */
  async function loadTree(ifNoneMatchEtag?: string) {
    if (!modelId.value || !procVersion.value) {
      throw new Error('modelId / procVersion 必填');
    }
    loading.value = true;
    try {
      const { data, error } = await fetchConfigTree(modelId.value, procVersion.value, ifNoneMatchEtag);
      if (error || !data) throw new Error(error?.message || '加载流程配置失败');
      const tree: ConfigTreeVO = data;
      modelKey.value = tree.modelKey;
      status.value = tree.status as any;
      isLatest.value = Boolean(tree.isLatest);
      etag.value = tree.etag || '';
      loadedAt.value = tree.loadedAt;

      // 清空并填充 perStep
      perStep.value = {};
      for (const step of tree.steps) {
        perStep.value[step.stepId] = {
          doc: step.doc as Record<string, any>,
          dirtyPatch: [],
          lastSyncedRevision: step.revision || 0,
          lockedByOther: false
        };
      }
      return tree;
    } finally {
      loading.value = false;
    }
  }

  /**
   * 用户在子组件改了字段 → 累加 dirtyPatch。
   * 注意：本方法只更新本地 state，不发请求。
   *
   * @param stepId   BPMN 节点 ID
   * @param ops      JSON Patch ops 数组（每个 op: {op, path, value}）
   */
  function patchLocal(stepId: string, ops: any[]) {
    const st = perStep.value[stepId];
    if (!st) {
      // 自动创建空 state（首次编辑某 step）
      perStep.value[stepId] = {
        doc: {},
        dirtyPatch: [...ops],
        lastSyncedRevision: 0,
        lockedByOther: false
      };
      return;
    }
    // 累加到 dirtyPatch
    st.dirtyPatch.push(...ops);
    // 同时本地应用（让 UI 立即看到效果）
    applyOpsToDoc(st.doc, ops);
  }

  /**
   * 提交某 step 的 dirtyPatch 到后端。
   */
  async function commitStep(stepId: string, authorId?: string, authorName?: string) {
    const st = perStep.value[stepId];
    if (!st || st.dirtyPatch.length === 0) {
      return null;
    }
    if (!canEdit.value) {
      throw new Error(`当前版本状态为 ${status.value}，不可编辑`);
    }

    saving.value = true;
    try {
      const dto: ConfigPatchDTO = {
        modelId: modelId.value,
        procVersion: procVersion.value,
        stepId,
        baseRevision: st.lastSyncedRevision,
        patch: [...st.dirtyPatch],
        clientOpId: genUUID(),
        authorId,
        authorName
      };

      const { data, error } = await fetchPatchConfig(dto, etag.value);
      if (error || !data) throw new Error(error?.message || '保存流程配置失败');
      const result: ConfigPatchResultVO = data;
      // 更新本地状态
      st.dirtyPatch = [];
      st.lastSyncedRevision = result.revision;
      etag.value = result.etag;
      return result;
    } finally {
      saving.value = false;
    }
  }

  /**
   * 提交所有 step 的 dirtyPatch。
   */
  async function commitAll(authorId?: string, authorName?: string) {
    const results: any[] = [];
    for (const stepId of dirtyStepIds.value) {
      try {
        const r = await commitStep(stepId, authorId, authorName);
        if (r) results.push(r);
      } catch (e) {
        // 单 step 失败不影响其他
        console.error(`[commitAll] stepId=${stepId} failed:`, e);
      }
    }
    return results;
  }

  /**
   * 发布当前草稿为新版本。
   */
  async function publish(modelKeyValue: string, operatorId: string, comment = '') {
    return await fetchPublish({
      modelKey: modelKeyValue,
      operatorId,
      comment
    });
  }

  /**
   * 把历史版本 fork 为新草稿。
   */
  async function forkToDraft(srcModelId: number, srcProcVersion: number, operatorId: string) {
    return await fetchFork({
      srcModelId,
      srcProcVersion,
      operatorId
    });
  }

  /**
   * 拉 diff（412 后用于冲突合并）。
   */
  async function diff(stepId: string, fromRev: number, toRev: number) {
    return await fetchDiff(modelId.value, procVersion.value, stepId, fromRev, toRev);
  }

  /**
   * 应用远端推送的 patch（WS 收到 PATCH_APPLIED 后调用）。
   */
  function applyRemotePatch(stepId: string, ops: any[], newRevision: number, newEtag: string) {
    const st = perStep.value[stepId];
    if (!st) {
      perStep.value[stepId] = {
        doc: {},
        dirtyPatch: [],
        lastSyncedRevision: newRevision,
        lockedByOther: false
      };
      applyOpsToDoc(perStep.value[stepId].doc, ops);
    } else {
      // 如果本地有未保存的 dirtyPatch，需要先和远端 ops 合并（简单的 last-write-wins）
      // TODO: 真正的三方合并（zjsonpatch）
      if (st.dirtyPatch.length === 0) {
        applyOpsToDoc(st.doc, ops);
        st.lastSyncedRevision = newRevision;
      } else {
        // 冲突：把远端 ops 提示给用户决定
        console.warn(`[WS] stepId=${stepId} 有本地未保存修改，远端 ops 被忽略`);
      }
    }
    etag.value = newEtag;
  }

  /**
   * 释放所有锁。
   */
  function reset() {
    perStep.value = {};
    locks.value = {};
    etag.value = '';
    status.value = '';
    isLatest.value = false;
  }

  // 内部工具

  /**
   * 把 JSON Patch ops 应用到 doc（纯前端实现，与 PG 函数语义一致）。
   */
  function applyOpsToDoc(doc: Record<string, any>, ops: any[]) {
    for (const op of ops) {
      const segments = op.path.split('/').filter(Boolean);
      let cur: any = doc;
      for (let i = 0; i < segments.length - 1; i++) {
        const k = segments[i];
        if (cur[k] == null) cur[k] = isNaN(Number(segments[i + 1])) ? {} : [];
        cur = cur[k];
      }
      const lastKey = segments[segments.length - 1];
      switch (op.op) {
        case 'add':
        case 'replace':
          cur[lastKey] = op.value;
          break;
        case 'remove':
          if (Array.isArray(cur)) cur.splice(Number(lastKey), 1);
          else delete cur[lastKey];
          break;
        case 'test':
          if (JSON.stringify(cur[lastKey]) !== JSON.stringify(op.value)) {
            throw new Error(`test op failed at ${op.path}`);
          }
          break;
      }
    }
  }

  return {
    // 状态
    modelId,
    procVersion,
    modelKey,
    status,
    isLatest,
    etag,
    loadedAt,
    perStep,
    locks,
    versionList,
    loading,
    saving,

    // 计算属性
    hasUnsaved,
    canEdit,
    dirtyStepIds,

    // Action
    loadVersions,
    switchVersion,
    loadTree,
    patchLocal,
    commitStep,
    commitAll,
    publish,
    forkToDraft,
    diff,
    applyRemotePatch,
    reset
  };
});
