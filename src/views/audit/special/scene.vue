<script setup lang="ts">
// 20261225-chenweihua：FE-W13-09 审计场景包中心。
// 场景卡片（类型标签 + 程序数）+ 分类筛选 + 详情抽屉（程序 / 底稿模板 / 模型 / 清单）+ JSON 导入导出（导入包持久化 localStorage）+ 一键实例化到项目（先调真实接口，成功后播放进度动效）。
// 数据出口：specialSceneApi。
import { computed, defineOptions, onMounted, onUnmounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialSceneApi } from '../api/special-scene-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  SCENE_CATEGORY_MAP,
  SCENE_CATEGORY_OPTIONS,
  type SceneCategory,
  type ScenePackage,
  type SceneProgram
} from '../demo/ext/special-scene';

defineOptions({ name: 'AuditSpecialScene' });

const loading = ref(false);
const err = ref('');
const rows = ref<ScenePackage[]>([]);

const query = reactive({ category: null as SceneCategory | null, keyword: '' });
/** 已应用的查询条件：点击「查询」或回车后才生效，避免输入过程中列表抖动 */
const applied = reactive({ category: null as SceneCategory | null, keyword: '' });

const IMPORT_STORAGE_KEY = 'audit:special:scene-imports:v1';

const projectOptions = [
  { label: 'PRJ-2026-01 · 华东智能制造基地股权投资', value: 'PRJ-2026-01' },
  { label: 'PRJ-2026-02 · 新能源产业链并购整合', value: 'PRJ-2026-02' },
  { label: 'PRJ-2026-03 · 软件与信息服务子公司增资', value: 'PRJ-2026-03' },
  { label: 'PRJ-2026-04 · 仓储物流设施重资产投资', value: 'PRJ-2026-04' },
  { label: 'PRJ-2026-05 · 新材料产业园参股项目', value: 'PRJ-2026-05' },
  { label: 'PRJ-2026-06 · 研发中心建设固定资产投资', value: 'PRJ-2026-06' },
  { label: 'PRJ-2026-07 · 海外资源开发项目参股投资', value: 'PRJ-2026-07' },
  { label: 'PRJ-2026-08 · 节能环保技术服务子公司投资', value: 'PRJ-2026-08' }
];

