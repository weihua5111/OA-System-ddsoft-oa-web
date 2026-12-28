<script setup lang="ts">
// 20261227-chenweihua：境外审计标杆模块 9——本地 AI 研判卡。
// 确定性规则基于本目录演示数据与专项口径实时计算：风险提示（带数字）、证据核验清单、
// 报告提纲草稿，可导出 Word 报告 / Markdown 提纲；AI 只给建议，不修改任何业务事实。
import { computed } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import { nowText } from '../../../demo/ext/depth-C10';
import { type OvsEvidenceItem, buildOvsAiResult, buildOvsChecklist } from './overseas-bench-data';
import { catalogNumbers, exportOvsOutlineMarkdown, exportOvsWordReport } from './overseas-bench-actions';

defineOptions({ name: 'OvsAiCard' });

const spec = getSpecialType('special/overseas');
const catalog = computed(() => catalogNumbers(spec));
const checklist = computed(() => buildOvsChecklist(spec?.programs ?? []));
const ai = computed(() => buildOvsAiResult(catalog.value, checklist.value, nowText()));

function evidenceClass(status: OvsEvidenceItem['status']): string {
  if (status === '已具备') return 'ready';
  if (status === '待补充') return 'missing';
  return 'verify';
}

function levelText(level: 'HIGH' | 'MID' | 'LOW'): string {
  if (level === 'HIGH') return '高风险';
  if (level === 'MID') return '中风险';
  return '低风险';
}
</script>

<template>
  <section id="ovsb-sec-ai" class="ovsb-sec">
    <div class="ovsb-sec-head">
      <span class="ovsb-sec-no">8</span>
      <h3 class="ovsb-sec-title">本地 AI 研判与报告草稿</h3>
      <p class="ovsb-sec-desc">
        基于本页数据的确定性规则引擎（无后端调用、无模型伪造），输出带数字的风险提示、证据核验清单与报告提纲，可真实导出。
      </p>
    </div>

    <div class="ovsb-card ovsb-ue0209ba9">
      <div class="ovsb-banner-top ovsb-ufd235b03">
        <div class="ovsb-chips">
          <span class="ovsb-chip primary">Audit Copilot · 境外审计领域规则</span>
          <span class="ovsb-chip">生成时间 {{ ai.generatedAt }}</span>
          <span class="ovsb-chip warn">AI 只给建议、不修改业务事实</span>
        </div>
        <div class="ovsb-actions">
          <NButton size="small" type="primary" @click="exportOvsWordReport">导出 Word 报告草稿</NButton>
          <NButton size="small" ghost @click="exportOvsOutlineMarkdown">导出提纲 Markdown</NButton>
        </div>
      </div>

      <div class="ovsb-disclaimer ovsb-ufd2473c5">
        <span>
          说明：本卡为前端演示态确定性研判，所有数字均来自本目录 ovsb- 演示种子与 special-catalog
          专项台账实时求和；不调用后端或大模型，不写入、不修改任何台账、checklist 或既有 demo
          数据。关闭本卡不影响其余业务模块使用。
        </span>
      </div>

      <h4 class="ovsb-card-title">一、研判摘要</h4>
      <ul class="ovsb-u83a2fc38">
        <li v-for="(s, i) in ai.summary" :key="i" class="ovsb-u89049380">
          {{ s }}
        </li>
      </ul>

      <h4 class="ovsb-card-title">二、风险提示（规则命中，带数字与建议）</h4>
      <div class="ovsb-u9d3c6d2e">
        <div v-for="(r, i) in ai.risks" :key="i" class="ovsb-ai-risk" :class="r.level.toLowerCase()">
          <div class="t">
            <NTag
              size="tiny"
              :bordered="false"
              :type="r.level === 'HIGH' ? 'error' : r.level === 'MID' ? 'warning' : 'success'"
              class="ovsb-ud68045c3"
            >
              {{ levelText(r.level) }}
            </NTag>
            {{ r.title }}
          </div>
          <div class="e">
            <b class="ovsb-uc3f12445">证据：</b>
            {{ r.evidence }}
          </div>
          <div class="s">
            <b>建议：</b>
            {{ r.suggestion }}
          </div>
        </div>
      </div>

      <h4 class="ovsb-card-title">三、证据核验清单（已具备 / 待补充 / 需现场核验）</h4>
      <div class="ovsb-table-wrap ovsb-ufd258c87">
        <table class="ovsb-table ovsb-u73473bad">
          <thead>
            <tr>
              <th class="ovsb-ue389ba31">状态</th>
              <th>核验事项</th>
              <th class="ovsb-u4449b1ba">来源</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in ai.evidence" :key="i">
              <td>
                <span class="ovsb-evidence-status" :class="evidenceClass(e.status)">{{ e.status }}</span>
              </td>
              <td>{{ e.item }}</td>
              <td class="ovsb-note ovsb-u3c284788">{{ e.source }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h4 class="ovsb-card-title">四、报告提纲草稿（可导出 Word / Markdown）</h4>
      <div class="ovsb-outline">
        <div v-for="(o, i) in ai.outline" :key="i" class="ovsb-outline-item">
          <h4>{{ o.heading }}</h4>
          <ul>
            <li v-for="(p, j) in o.points" :key="j">{{ p }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
