<script setup lang="ts">
// 20261225-chenweihua：FE-W13-09 审计场景包中心。
// 场景卡片（类型标签 + 程序数）+ 分类筛选 + 详情抽屉（程序 / 底稿模板 / 模型 / 清单）+ JSON 导入导出（导入包持久化 localStorage）+ 一键实例化到项目（先调真实接口，成功后播放进度动效）。
// 数据出口：specialSceneApi。
import { computed, defineOptions, onMounted, onUnmounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialSceneApi, specialSceneApi } from '../api/special-scene-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  SCENE_CATEGORY_MAP,
  SCENE_CATEGORY_OPTIONS,
  type SceneCategory,
  type ScenePackage,
  parseSceneImportPayload
} from '../demo/ext/special-scene';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialScene' });

const trails = createTraceMap();

interface InstRecord {
  id: string;
  sceneId: string;
  projectCode: string;
  createdAt: string;
  status: string;
}

const loading = ref(false);
const loadError = ref('');
const rows = ref<ScenePackage[]>([]);
const instRows = ref<InstRecord[]>([]);

const query = reactive({ category: null as SceneCategory | null, keyword: '' });
/** 已应用的查询条件：点击「查询」或回车后才生效，避免输入过程中列表抖动 */
const applied = reactive({ category: null as SceneCategory | null, keyword: '' });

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
  loadError.value = '';
  try {
    // 内置包、页面新建包与 localStorage 恢复的导入包同属演示内存库（specialSceneState）
    rows.value = await specialSceneApi.list({});
    instRows.value = await c10SpecialSceneApi.instantiationList();
  } catch (e) {
    loadError.value = errText(e);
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
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) {
    try {
      detail.item = await specialSceneApi.detail(id);
    } catch {
      /* 详情刷新失败时保留当前抽屉数据 */
    }
  }
  instRows.value = await c10SpecialSceneApi.instantiationList();
}

// ---------------- C10 场景包 / 程序 / 实例维护 ----------------

const formModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { code: '', name: '', category: 'FINANCE' as SceneCategory, typeLabel: '', description: '' }
});

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = { code: '', name: '', category: 'FINANCE', typeLabel: '', description: '' };
  formModal.show = true;
}