const filtered = computed(() => {
  const text = applied.keyword.trim().toLowerCase();
  return rows.value.filter(s => {
    if (applied.category && s.category !== applied.category) return false;
    if (text && ![s.name, s.code, s.typeLabel, s.description].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const stats = computed(() => ({
  total: rows.value.length,
  categories: new Set(rows.value.map(r => r.category)).size,
  programs: rows.value.reduce((s, r) => s + r.programCount, 0)
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const remote = await specialSceneApi.list({});
    // 本地导入的场景包覆盖同 ID 种子，其余追加
    const merged = new Map<string, ScenePackage>();
    [...remote, ...loadImportedScenes()].forEach(s => merged.set(s.id, s));
    rows.value = [...merged.values()];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  applied.category = query.category;
  applied.keyword = query.keyword;
}

function reset(): void {
  query.category = null;
  query.keyword = '';
  applied.category = null;
  applied.keyword = '';
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as ScenePackage | null });

async function openDetail(item: ScenePackage): Promise<void> {
  try {
    detail.item = await specialSceneApi.detail(item.id);
  } catch {
    // 本地导入的场景包不在演示内存库中，回退使用当前列表行数据
    if (item.builtIn) {
      toastError('场景详情加载失败，请刷新后重试');
      return;
    }
    detail.item = item;
  }
  detail.show = true;
}

// ---------------- 一键实例化 ----------------

const instModal = reactive({
  show: false,
  saving: false,
  progress: 0,
  scene: null as ScenePackage | null,
  projectCode: ''
});

let timer: number | undefined;

function openInstantiate(scene: ScenePackage): void {
  instModal.scene = scene;
  instModal.projectCode = projectOptions[0].value;
  instModal.progress = 0;
  instModal.saving = false;
  instModal.show = true;
}

async function confirmInstantiate(): Promise<void> {
  if (!instModal.scene) return;
  if (!instModal.projectCode) {
    toastError('请选择目标项目');
    return;
  }
  instModal.saving = true;
  try {
    await specialSceneApi.instantiate(instModal.scene.id, instModal.projectCode);
    timer = window.setInterval(() => {
      instModal.progress += 20;
      if (instModal.progress >= 100) {
        window.clearInterval(timer);
        timer = undefined;
        instModal.saving = false;
        instModal.show = false;
        toastOk('场景包已实例化到目标项目');
      }
    }, 160);
  } catch (e) {
    instModal.saving = false;
    toastError(e);
  }
}

function closeInstantiate(): void {
  if (timer) window.clearInterval(timer);
  timer = undefined;
  instModal.saving = false;
  instModal.show = false;
}

onUnmounted(() => {
  if (timer) window.clearInterval(timer);
});

// ---------------- 导入 / 导出（真实文件，导入包持久化到 localStorage） ----------------

const fileInput = ref<HTMLInputElement | null>(null);

function importScene(): void {
  fileInput.value?.click();
}

function timestamp(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function downloadJson(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function exportScene(item?: ScenePackage): void {
  try {
    if (item) {
      downloadJson(`审计场景包-${item.code}-${timestamp()}.json`, {
        format: 'ddsoft-audit-scene-package',
        version: 1,
        exportedAt: new Date().toISOString(),
        scene: item
      });
      toastOk(`场景包「${item.name}」已导出为 JSON 文件`);
      return;
    }
    const data = filtered.value.length ? filtered.value : rows.value;
    if (!data.length) {
      toastError('当前没有可导出的场景包');
      return;
    }
    downloadJson(`审计场景包清单-${timestamp()}.json`, {
      format: 'ddsoft-audit-scene-package-list',
      version: 1,
      exportedAt: new Date().toISOString(),
      total: data.length,
      scenes: data
    });
    toastOk(`已导出 ${data.length} 个场景包（JSON）`);
  } catch (e) {
    toastError(e);
  }
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

function normalizeScene(raw: unknown): ScenePackage | null {
  const r = asRecord(raw);
  if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const programs: SceneProgram[] = (Array.isArray(r.programs) ? r.programs : [])
    .map(p => {
      const pr = asRecord(p);
      return pr && typeof pr.code === 'string' && typeof pr.name === 'string'
        ? { code: pr.code, name: pr.name, purpose: typeof pr.purpose === 'string' ? pr.purpose : '' }
        : null;
    })
    .filter((p): p is SceneProgram => p !== null);
  const category =
    typeof r.category === 'string' && r.category in SCENE_CATEGORY_MAP ? (r.category as SceneCategory) : 'OTHER';
  return {
    id: r.id,
    code: typeof r.code === 'string' && r.code ? r.code : r.id,
    name: r.name,
    category,
    typeLabel: typeof r.typeLabel === 'string' ? r.typeLabel : '导入场景',
    programCount: typeof r.programCount === 'number' ? r.programCount : programs.length,
    description: typeof r.description === 'string' ? r.description : '',
    programs,
    workpapers: asStringArray(r.workpapers),
    models: asStringArray(r.models),
    checklists: asStringArray(r.checklists),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString().slice(0, 16).replace('T', ' '),
    builtIn: false
  };
}

function loadImportedScenes(): ScenePackage[] {
  try {
    const raw = window.localStorage.getItem(IMPORT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeScene).filter((s): s is ScenePackage => s !== null) : [];
  } catch {
    return [];
  }
}

function persistImportedScenes(list: ScenePackage[]): void {
  try {
    window.localStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    toastError(e);
  }
}

async function onImportFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!/\.json$/i.test(file.name) && file.type !== 'application/json') {
    toastError('请选择 JSON 格式的场景包文件');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    toastError('场景包文件不能超过 5MB');
    return;
  }
  try {
    const parsed: unknown = JSON.parse(await file.text());
    const record = asRecord(parsed);
    const scenesField = record?.scenes;
    let rawList: unknown[];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (Array.isArray(scenesField)) {
      rawList = scenesField;
    } else if (record?.scene) {
      rawList = [record.scene];
    } else {
      rawList = [parsed];
    }
    const imported = rawList.map(normalizeScene).filter((s): s is ScenePackage => s !== null);
    if (!imported.length) {
      toastError('文件内容不是有效的场景包（缺少 id / name 字段）');
      return;
    }
    const storedMap = new Map(loadImportedScenes().map(s => [s.id, s]));
    imported.forEach(s => storedMap.set(s.id, s));
    persistImportedScenes([...storedMap.values()]);

    const rowMap = new Map(rows.value.map(s => [s.id, s]));
    imported.forEach(s => rowMap.set(s.id, s));
    rows.value = [...rowMap.values()];
    toastOk(`成功导入 ${imported.length} 个场景包，已保存到本浏览器`);
  } catch (e) {
    toastError(e instanceof SyntaxError ? 'JSON 解析失败，请检查文件内容' : e);
  }
}
</script>

<template>
  <AuditPage title="审计场景包中心" desc="按业务场景复用审计程序、底稿模板、分析模型与资料清单">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="场景类别"
          clearable
          :options="SCENE_CATEGORY_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="场景名 / 类型 / 描述"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="importScene">导入场景包</NButton>
      <NButton size="small" @click="exportScene()">导出场景包</NButton>
      <input ref="fileInput" type="file" accept=".json,application/json" class="hidden-file" @change="onImportFile" />
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">场景包</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.categories }}</span>
        <span class="kpi-label">覆盖类别</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.programs }}</span>
        <span class="kpi-label">内置审计程序</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card-grid">
        <button v-for="scene in filtered" :key="scene.id" class="scene-card" @click="openDetail(scene)">
          <div class="card-top">
            <NTag size="small" :bordered="false" type="info">{{ SCENE_CATEGORY_MAP[scene.category] }}</NTag>
            <NTag size="tiny" :bordered="false">{{ scene.typeLabel }}</NTag>
          </div>
          <div class="scene-name">{{ scene.name }}</div>
          <div class="scene-desc">{{ scene.description }}</div>
          <div class="card-foot">
            <span>程序 {{ scene.programCount }} 项</span>
            <span class="mono">{{ scene.code }}</span>
          </div>
        </button>
        <div v-if="!filtered.length && !loading"><NEmpty description="暂无场景包" size="small" /></div>
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ SCENE_CATEGORY_MAP[detail.item.category] }}</NTag>
            <NTag size="small" :bordered="false">{{ detail.item.typeLabel }}</NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>场景说明</label>
          <p>{{ detail.item.description }}</p>
        </div>

        <div class="d-block">
          <label>审计程序（{{ detail.item.programs.length }}）</label>
          <div v-for="prog in detail.item.programs" :key="prog.code" class="prog-row">
            <div class="prog-head">
              <span class="mono">{{ prog.code }}</span>
              <span>{{ prog.name }}</span>
            </div>
            <div class="prog-purpose">{{ prog.purpose }}</div>
          </div>
        </div>

        <div class="d-cols">
          <div class="d-block">
            <label>底稿模板</label>
            <ul class="chip-list">
              <li v-for="wp in detail.item.workpapers" :key="wp">{{ wp }}</li>
            </ul>
          </div>
          <div class="d-block">
            <label>分析模型</label>
            <ul class="chip-list">
              <li v-for="model in detail.item.models" :key="model">{{ model }}</li>
            </ul>
          </div>
        </div>

        <div class="d-block">
          <label>资料清单</label>
          <ul class="chip-list">
            <li v-for="cl in detail.item.checklists" :key="cl">{{ cl }}</li>
          </ul>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="exportScene(detail.item)">导出</NButton>
            <NButton size="small" type="primary" @click="openInstantiate(detail.item)">一键实例化到项目</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="instModal.show"
      preset="card"
      :style="{ width: '520px' }"
      title="实例化场景包"
      :mask-closable="!instModal.saving"
      :closable="!instModal.saving"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>目标项目</label>
          <NSelect v-model:value="instModal.projectCode" size="small" :options="projectOptions" />
        </div>
      </div>
      <div v-if="instModal.saving" class="progress-block">
        <div class="bar-track bar-lg">
          <div class="bar-fill" :style="{ width: `${instModal.progress}%` }" />
        </div>
        <div class="score-note">正在复制程序、底稿模板与清单… {{ instModal.progress }}%</div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" :disabled="instModal.saving" @click="closeInstantiate">取消</NButton>
          <NButton size="small" type="primary" :loading="instModal.saving" @click="confirmInstantiate">
            确认实例化
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.hidden-file {
  display: none;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
}
.scene-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: left;
  cursor: pointer;
  min-width: 0;
}
.scene-card:hover {
  border-color: var(--pv-primary);
}
.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.scene-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.scene-desc {
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.55;
  min-width: 0;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty {
  padding: 24px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.d-cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.prog-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.prog-head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text);
}
.prog-purpose {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.chip-list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.progress-block {
  margin-top: 12px;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-lg {
  height: 8px;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.score-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>
