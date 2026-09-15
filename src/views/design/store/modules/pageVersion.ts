/**
 * 20260321-开发-页面版本快照：以本地 IndexedDB 为主，可选同步后端；同时自动保存定时器
 */
import { defineStore } from 'pinia';
import { ElMessage, ElMessageBox } from 'element-plus';
import { pageVersionDB } from '@/views/design/utils/database';
import type { Template } from '@/views/design/types/canvas';
import type { PageVersionRecord } from '@/views/design/types/pageVersion';
import { useTemplatesStore } from '@/views/design/store/modules/template';
import {
  deletePageVersionRemote,
  getPageVersionListRemote,
  savePageVersionRemote
} from '@/views/design/api/pageVersion';
import { isBizSuccess } from '@/views/design/utils/apiResponse';
import { writePreviewHandoff } from '@/views/design/utils/previewSnapshotHandoff';
import router from '@/views/design/router';

const MAX_VERSIONS_PER_PAGE = 40;
/** 20260321-开发-自动保存间隔（分钟）本地存储键 */
export const PAGE_VERSION_AUTO_INTERVAL_KEY = 'yft_page_version_auto_interval_min';

function quickHash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return `${h}:${s.length}`;
}

/** 20260327-开发-保存版本接口的 data 可能是字符串 id、数字或 { id, remoteId }，统一解析便于兼容 serverRemoteId */
function extractPageVersionRemoteId(res: any): string {
  const d = res?.data;
  if (d == null || d === '') return '';
  if (typeof d === 'string' || typeof d === 'number') return String(d);
  if (typeof d === 'object') {
    const id = (d as any).id ?? (d as any).remoteId ?? (d as any).versionId;
    if (id != null && id !== '') return String(id);
  }
  return '';
}

/** 20260321-开发-解析当前编辑页面对应的 Template 节点 */
export function findCurrentPageTemplate(
  templates: Template[],
  templateId: string,
  templateIndex: number
): Template | null {
  if (templateId) {
    const find = (list: Template[]): Template | null => {
      for (const item of list) {
        if (item.id === templateId) return item;
        if (item.children?.length) {
          const f = find(item.children);
          if (f) return f;
        }
      }
      return null;
    };
    return find(templates);
  }
  if (templateIndex < 0 || templateIndex >= templates.length) return null;
  return templates[templateIndex];
}