function openEdit(item: ScenePackage): void {
  formModal.editingId = item.id;
  formModal.form = {
    code: item.code,
    name: item.name,
    category: item.category,
    typeLabel: item.typeLabel,
    description: item.description
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  const msg = requireFields([{ label: '场景包名称', value: f.name }]);
  if (msg) {
    toastError(msg);
    return;
  }
  formModal.saving = true;
  try {
    if (formModal.editingId) {
      await c10SpecialSceneApi.sceneUpdate(formModal.editingId, { ...f });
      trails.push(formModal.editingId, '编辑场景包', { note: f.name });
      toastOk('场景包已更新');
      await refreshDetail(formModal.editingId);
    } else {
      const id = await c10SpecialSceneApi.sceneCreate({ ...f });
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增场景包', note: f.name }]);
      toastOk('场景包已新增（演示内存态，刷新复位）');
    }
    formModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    formModal.saving = false;
  }
}

async function removeScene(item: ScenePackage): Promise<void> {
  try {
    await c10SpecialSceneApi.sceneRemove(item.id);
    trails.push(item.id, '删除场景包', { note: item.name });
    toastOk(`场景包 ${item.code} 已删除`);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const programModal = reactive({
  show: false,
  saving: false,
  sceneId: '',
  index: -1,
  form: { code: '', name: '', purpose: '' }
});

function openProgramCreate(item: ScenePackage): void {
  programModal.sceneId = item.id;
  programModal.index = -1;
  programModal.form = { code: '', name: '', purpose: '' };
  programModal.show = true;
}

function openProgramEdit(item: ScenePackage, index: number): void {
  const p = item.programs[index];
  programModal.sceneId = item.id;
  programModal.index = index;
  programModal.form = { code: p.code, name: p.name, purpose: p.purpose };
  programModal.show = true;
}

async function submitProgram(): Promise<void> {
  const f = programModal.form;
  const msg = requireFields([
    { label: '程序编号', value: f.code },
    { label: '程序名称', value: f.name }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  programModal.saving = true;
  try {
    if (programModal.index >= 0) {
      await c10SpecialSceneApi.programUpdate(programModal.sceneId, programModal.index, { ...f });
      trails.push(programModal.sceneId, '编辑审计程序', { note: f.name });
    } else {
      await c10SpecialSceneApi.programAdd(programModal.sceneId, { ...f });
      trails.push(programModal.sceneId, '新增审计程序', { note: f.name });
    }
    toastOk('审计程序已保存');
    programModal.show = false;
    await load();
    await refreshDetail(programModal.sceneId);
  } catch (e) {
    toastError(e);
  } finally {
    programModal.saving = false;
  }
}

async function removeProgram(item: ScenePackage, index: number): Promise<void> {
  try {
    await c10SpecialSceneApi.programRemove(item.id, index);
    trails.push(item.id, '删除审计程序', { note: item.programs[index]?.name });
    toastOk('审计程序已删除');
    await load();
    await refreshDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

async function removeInstantiation(rec: InstRecord): Promise<void> {
  try {
    await c10SpecialSceneApi.instantiationRemove(rec.id);
    trails.push(rec.sceneId, '撤销实例化', { note: rec.projectCode });
    toastOk('实例化记录已撤销');
    await refreshDetail(rec.sceneId);
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空');
    return;
  }
  exportTableCsv(
    `审计场景包台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '场景名称', key: 'name' },
      { title: '类别', render: (r: ScenePackage) => SCENE_CATEGORY_MAP[r.category] },
      { title: '类型标签', key: 'typeLabel' },
      { title: '程序数', key: 'programCount' },
      { title: '底稿模板数', render: (r: ScenePackage) => r.workpapers.length },
      { title: '分析模型数', render: (r: ScenePackage) => r.models.length },
      { title: '资料清单数', render: (r: ScenePackage) => r.checklists.length },
      { title: '更新时间', key: 'updatedAt' },
      { title: '来源', render: (r: ScenePackage) => (r.builtIn ? '内置' : '本地导入/自建') },
      { title: '说明', key: 'description' }
    ],
    filtered.value
  );
  toastOk(`已导出 ${filtered.value.length} 个场景包（CSV）`);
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
    timer = window.setInterval(async () => {
      instModal.progress += 20;
      if (instModal.progress >= 100) {
        window.clearInterval(timer);
        timer = undefined;
        instModal.saving = false;
        instModal.show = false;
        trails.push(instModal.scene?.id || '', '实例化到项目', { note: instModal.projectCode });
        toastOk('场景包已实例化到目标项目');
        await load();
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
    // 格式 / 版本 / 必填 / 文件内重复 id 校验在数据层统一执行
    const { scenes } = parseSceneImportPayload(parsed);
    const result = await c10SpecialSceneApi.sceneImportMany(scenes);
    await load();
    toastOk(
      `成功导入 ${scenes.length} 个场景包（新增 ${result.added} / 更新 ${result.updated}），已进入场景库并持久化到本浏览器`
    );
  } catch (e) {
    toastError(e instanceof SyntaxError ? 'JSON 解析失败，请检查文件内容' : e);
  }
}
</script>

<template>
  <AuditPage title="审计场景包中心" desc="按业务场景复用审计程序、底稿模板、分析模型与资料清单">
    <PageAiAdvice page-key="special/scene" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="场景类别"
          clearable
          :options="SCENE_CATEGORY_OPTIONS"
          class="w-140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="场景名 / 类型 / 描述"
          clearable
          class="w-240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" @click="importScene">导入场景包</NButton>
      <NButton size="small" @click="exportScene()">导出 JSON</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增场景包</NButton>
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
        <span class="kpi-label">审计程序（含导入包）</span>
      </div>
    </div>

    <div v-if="loadError" class="err">加载失败：{{ loadError }}</div>

    <NSpin :show="loading">
      <div class="card-grid">
        <div v-for="scene in filtered" :key="scene.id" class="scene-card">
          <button type="button" class="card-main" @click="openDetail(scene)">
            <div class="card-top">
              <NTag size="small" :bordered="false" type="info">{{ SCENE_CATEGORY_MAP[scene.category] }}</NTag>
              <NTag size="tiny" :bordered="false">{{ scene.typeLabel }}</NTag>
              <NTag v-if="scene.imported" size="tiny" :bordered="false" type="success">本地导入</NTag>
            </div>
            <div class="scene-name">{{ scene.name }}</div>
            <div class="scene-desc">{{ scene.description }}</div>
            <div class="card-foot">
              <span>程序 {{ scene.programCount }} 项</span>
              <span class="mono">{{ scene.code }}</span>
            </div>
          </button>
          <div class="card-ops">
            <NButton size="tiny" text type="primary" @click="openDetail(scene)">详情</NButton>
            <NButton size="tiny" text type="primary" @click="openEdit(scene)">编辑</NButton>
            <NPopconfirm @positive-click="removeScene(scene)">
              <template #trigger>
                <NButton size="tiny" text type="error">删除</NButton>
              </template>
              确认删除场景包「{{ scene.name }}」？{{
                scene.imported ? '将同时删除本浏览器持久化的导入包。' : '仅作用于演示内存态（刷新复位）。'
              }}
            </NPopconfirm>
          </div>
        </div>
        <div v-if="!filtered.length && !loading" class="empty-card">
          <NEmpty description="暂无场景包，可新增或导入 JSON 场景包" size="small">
            <NButton size="small" type="primary" @click="openCreate">新增场景包</NButton>
          </NEmpty>
        </div>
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
          <label>
            审计程序（{{ detail.item.programs.length }}）
            <NButton size="tiny" quaternary type="primary" @click="openProgramCreate(detail.item)">新增程序</NButton>
          </label>
          <div v-for="(prog, pIdx) in detail.item.programs" :key="`${prog.code}-${pIdx}`" class="prog-row">
            <div class="prog-head">
              <span class="mono">{{ prog.code }}</span>
              <span class="prog-name">{{ prog.name }}</span>
              <span class="prog-ops">
                <NButton size="tiny" text type="primary" @click="openProgramEdit(detail.item!, pIdx)">编辑</NButton>
                <NPopconfirm @positive-click="removeProgram(detail.item!, pIdx)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除该审计程序？
                </NPopconfirm>
              </span>
            </div>
            <div class="prog-purpose">{{ prog.purpose || '—' }}</div>
          </div>
          <NEmpty v-if="!detail.item.programs.length" description="暂无审计程序，可新增维护" size="small">
            <NButton size="tiny" type="primary" @click="openProgramCreate(detail.item)">新增程序</NButton>
          </NEmpty>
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
            <li v-if="!detail.item.checklists.length" class="chip-empty">暂无资料清单</li>
          </ul>
        </div>

        <div class="d-block">
          <label>实例化记录（{{ instRows.filter(x => x.sceneId === detail.item?.id).length }}）</label>
          <div v-for="rec in instRows.filter(x => x.sceneId === detail.item?.id)" :key="rec.id" class="inst-row">
            <div class="inst-main">
              <span class="mono">{{ rec.projectCode }}</span>
              <span class="inst-time">{{ rec.createdAt }} · {{ rec.status }}</span>
            </div>
            <NPopconfirm @positive-click="removeInstantiation(rec)">
              <template #trigger>
                <NButton size="tiny" text type="error">撤销</NButton>
              </template>
              确认撤销该项目的场景实例化记录？
            </NPopconfirm>
          </div>
          <div v-if="!instRows.filter(x => x.sceneId === detail.item?.id).length" class="chip-empty">
            尚未实例化到项目
          </div>
        </div>

        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportScene(detail.item)">导出 JSON</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑场景包</NButton>
            <NButton size="small" type="warning" @click="openInstantiate(detail.item)">一键实例化到项目</NButton>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeScene(detail.item!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该场景包？{{
                detail.item.imported ? '将同时删除本浏览器持久化的导入包。' : '仅作用于演示内存态（刷新复位）。'
              }}
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑场景包' : '新增场景包'"
      class="w-580px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>场景编号</label>
          <NInput v-model:value="formModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>场景类别</label>
          <NSelect v-model:value="formModal.form.category" size="small" :options="SCENE_CATEGORY_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            场景名称
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.name" size="small" />
        </div>
        <div class="f-row span2">
          <label>类型标签</label>
          <NInput v-model:value="formModal.form.typeLabel" size="small" placeholder="如：专项审计 / IT 审计" />
        </div>
        <div class="f-row span2">
          <label>场景说明</label>
          <NInput v-model:value="formModal.form.description" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="programModal.show"
      preset="card"
      :title="programModal.index >= 0 ? '编辑审计程序' : '新增审计程序'"
      class="w-540px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            程序编号
            <i>*</i>
          </label>
          <NInput v-model:value="programModal.form.code" size="small" />
        </div>
        <div class="f-row">
          <label>
            程序名称
            <i>*</i>
          </label>
          <NInput v-model:value="programModal.form.name" size="small" />
        </div>
        <div class="f-row span2">
          <label>程序目的</label>
          <NInput v-model:value="programModal.form.purpose" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="programModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="programModal.saving" @click="submitProgram">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="instModal.show"
      preset="card"
      class="w-520px"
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
    <SpecialMethodPanel type-key="special/scene" />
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
.card-main {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: inherit;
  font: inherit;
  min-width: 0;
  flex: 1;
}
.card-ops {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.empty-card {
  grid-column: 1 / -1;
  padding: 24px;
  text-align: center;
}
.prog-head {
  flex-wrap: wrap;
}
.prog-name {
  flex: 1;
  min-width: 0;
}
.prog-ops {
  display: inline-flex;
  gap: 8px;
}
.chip-empty {
  font-size: 12px;
  color: var(--pv-muted);
  list-style: none;
}
.inst-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.inst-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.inst-time {
  font-size: 11px;
  color: var(--pv-muted);
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
</style>
