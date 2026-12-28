<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 7——专属审计程序模板 / checklist。
// 程序主体只读复用 special-catalog「special/overseas」P-01—P-10（方法/数据源/样本/风险），
// 另补 2 项境外专属程序（ovsb-chk-11/12）；勾选、执行人、结论与时间戳仅存前端内存，刷新复位。
import { computed } from 'vue';
import { NButton, NCheckbox, NInput, NPopconfirm, NProgress, NSelect } from 'naive-ui';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import { exportTableCsv, fileStamp, nowText } from '../../../demo/ext/depth-C10';
import { toastError, toastOk } from '../../../feedback';
import {
  OVS_CONCLUSION_MAP,
  OVS_CONCLUSION_OPTIONS,
  type OvsChecklistItem,
  buildOvsChecklist,
  getCheckState,
  resetOvsCheckState
} from './overseas-bench-data';

defineOptions({ name: 'OvsPrograms' });

const spec = getSpecialType('special/overseas');
const items = computed<OvsChecklistItem[]>(() => buildOvsChecklist(spec?.programs ?? []));

function stateOf(id: string) {
  return getCheckState(id);
}

const doneCount = computed(() => items.value.filter(i => stateOf(i.id).checked).length);
const recordedCount = computed(() => items.value.filter(i => stateOf(i.id).recordedAt).length);
const progress = computed(() => (items.value.length ? Math.round((doneCount.value / items.value.length) * 100) : 0));

function saveRecord(item: OvsChecklistItem): void {
  const st = stateOf(item.id);
  if (!st.executor.trim()) {
    toastError('请填写执行人');
    return;
  }
  if (!st.conclusion) {
    toastError('请选择执行结论');
    return;
  }
  st.recordedAt = nowText();
  st.checked = true;
  toastOk(`程序 ${item.programCode} 执行记录已保存（演示内存态，刷新复位）`);
}

function toggleCheck(item: OvsChecklistItem, checked: boolean): void {
  stateOf(item.id).checked = checked;
}

function resetAll(): void {
  resetOvsCheckState(items.value.map(i => i.id));
  toastOk('checklist 内存执行记录已复位');
}

function exportCsv(): void {
  exportTableCsv<OvsChecklistItem>(
    `境外审计程序checklist-${fileStamp()}.csv`,
    [
      { title: '演示编号', key: 'id' },
      { title: '程序编号', key: 'programCode' },
      { title: '程序名称', key: 'name' },
      { title: '审计方法', key: 'method' },
      { title: '数据来源', key: 'dataSource' },
      { title: '样本范围', key: 'sample' },
      { title: '针对风险', key: 'risk' },
      { title: '是否勾选', render: r => (stateOf(r.id).checked ? '是' : '否') },
      { title: '执行人', render: r => stateOf(r.id).executor },
      {
        title: '执行结论',
        render: r =>
          stateOf(r.id).conclusion ? OVS_CONCLUSION_MAP[stateOf(r.id).conclusion] || stateOf(r.id).conclusion : ''
      },
      { title: '备注', render: r => stateOf(r.id).note },
      { title: '记录时间', render: r => stateOf(r.id).recordedAt }
    ],
    items.value
  );
  toastOk(`已导出 ${items.value.length} 项审计程序（CSV，BOM，含内存执行记录）`);
}
</script>

<template>
  <section id="ovsb-sec-programs" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">7</span>
      <h3 class="ovsb-sec-title">境外专属审计程序模板与执行 Checklist</h3>
      <p class="ovsb-sec-desc">
        只读引用专项目录 P-01—P-10
        程序方法链，并补充国别安全应急、资料档案验收两项境外专属程序；执行留痕为前端内存态，刷新页面后复位。
      </p>
    </div>

    <div class="ovsb-card">
      <div class="ovsb-check-progress">
        <NProgress type="line" :percentage="progress" :height="10" class="ovsb-ud56f74dc" :show-indicator="false" />
        <span class="ovsb-chip primary">已勾选 {{ doneCount }}/{{ items.length }}</span>
        <span class="ovsb-chip">已留痕 {{ recordedCount }} 项</span>
        <span class="spacer ovsb-u0bb49dba" />
        <NButton size="small" @click="exportCsv">导出 Checklist CSV</NButton>
        <NPopconfirm @positive-click="resetAll">
          <template #trigger>
            <NButton size="small" type="warning" ghost>复位执行记录</NButton>
          </template>
          确认清空本页 checklist 的勾选、执行人与结论（仅演示内存态）？
        </NPopconfirm>
      </div>

      <div class="ovsb-table-wrap">
        <div class="ovsb-u51f7ddd6">
          <div class="ovsb-check-row head">
            <span>完成</span>
            <span>程序 / 方法</span>
            <span>执行人</span>
            <span>结论</span>
            <span>备注</span>
            <span>留痕 / 操作</span>
          </div>
          <div v-for="item in items" :key="item.id" class="ovsb-check-row">
            <NCheckbox :checked="stateOf(item.id).checked" @update:checked="(v: boolean) => toggleCheck(item, v)" />
            <div class="ovsb-check-main">
              <span class="name">
                <span class="ovsb-mono ovsb-ud67f2d01">{{ item.programCode }}</span>
                {{ item.name }}
                <span v-if="item.extra" class="ovsb-tag info ovsb-u697cdbae">境外补充</span>
              </span>
              <span class="method">{{ item.method }}</span>
              <span class="method">数据源：{{ item.dataSource }}｜样本：{{ item.sample }}｜风险：{{ item.risk }}</span>
            </div>
            <NInput v-model:value="stateOf(item.id).executor" size="small" placeholder="执行人" />
            <NSelect
              v-model:value="stateOf(item.id).conclusion"
              size="small"
              placeholder="选择结论"
              :options="OVS_CONCLUSION_OPTIONS"
            />
            <NInput v-model:value="stateOf(item.id).note" size="small" placeholder="底稿索引/备注（可选）" />
            <div class="ovsb-u585ffdc1">
              <NButton size="tiny" type="primary" @click="saveRecord(item)">保存记录</NButton>
              <span class="ovsb-mono">{{ stateOf(item.id).recordedAt || '未留痕' }}</span>
            </div>
          </div>
        </div>
      </div>
      <p class="ovsb-note">
        勾选与记录仅保存在当前页面内存（刷新复位），不写入后端、不改变专项目录中的程序种子；正式作业应在审计底稿系统中留痕。
      </p>
    </div>
  </section>
</template>
