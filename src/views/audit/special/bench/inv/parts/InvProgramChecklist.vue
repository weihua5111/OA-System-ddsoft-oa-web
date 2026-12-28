<script setup lang="ts">
// 20261227：投资后评价 L1 —— 专属审计程序模板/checklist。
// 勾选、执行人、结论仅存父组件内存态（刷新复位），由父组件统一供 Word 导出读取。
import { computed } from 'vue';
import { NButton, NCheckbox, NInput, NProgress } from 'naive-ui';
import type { InvCheckItem, InvCheckState } from '../inv-bench-data';

const props = defineProps<{
  items: InvCheckItem[];
  state: Record<string, InvCheckState>;
  update: (id: string, patch: Partial<InvCheckState>) => void;
  reset: () => void;
}>();

const doneCount = computed(() => props.items.filter(i => props.state[i.id]?.checked).length);
const percent = computed(() => (props.items.length ? Math.round((doneCount.value / props.items.length) * 100) : 0));

function st(id: string): InvCheckState {
  return props.state[id] || { checked: false, executor: '', conclusion: '', at: '' };
}
</script>

<template>
  <section id="ib-checklist" class="ib-card">
    <div class="ib-card-hd">
      <div class="ib-chk-info">
        <h3 class="ib-card-title">⑥ 投资后评价专属审计程序模板（可勾选执行）</h3>
        <div class="ib-card-sub">
          程序来源：专项目录 P-01～P-10 与标杆专属 INV-01/02；执行记录为前端演示内存态，刷新页面后复位。
        </div>
        <div class="ib-chk-progress-row">
          <NProgress type="line" :percentage="percent" :height="8" class="ib-flex-1" />
          <span class="ib-num ib-strong ib-fs-12">{{ doneCount }}/{{ items.length }}（{{ percent }}%）</span>
        </div>
      </div>
      <div class="ib-card-actions">
        <NButton size="small" @click="reset">恢复初始演示记录</NButton>
      </div>
    </div>

    <div>
      <div v-for="item in items" :key="item.id" class="ib-chk-item">
        <div>
          <div class="ib-chk-title">
            <NCheckbox
              :checked="st(item.id).checked"
              @update:checked="(v: boolean) => update(item.id, { checked: v })"
            />
            <span class="ib-tag ib-tag-info">{{ item.code }}</span>
            <span>{{ item.title }}</span>
            <span v-if="item.required" class="ib-tag ib-tag-error">必做</span>
            <span v-else class="ib-tag ib-tag-default">选做</span>
          </div>
          <div class="ib-chk-proc">{{ item.procedure }}</div>
          <div class="ib-chk-src">依据：{{ item.source }}</div>
        </div>

        <div class="ib-chk-fields">
          <NInput
            size="small"
            :value="st(item.id).executor"
            placeholder="执行人（如：审计组-陈某）"
            @update:value="(v: string) => update(item.id, { executor: v })"
          />
          <NInput
            size="small"
            type="textarea"
            :rows="2"
            :value="st(item.id).conclusion"
            placeholder="执行结论 / 底稿索引"
            @update:value="(v: string) => update(item.id, { conclusion: v })"
          />
          <span class="ib-muted ib-fs-11">
            {{ st(item.id).at ? `最近记录：${st(item.id).at}` : '尚未记录执行时间' }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
