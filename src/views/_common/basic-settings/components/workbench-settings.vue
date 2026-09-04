<script setup lang="ts">
/**
 * 工作台设置组件
 * 控制 /wecom/workbench 工作台首页各卡片显示，
 * 并为「轮播横幅」提供绑定轮播图数据（来自 /portal/portal/carousel 列播轮列表）。
 * 20260821-重构：配置通过后端 API 持久化，不再使用 localStorage。
 */
import { onMounted, reactive, ref } from 'vue';
import { NCard, NButton, NSwitch, NSelect, NRadio, NRadioGroup, NColorPicker, NModal, NInput, useMessage } from 'naive-ui';

import {
  getWorkbenchCardConfig,
  setWorkbenchCardConfig,
  initWorkbenchConfig,
  type WorkbenchCardConfig
} from '@/views/wecom/components/workbench-config';
import { fetchActiveCarousels } from '@/service/api/carousel';
import { quickAppList, workbenchCategories, materialList } from '@/views/wecom/data';

const message = useMessage();

/** 卡片显示开关（基于已保存配置初始化，仅作前端展示，保存时才写回） */
const config = reactive<WorkbenchCardConfig>({ ...getWorkbenchCardConfig() });

/** 卡片配置项说明列表（仅含布尔开关字段；轮播图/栏目等扩展字段单独在对应行渲染） */
const rows: {
  key: Exclude<
    keyof WorkbenchCardConfig,
    | 'carouselId'
    | 'noticeCarouselId'
    | 'noticeColumns'
    | 'quickApps'
    | 'appCategoryIds'
    | 'materials'
    | 'materialView'
    | 'bannerColorMode'
    | 'bannerColor'
    | 'statSources'
    | 'cardLayout'
  >;
  label: string;
  desc: string;
}[] = [
  { key: 'searchCarousel', label: '轮播横幅', desc: '工作台顶部轮播横幅（问候+搜索栏）' },
  { key: 'banner', label: '纯色横幅', desc: '工作台顶部纯色横幅问候卡' },
  { key: 'statCards', label: '动态数据', desc: '待办/已办/抄送/消息 动态统计数据' },
  { key: 'todoCard', label: '待办数据', desc: '待办/待阅/通知 任务列表' },
  { key: 'noticeCard', label: '信息栏目', desc: '通知公告 + 重要信息' },
  { key: 'quickCard', label: '常用应用', desc: '常用功能快捷入口' },
  { key: 'calendarCard', label: '日历事项', desc: '月度日历与日程安排' },
  { key: 'appSection', label: '系统应用', desc: '按分类展示的系统应用区' },
  { key: 'materialCard', label: '常用资料', desc: '常用文件与资料' }
];

/** 轮播图下拉选项（数据来自 /portal/portal/carousel 列播轮列表，仅取启用状态） */
const carouselOptions = ref<{ label: string; value: string | number }[]>([]);
const carouselLoading = ref(false);

/** 信息栏目下拉选项（静态数据，后续对接后台通知栏目接口） */
const noticeColumnOptions: { label: string; value: string }[] = [
  { label: '通知公告', value: 'notice' },
  { label: '重要信息', value: 'important' }
];

/** 常用应用下拉选项（静态数据） */
const quickAppOptions: { label: string; value: number }[] = quickAppList.map(a => ({ label: a.name, value: a.id }));

/** 系统应用分类下拉选项（来自工作台应用分类静态数据） */
const categoryOptions: { label: string; value: number }[] = workbenchCategories.map(c => ({ label: c.name, value: c.id }));

/** 常用资料下拉选项（文件夹 + 文件的静态数据） */
const materialOptions: { label: string; value: number }[] = materialList.map(m => ({ label: m.name, value: m.id }));

async function loadCarousels() {
  carouselLoading.value = true;
  try {
    const list = await fetchActiveCarousels();
    carouselOptions.value = list.map(c => ({
      label: c.title || c.name || `轮播图${c.id}`,
      value: c.id as string | number
    }));
  } catch (error) {
    console.error(error);
    message.error('加载轮播图列表失败');
  } finally {
    carouselLoading.value = false;
  }
}

/** 动态数据-数据源管理弹窗 */
const showStatSourceDialog = ref(false);

/** 数据源编辑态（config 统一为 string，便于表格绑定） */
type StatSourceEdit = { id: string; name: string; enabled: boolean; config: string };

/** 保证数据源列表可用（列表项取自配置并浅拷贝，编辑时不影响已持久化数据） */
const statSources = ref<StatSourceEdit[]>(
  (config.statSources || []).map(s => ({ ...s, config: s.config ?? '' }))
);

/** 新增一个数据源行 */
function addStatSource() {
  statSources.value.push({ id: `src-${Date.now()}`, name: '新数据源', enabled: true, config: '' });
}

/** 删除指定数据源行（聚合源 all 不可删除） */
function removeStatSource(index: number) {
  statSources.value.splice(index, 1);
}

