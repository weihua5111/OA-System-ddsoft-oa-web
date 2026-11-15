<script setup lang="ts">
// 20261115-chenweihua：考试设置（默认参数 / 判分策略 / 角色权限矩阵 / 演示重置）。
// 依赖：demo/store、demo/mode、types/api/exam、ExPage。
// 约束：参数与角色矩阵即时生效（判分策略影响后续交卷）；后台态参数编辑待后端 settings 接口（只读提示）。
import type { ExamRole } from '@/types/api/exam';
import { EXAM_ROLE_LABEL } from '@/types/api/exam';
import { audit, db, pushToast, resetDemo } from './demo/store';
import { demoMode } from './demo/mode';
import ExPage from './components/ExPage.vue';

const menuKeys = [
  { key: 'dashboard', label: '工作台' },
  { key: 'questions', label: '题库管理' },
  { key: 'papers', label: '试卷管理' },
  { key: 'exams', label: '考试管理' },
  { key: 'candidates', label: '考生管理' },
  { key: 'monitor', label: '监考中心' },
  { key: 'grading', label: '阅卷中心' },
  { key: 'scores', label: '成绩管理' },
  { key: 'analytics', label: '统计分析' },
  { key: 'certificates', label: '证书管理' },
  { key: 'settings', label: '考试设置' },
  { key: 'logs', label: '操作日志' },
  { key: 'my-exams', label: '我的考试' },
  { key: 'my-scores', label: '我的成绩' },
  { key: 'my-certs', label: '我的证书' }
];
const roles = Object.keys(EXAM_ROLE_LABEL) as ExamRole[];

function toggleMatrix(role: ExamRole, key: string): void {
  if (!demoMode.value) {
    pushToast('warning', '后台模式下参数编辑待 settings 接口就绪');
    return;
  }
  const list = db.settings.roleMatrix[role];
  const idx = list.indexOf(key);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(key);
}
function hasMatrix(role: ExamRole, key: string): boolean {
  return db.settings.roleMatrix[role].includes(key);
}
function saveParams(): void {
  if (!demoMode.value) {
    pushToast('warning', '后台模式下参数编辑待 settings 接口就绪');
    return;
  }
  audit(
    '修改考试参数',
    '全局设置',
    `时长 ${db.settings.defaultDuration}，切屏 ${db.settings.defaultSwitchLimit}，多选 ${db.settings.multipleStrategy}`
  );
  pushToast('success', '参数已保存，立即生效');
}
</script>

<template>
  <ExPage title="考试设置" desc="默认参数 · 判分策略 · 角色权限矩阵">
    <template #actions>
      <NButton v-if="demoMode" size="small" @click="resetDemo">重置演示数据</NButton>
      <NButton size="small" type="primary" @click="saveParams">保存参数</NButton>
    </template>

    <div class="panel">
      <div class="panel-head"><h3>默认考试参数</h3></div>
      <NForm label-placement="top" size="small" class="param-form">
        <NFormItem label="默认作答时长(分钟)">
          <NInputNumber
            :value="db.settings.defaultDuration"
            :min="1"
            :max="600"
            @update:value="(v: any) => (db.settings.defaultDuration = v)"
          />
        </NFormItem>
        <NFormItem label="默认切屏上限">
          <NInputNumber
            :value="db.settings.defaultSwitchLimit"
            :min="0"
            :max="20"
            @update:value="(v: any) => (db.settings.defaultSwitchLimit = v)"
          />
        </NFormItem>
        <NFormItem label="多选判分策略">
          <NRadioGroup
            :value="db.settings.multipleStrategy"
            @update:value="(v: any) => (db.settings.multipleStrategy = v)"
          >
            <NRadioButton value="partial">漏选半分（错选零分）</NRadioButton>
            <NRadioButton value="strict">严格（漏选零分）</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="填空匹配">
          <NRadioGroup :value="db.settings.blankMatch" @update:value="(v: any) => (db.settings.blankMatch = v)">
            <NRadioButton value="ignoreCase">忽略大小写与空白</NRadioButton>
            <NRadioButton value="exact">精确匹配</NRadioButton>
          </NRadioGroup>
        </NFormItem>
      </NForm>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3>角色权限矩阵</h3>
        <span class="panel-hint">勾选即授权该角色访问对应功能（演示层切换视角后菜单按此收敛）</span>
      </div>
      <div class="matrix-wrap">
        <table class="matrix">
          <thead>
            <tr>
              <th>功能域</th>
              <th v-for="r in roles" :key="r">{{ EXAM_ROLE_LABEL[r] }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in menuKeys" :key="m.key">
              <td class="m-label">{{ m.label }}</td>
              <td v-for="r in roles" :key="r" class="m-cell">
                <NCheckbox
                  :checked="hasMatrix(r, m.key)"
                  :disabled="r === 'admin'"
                  @update:checked="toggleMatrix(r, m.key)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="matrix-hint">考试管理员默认拥有全部权限（不可取消）。</p>
    </div>
  </ExPage>
</template>

<style scoped>
.panel {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border-soft);
  border-radius: 6px;
  padding: 16px;
}
.panel-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ex-border-soft);
}
.panel-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.panel-hint {
  font-size: 12px;
  color: var(--ex-faint);
}
/* 20261115-chenweihua：默认参数四项按内容宽度排成一行，标签置顶避免左标签把整行撑爆 */
.param-form {
  display: grid;
  grid-template-columns: repeat(4, max-content);
  column-gap: 32px;
  align-items: start;
  /* 窄屏放不下时在参数区内部横向滚动，避免撑破面板 */
  overflow-x: auto;
}
.matrix-wrap {
  overflow-x: auto;
}
.matrix {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.matrix th,
.matrix td {
  border: 1px solid var(--ex-border-soft);
  padding: 6px 10px;
  text-align: center;
}
.matrix th {
  background: var(--ex-fill);
  font-weight: 600;
  color: var(--ex-text-2);
}
.m-label {
  text-align: left;
  color: var(--ex-text);
  white-space: nowrap;
}
.matrix-hint {
  font-size: 12px;
  color: var(--ex-faint);
  margin-top: 8px;
}
</style>