export const usePageVersionStore = defineStore('pageVersion', {
  state: () => ({
    /** 20260321-开发-自动保存定时器句柄 */
    autoTimer: null as ReturnType<typeof setInterval> | null,
    /** 20260321-开发-上次自动保存时的内容哈希，用于跳过无变化周期 */
    lastAutoHash: '',
    /** 20260321-开发-版本窗口显隐，供栏与右栏公用 */
    versionDialogVisible: false
  }),

  actions: {
    /** 20260321-开发-当前页稳定键，用于版本分页 */
    getPageKey(): string {
      const ts = useTemplatesStore();
      if (ts.templateId) return ts.templateId;
      const t = ts.templates[ts.templateIndex];
      return t ? `root_${t.id}` : '';
    },

    /** 20260321-开发-读取自动保存间隔（分钟），默认 5；优先 workspace 偏好 */
    getAutoIntervalMinutes(): number {
      const ts = useTemplatesStore();
      const fromPref = Number(ts.userPreferences?.pageVersionAutoIntervalMin);
      if (Number.isFinite(fromPref) && fromPref >= 1) {
        return Math.min(120, Math.floor(fromPref));
      }
      const v = Number(localStorage.getItem(PAGE_VERSION_AUTO_INTERVAL_KEY) || '5');
      return Number.isFinite(v) && v >= 1 ? Math.min(120, Math.floor(v)) : 5;
    },

    /** 20260321-开发-写入自动保存间隔并重启定时器；同步进 userPreferences 随设计保存 */
    setAutoIntervalMinutes(min: number) {
      const m = Math.max(1, Math.min(120, Math.floor(min)));
      localStorage.setItem(PAGE_VERSION_AUTO_INTERVAL_KEY, String(m));
      const ts = useTemplatesStore();
      ts.userPreferences.pageVersionAutoIntervalMin = m;
      ts.editorDirty = true;
      this.restartAutoSaveTimer();
    },

    /** 20260321-开发-同步画布到 store 后取出当前页模板快照 */
    getSnapshotTemplate(): Template | null {
      const ts = useTemplatesStore();
      if (!ts.serverDataLoaded || ts.templates.length === 0) return null;
      ts.saveCurrentCanvas();
      const raw = findCurrentPageTemplate(ts.templates, ts.templateId, ts.templateIndex);
      if (!raw) return null;
      try {
        return JSON.parse(JSON.stringify(raw)) as Template;
      } catch {
        return null;
      }
    },

    /** 20260321-开发-列出当前页全部版本（最新在前） */
    async listVersions(): Promise<PageVersionRecord[]> {
      const key = this.getPageKey();
      if (!key) return [];
      const rows = await pageVersionDB.pageVersions.where('pageKey').equals(key).toArray();
      rows.sort((a, b) => b.createdAt - a.createdAt);
      return rows;
    },

    /** 20260321-开发-从服务端拉取版本列表并与本地合并去重（新的在前）
     * 策略：本地 + 服务端 merge，serverSynced=true 的优先显示
     */
    async listVersionsWithServer(): Promise<PageVersionRecord[]> {
      const key = this.getPageKey();
      if (!key) return [];
      // 1. 读取本地
      const local = await this.listVersions();
      // 2. 尝试拉服务端
      let serverRows: PageVersionRecord[] = [];
      try {
        const res: any = await getPageVersionListRemote(key);
        // 20260327-开发-RuoYi 业务当量为 { code:200, data }，无 success 字段；需用 isBizSuccess
        if (res && isBizSuccess(res) && Array.isArray(res.data)) {
          serverRows = res.data.map((v: any) => ({
            pageKey: v.pageId || key,
            pageName: v.label || '页面',
            createdAt: v.createdAt || v.createDate ? new Date(v.createdAt || v.createDate).getTime() : Date.now(),
            source: (v.source as 'manual' | 'auto') || 'manual',
            templateJson: v.payload || '{}',
            serverSynced: true,
            serverRemoteId:
              v.remoteId != null && v.remoteId !== ''
                ? String(v.remoteId)
                : v.id != null && v.id !== ''
                  ? String(v.id)
                  : '',
            label: v.label
          })) as PageVersionRecord[];
        }
      } catch {
        /* 服务端不可用时仅返回本地 */
      }
      // 3. 按 createdAt 合并去重（serverRemoteId 相同则跳过本地那条）
      // 20260327-开发-统一 string 比较，避免 number/string 导致去重失败、列表出现两条同一后端版本
      const serverIds = new Set(
        serverRows.map(v => (v.serverRemoteId != null ? String(v.serverRemoteId) : '')).filter(Boolean)
      );
      const filteredLocal = local.filter(v => {
        if (!v.serverRemoteId) return true;
        return !serverIds.has(String(v.serverRemoteId));
      });
      const merged = [...filteredLocal, ...serverRows];
      merged.sort((a, b) => b.createdAt - a.createdAt);
      return merged;
    },

    /** 20260321-开发-裁剪单页版本数上限 */
    async trimOldVersions(pageKey: string) {
      const rows = await pageVersionDB.pageVersions.where('pageKey').equals(pageKey).sortBy('createdAt');
      while (rows.length > MAX_VERSIONS_PER_PAGE) {
        const first = rows.shift();
        if (first?.id != null) await pageVersionDB.pageVersions.delete(first.id);
      }
    },

    /** 20260321-开发-核心写入：本地必选，后端可选；返回是否成功写入本地数据库 */
    async saveVersion(opts: { source: 'manual' | 'auto'; alsoServer?: boolean; label?: string }): Promise<boolean> {
      const ts = useTemplatesStore();
      if (!ts.serverDataLoaded || ts.templates.length === 0) {
        if (opts.source === 'manual') ElMessage.warning('后端数据未就绪，无法保存版本');
        return false;
      }
      const pageKey = this.getPageKey();
      if (!pageKey) {
        if (opts.source === 'manual') ElMessage.warning('当前无有效页面');
        return false;
      }
      const tmpl = this.getSnapshotTemplate();
      if (!tmpl) {
        if (opts.source === 'manual') ElMessage.warning('无法获取当前页数据');
        return false;
      }
      await this.trimOldVersions(pageKey);
      const createdAt = Date.now();
      const rec: PageVersionRecord = {
        pageKey,
        pageName: tmpl.name || '页面',
        createdAt,
        source: opts.source,
        templateJson: JSON.stringify(tmpl),
        serverSynced: false,
        label: opts.label
      };
      const id = await pageVersionDB.pageVersions.add(rec);
      if (opts.source === 'manual') ElMessage.success('版本已保存到本地');

      if (opts.alsoServer) {
        try {
          const res: any = await savePageVersionRemote({
            pageId: pageKey,
            label: opts.label || tmpl.name || pageKey,
            payload: rec.templateJson,
            createdAt,
            source: opts.source
          });
          if (res && isBizSuccess(res)) {
            const remoteId = extractPageVersionRemoteId(res);
            await pageVersionDB.pageVersions.update(id, {
              serverSynced: true,
              ...(remoteId ? { serverRemoteId: remoteId } : {})
            });
            if (opts.source === 'manual') ElMessage.success('已同步到后端');
          } else if (opts.source === 'manual') {
            ElMessage.warning('后端未保存版本（接口可能被配置）');
          }
        } catch {
          if (opts.source === 'manual') ElMessage.warning('后端版本保存失败（本地已保存）');
        }
      }
      return true;
    },

    /** 20260321-开发-自动保存：仅本地、内容变化才写入 */
    async tryAutoSave() {
      const ts = useTemplatesStore();
      if (!ts.serverDataLoaded || ts.templates.length === 0) return;
      if (document.visibilityState !== 'visible') return;
      const tmpl = this.getSnapshotTemplate();
      if (!tmpl) return;
      const hash = quickHash(JSON.stringify(tmpl));
      if (hash === this.lastAutoHash) return;
      const ok = await this.saveVersion({ source: 'auto', alsoServer: true });
      if (ok) {
        this.lastAutoHash = hash;
        // 20260327-开发-静默自动保存：仅右下角文字提示，不打断任何操作
        ElMessage({ message: '已自动保存当前版本', type: 'info', duration: 2500, showClose: false });
      }
    },

    /** 20260321-开发-将已有本地版本同步到后端 */
    async syncVersionToServer(row: PageVersionRecord) {
      if (!row.id) return;
      if (row.serverSynced) {
        ElMessage.info('此版本已同步过后端');
        return;
      }
      try {
        const res: any = await savePageVersionRemote({
          pageId: row.pageKey,
          label: row.label || row.pageName,
          payload: row.templateJson,
          createdAt: row.createdAt,
          source: row.source
        });
        if (res && isBizSuccess(res)) {
          const remoteId = extractPageVersionRemoteId(res);
          await pageVersionDB.pageVersions.update(row.id, {
            serverSynced: true,
            ...(remoteId ? { serverRemoteId: remoteId } : {})
          });
          ElMessage.success('已同步到后端');
        } else {
          ElMessage.warning('后端未响应（接口可能被配置）');
        }
      } catch {
        ElMessage.warning('同步失败');
      }
    },

    /** 20260321-开发-删除版本（优先服务端，本地一并清理） */
    async deleteVersion(row: PageVersionRecord) {
      // row.id 是本地 IndexedDB 自增键；row.serverRemoteId 是后端 UUID
      // 服务端记录（serverSynced=true 且无本地 id）也走此方法
      if (!row.id && !row.serverRemoteId) {
        ElMessage.warning('此版本无有效标识，删除失败');
        return;
      }
      try {
        await ElMessageBox.confirm('确定删除此版本？不可恢复。', '提示', { type: 'warning' });
      } catch {
        return;
      }
      // 先删服务端
      if (row.serverRemoteId) {
        try {
          await deletePageVersionRemote({ remoteId: row.serverRemoteId });
        } catch {
          /* 后端删除失败不阻止本地删除 */
        }
      }
      // 再删本地
      if (row.id) {
        await pageVersionDB.pageVersions.delete(row.id);
      }
      ElMessage.success('已删除');
    },

    /** 20260321-开发-使用：写回模板树并重载 */
    async restoreVersion(row: PageVersionRecord) {
      const ts = useTemplatesStore();
      let snapshot: Template;
      try {
        snapshot = JSON.parse(row.templateJson) as Template;
      } catch {
        ElMessage.error('版本数据损坏');
        return;
      }
      const replaceRoot = (idx: number) => {
        const oldId = ts.templates[idx].id;
        ts.templates[idx] = { ...JSON.parse(JSON.stringify(snapshot)), id: oldId };
      };
      const replaceById = (list: Template[]): boolean => {
        for (let i = 0; i < list.length; i++) {
          if (list[i].id === ts.templateId) {
            const oldId = list[i].id;
            list[i] = { ...JSON.parse(JSON.stringify(snapshot)), id: oldId };
            return true;
          }
          if (list[i].children?.length) {
            if (replaceById(list[i].children!)) return true;
          }
        }
        return false;
      };
      if (ts.templateId) {
        if (!replaceById(ts.templates)) {
          ElMessage.error('未找到对应页面节点');
          return;
        }
      } else {
        replaceRoot(ts.templateIndex);
      }
      await ts.renderTemplate();
      const after = this.getSnapshotTemplate();
      this.lastAutoHash = quickHash(JSON.stringify(after || {}));
      ElMessage.success('已恢复到版本（请手动保存或保存到后端以持久化）');
    },

    /** 20260321-开发-预览：sessionStorage + snapshotKey */
    previewVersion(row: PageVersionRecord) {
      let tpl: Template;
      try {
        tpl = JSON.parse(row.templateJson) as Template;
      } catch {
        ElMessage.error('版本数据损坏');
        return;
      }
      const display = tpl.previewDisplayMode === 'autoScale' ? 'autoScale' : 'original';
      const key = `yft_pv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      writePreviewHandoff(key, {
        templateData: tpl,
        display
      });
      const { href } = router.resolve({
        path: '/design/preview',
        query: { snapshotKey: key, id: tpl.id || '' }
      });
      window.open(href, '_blank');
    },

    startAutoSaveTimer() {
      this.stopAutoSaveTimer();
      const ms = this.getAutoIntervalMinutes() * 60 * 1000;
      this.autoTimer = setInterval(() => {
        void this.tryAutoSave();
      }, ms);
    },

    stopAutoSaveTimer() {
      if (this.autoTimer) {
        clearInterval(this.autoTimer);
        this.autoTimer = null;
      }
    },

    /** 20260321-开发-修改间隔后调用 */
    restartAutoSaveTimer() {
      this.stopAutoSaveTimer();
      this.startAutoSaveTimer();
    }
  }
});