/** 保存全部卡片开关配置 */
async function save() {
  config.statSources = statSources.value.map(s => ({ ...s }));
  try {
    await setWorkbenchCardConfig(config);
    message.success('工作台设置已保存，刷新工作台后生效');
  } catch {
    message.error('工作台设置保存失败，请重试');
  }
}

/** 挂载时从后端加载配置并加载轮播图列表 */
onMounted(async () => {
  const loaded = await initWorkbenchConfig();
  Object.assign(config, loaded);
  loadCarousels();
});
</script>

<template>
  <div class="workbench-settings">
    <NCard title="工作台卡片显示" :bordered="false" class="wb-card">
      <p class="wb-desc">控制 /wecom/workbench 工作台首页各卡片是否显示，保存后进入工作台即可看到效果。</p>

      <div v-for="row in rows" :key="row.key" class="wb-row">
        <div class="wb-info">
          <span class="wb-name">{{ row.label }}</span>
          <span class="wb-tip">{{ row.desc }}</span>
        </div>
        <!-- 功能设置区：中间留白给扩展设置，仅「轮播横幅」行提供轮播图绑定下拉 -->
        <div class="wb-extend">
          <template v-if="row.key === 'searchCarousel'">
            <NSelect
              class="wb-carousel-select"
              :value="config.carouselId ?? null"
              :options="carouselOptions"
              :loading="carouselLoading"
              placeholder="选择绑定的轮播图（不选则使用默认图）"
              clearable
              filterable
              @update:value="v => (config.carouselId = (v as string | number | null) ?? null)"
            />
          </template>
          <!-- 纯色横幅行：配色模式（跟随系统主题色 / 指定颜色）+ 颜色选择器 -->
          <template v-else-if="row.key === 'banner'" class="wb-banner-color">
            <NRadioGroup v-model:value="config.bannerColorMode">
              <NRadio value="theme">跟随系统主题色</NRadio>
              <NRadio value="custom">指定颜色</NRadio>
            </NRadioGroup>
            <NColorPicker
              v-if="config.bannerColorMode === 'custom'"
              :value="config.bannerColor ?? null"
              :show-alpha="false"
              size="small"
              class="wb-color-picker"
              @update:value="v => (config.bannerColor = typeof v === 'string' ? v : undefined)"
            />
          </template>
          <!-- 信息栏目行：绑定轮播图 + 展示的信息栏目多选（flex 容器保证两个下拉左右间距） -->
          <template v-else-if="row.key === 'noticeCard'">
            <div class="wb-notice-extend">
              <NSelect
                class="wb-notice-carousel-select"
                :value="config.noticeCarouselId ?? null"
                :options="carouselOptions"
                :loading="carouselLoading"
                placeholder="选择绑定的轮播图"
                clearable
                filterable
                @update:value="v => (config.noticeCarouselId = (v as string | number | null) ?? null)"
              />
              <NSelect
                class="wb-column-select"
                :value="config.noticeColumns ?? []"
                :options="noticeColumnOptions"
                placeholder="选择展示的信息栏目（可多选）"
                multiple
                clearable
                filterable
                @update:value="v => (config.noticeColumns = (v as string[]) ?? [])"
              >
              </NSelect>
            </div>
          </template>
          <!-- 待办数据行：数据来源配置入口（驱动待办列表二级筛选 tab） -->
          <template v-else-if="row.key === 'todoCard'">
            <NButton size="small" @click="showStatSourceDialog = true">管理数据来源</NButton>
            <span class="wb-extend-hint">配置各系统待办数据来源，驱动待办列表的二级筛选与计数</span>
          </template>
          <!-- 常用应用行：选择展示的快捷应用（可多选搜索） -->
          <template v-else-if="row.key === 'quickCard'">
            <div class="wb-app-extend">
              <NSelect
                :value="config.quickApps ?? []"
                :options="quickAppOptions"
                placeholder="选择展示的常用应用（可多选）"
                multiple
                clearable
                filterable
                class="wb-wide-select"
                @update:value="v => (config.quickApps = (v as number[]) ?? [])"
              />
              <span class="wb-extend-hint">应用较多时工作台将分页显示</span>
            </div>
          </template>
          <!-- 系统应用行：选择展示的应用分类（可多选，选后只显示所选分类应用） -->
          <template v-else-if="row.key === 'appSection'">
            <div class="wb-app-extend">
              <NSelect
                :value="config.appCategoryIds ?? []"
                :options="categoryOptions"
                placeholder="选择展示的应用分类（可多选，不选默认展示全部分类）"
                multiple
                clearable
                filterable
                class="wb-wide-select"
                @update:value="v => (config.appCategoryIds = (v as number[]) ?? [])"
              />
              <span class="wb-extend-hint">选择后工作台仅展示所选分类的应用</span>
            </div>
          </template>
          <!-- 常用资料行：选择展示的文件夹/文件（可多选搜索）+ 默认布局 -->
          <template v-else-if="row.key === 'materialCard'">
            <div class="wb-material-extend">
              <NSelect
                :value="config.materials ?? []"
                :options="materialOptions"
                placeholder="选择展示的常用资料（文件夹/文件，可多选）"
                multiple
                clearable
                filterable
                class="wb-wide-select"
                @update:value="v => (config.materials = (v as number[]) ?? [])"
              />
              <!-- 默认布局独占第二行，占满整行宽度 -->
              <div class="wb-extend-inline">
                <span class="wb-extend-label">默认布局</span>
                <NRadioGroup v-model:value="config.materialView" size="small">
                  <NRadio value="list">列表</NRadio>
                  <NRadio value="grid">宫格</NRadio>
                </NRadioGroup>
                <span class="wb-extend-hint">设置后生效于工作台预览页面</span>
              </div>
            </div>
          </template>
        </div>
        <NSwitch class="wb-switch" :value="config[row.key]" @update:value="v => (config[row.key] = v as boolean)" />
      </div>

      <div class="wb-footer">
        <NButton type="primary" @click="save">保存设置</NButton>
      </div>
    </NCard>

    <!-- 待办数据-数据来源管理弹窗 -->
    <NModal v-model:show="showStatSourceDialog" preset="card" title="待办数据 · 数据来源" class="wb-source-modal">
      <p class="wb-source-desc">
        待办数据按「待办 / 待阅 / 通知」分类展示。此处配置参与聚合的异构系统数据源（如 人事系统 / ERP / 财务 等），
        各启用项会作为待办列表的二级筛选 tab；「全部」为聚合源，汇总所有启用的数据源。对接配置为后端联调预留。
      </p>
      <div class="wb-source-table">
        <div class="wb-source-row wb-source-head">
          <span>数据源名称</span>
          <span>启用</span>
          <span>对接配置（后端预留）</span>
          <span>操作</span>
        </div>
        <div v-for="(source, idx) in statSources" :key="source.id" class="wb-source-row">
          <NInput v-model:value="source.name" :disabled="source.id === 'all'" placeholder="如：人事系统" />
          <NSwitch v-model:value="source.enabled" :disabled="source.id === 'all'" />
          <NInput v-model:value="source.config" placeholder="请求地址 / 来源标识（可选，后端联调用）" />
          <NButton size="small" quaternary type="error" :disabled="source.id === 'all'" @click="removeStatSource(idx)">
            删除
          </NButton>
        </div>
        <div class="wb-source-add">
          <NButton size="small" @click="addStatSource">新增数据源</NButton>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.wb-card {
  max-width: 900px;
}
.wb-desc {
  margin: 0 0 20px;
  font-size: 13px;
  color: #8a8f99;
  line-height: 1.6;
}
.wb-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid #f2f3f5;
}
.wb-row:last-of-type {
  border-bottom: none;
}
.wb-info {
  flex: 0 0 180px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.wb-name {
  font-size: 14px;
  font-weight: 600;
  color: #1d1d1f;
}
.wb-tip {
  font-size: 12px;
  color: #a0a4ab;
}
/* 中间功能设置区：占用剩余空间，让右侧开关靠右对齐 */
.wb-extend {
  flex: 1;
  display: flex;
  justify-content: flex-start;
}
.wb-carousel-select {
  width: 320px;
  max-width: 100%;
}
.wb-banner-color {
  display: flex;
  align-items: center;
  gap: 12px;
}
.wb-notice-extend {
  display: flex;
  align-items: center;
  gap: 10px;
}
.wb-notice-carousel-select {
  width: 190px;
  max-width: 100%;
}
.wb-column-select {
  width: 190px;
  max-width: 100%;
}
/* 常用应用/系统应用/常用资料 行的扩展选择区 */
.wb-app-extend {
  display: flex;
  align-items: center;
  gap: 10px;
}
.wb-wide-select {
  width: 320px;
  max-width: 100%;
}
/* 常用资料扩展区：纵向排列，资料多选占第一行，默认布局占第二行（整行宽） */
.wb-material-extend {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  max-width: 100%;
}
.wb-color-picker {
  width: 90px;
}
.wb-extend-hint {
  font-size: 12px;
  color: #a0a4ab;
}
/* 「默认布局」选择组的内联横向排列 */
.wb-extend-inline {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wb-extend-label {
  font-size: 13px;
  color: #5c6068;
  white-space: nowrap;
}
.wb-switch {
  flex-shrink: 0;
}
.wb-source-modal {
  width: 760px;
  max-width: 92vw;
}
.wb-source-desc {
  margin: 0 0 14px;
  font-size: 13px;
  color: #8a8f99;
  line-height: 1.6;
}
.wb-source-table {
  border: 1px solid #eef0f3;
  border-radius: 8px;
  overflow: hidden;
}
.wb-source-row {
  display: grid;
  grid-template-columns: 180px 90px 1fr 80px;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  border-bottom: 1px solid #f2f3f5;
}
.wb-source-row:last-child {
  border-bottom: none;
}
.wb-source-head {
  background: var(--surface-bg-color);
  font-size: 13px;
  font-weight: 600;
  color: #4b5563;
}
.wb-source-add {
  padding: 10px 12px;
}
.wb-footer {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #f2f3f5;
  display: flex;
  justify-content: flex-end;
}
</style>