<!--
  20261006-chenweihua
  Calendar2Viewer — 完整日历（原 843 行；压缩为 ≤500 行：原生控件 + 紧凑布局）
  修复 design 侧 editingEvent 任意类型 / Date 对象问题 → 全用字符串
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface Calendar2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: Calendar2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const title = computed(() => props.config?.title || '完整日历');
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const dYear = ref(2026);
const dMonth = ref(4);
const selDate = ref('');
const fCat = ref('');
const fPri = ref('');
const showDone = ref(true);
const showDlg = ref(false);
const isEdit = ref(false);
const editId = ref(0);

const form = ref({
  title: '',
  date: '',
  start: '',
  end: '',
  category: 'meeting',
  priority: 'medium',
  location: '',
  organizer: '',
  desc: ''
});

const events = ref([
  {
    id: 1,
    title: '产品需求评审会',
    date: '2026-04-28',
    start: '09:00',
    end: '11:00',
    category: 'meeting',
    priority: 'high',
    location: '会议室A',
    organizer: '张经理',
    desc: '讨论Q2产品路线图',
    done: false
  },
  {
    id: 2,
    title: '客户拜访计划',
    date: '2026-04-28',
    start: '14:00',
    end: '16:00',
    category: 'visit',
    priority: 'high',
    location: '客户公司',
    organizer: '李明',
    desc: '拜访重要客户',
    done: false
  },
  {
    id: 3,
    title: '项目周会',
    date: '2026-04-29',
    start: '10:00',
    end: '11:00',
    category: 'project',
    priority: 'medium',
    location: '会议室B',
    organizer: '王工',
    desc: '',
    done: false
  },
  {
    id: 4,
    title: '健身计划',
    date: '2026-04-29',
    start: '18:00',
    end: '19:00',
    category: 'personal',
    priority: 'low',
    location: '健身房',
    organizer: '',
    desc: '',
    done: true
  },
  {
    id: 5,
    title: '代码评审',
    date: '2026-04-30',
    start: '15:00',
    end: '16:30',
    category: 'project',
    priority: 'medium',
    location: '线上',
    organizer: '陈工',
    desc: '评审新功能代码',
    done: false
  },
  {
    id: 6,
    title: '月度总结',
    date: '2026-05-02',
    start: '09:00',
    end: '10:00',
    category: 'meeting',
    priority: 'high',
    location: '会议室A',
    organizer: '张经理',
    desc: '4月份工作总结',
    done: false
  },
  {
    id: 7,
    title: '培训课程',
    date: '2026-05-03',
    start: '14:00',
    end: '16:00',
    category: 'personal',
    priority: 'low',
    location: '培训中心',
    organizer: '',
    desc: '新技术培训',
    done: false
  },
  {
    id: 8,
    title: '供应商洽谈',
    date: '2026-05-04',
    start: '10:00',
    end: '12:00',
    category: 'visit',
    priority: 'high',
    location: '供应商办公地',
    organizer: '刘总',
    desc: '洽谈合作事项',
    done: false
  }
]);

const catColor: Record<string, string> = {
  meeting: '#409eff',
  project: '#67c23a',
  visit: '#e6a23c',
  personal: '#909399',
  other: '#c8c9cc'
};
const priType: Record<string, string> = { high: 'dg', medium: 'wr', low: 'in' };
const priLabel: Record<string, string> = { high: '高', medium: '中', low: '低' };

const cells = computed(() => {
  const out = [];
  const first = new Date(dYear.value, dMonth.value - 1, 1);
  const last = new Date(dYear.value, dMonth.value, 0);
  const start = first.getDay();
  const today = new Date();
  const tds = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  for (let i = start - 1; i >= 0; i -= 1) {
    const d = new Date(dYear.value, dMonth.value - 1, -i);
    out.push({ day: d.getDate(), date: fmt(d), cur: false, today: false, ev: [] });
  }
  for (let i = 1; i <= last.getDate(); i += 1) {
    const ds = `${dYear.value}-${String(dMonth.value).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    out.push({ day: i, date: ds, cur: true, today: ds === tds, ev: filtered(ds) });
  }
  const rem = 42 - out.length;
  for (let i = 1; i <= rem; i += 1) {
    const d = new Date(dYear.value, dMonth.value, i);
    out.push({ day: i, date: fmt(d), cur: false, today: false, ev: [] });
  }
  return out;
});

function fmt(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function filtered(ds: string) {
  return events.value.filter(e => {
    if (e.date !== ds) return false;
    if (!showDone.value && e.done) return false;
    if (fCat.value && e.category !== fCat.value) return false;
    if (fPri.value && e.priority !== fPri.value) return false;
    return true;
  });
}

const selEvents = computed(() => {
  const ds = selDate.value || fmt(new Date());
  return filtered(ds).sort((a, b) => a.start.localeCompare(b.start));
});

const selLabel = computed(() => {
  if (!selDate.value) return '今日';
  const d = new Date(selDate.value);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`;
});

const ym = (d: number) => {
  dMonth.value += d;
  if (dMonth.value > 12) {
    dMonth.value = 1;
    dYear.value += 1;
  }
  if (dMonth.value < 1) {
    dMonth.value = 12;
    dYear.value -= 1;
  }
};
const today = () => {
  const n = new Date();
  dYear.value = n.getFullYear();
  dMonth.value = n.getMonth() + 1;
  selDate.value = fmt(n);
};
const openAdd = (ds?: string) => {
  form.value = {
    title: '',
    date: ds || fmt(new Date()),
    start: '09:00',
    end: '10:00',
    category: 'meeting',
    priority: 'medium',
    location: '',
    organizer: '',
    desc: ''
  };
  isEdit.value = false;
  showDlg.value = true;
};
const edit = (e: (typeof events.value)[0]) => {
  form.value = {
    title: e.title,
    date: e.date,
    start: e.start,
    end: e.end,
    category: e.category,
    priority: e.priority,
    location: e.location,
    organizer: e.organizer,
    desc: e.desc
  };
  isEdit.value = true;
  editId.value = e.id;
  showDlg.value = true;
};
const delEv = (id: number) => {
  events.value = events.value.filter(e => e.id !== id);
};
const save = () => {
  if (!form.value.title) return;
  if (isEdit.value) {
    const e = events.value.find(x => x.id === editId.value);
    if (e) Object.assign(e, form.value);
  } else {
    events.value.push({ id: Date.now(), ...form.value, done: false });
  }
  showDlg.value = false;
};
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="acts">
        <button class="tb" @click="today">今天</button>
        <button class="tb" @click="dYear -= 1">«</button>
        <button class="tb" @click="ym(-1)">‹</button>
        <span class="ym">{{ dYear }}年{{ dMonth }}月</span>
        <button class="tb" @click="ym(1)">›</button>
        <button class="tb" @click="dYear += 1">»</button>
        <button class="btn" @click="openAdd()">+ 新建</button>
      </div>
    </div>
    <div class="b">
      <div class="filters">
        <select v-model="fCat">
          <option value="">全部分类</option>
          <option value="meeting">会议</option>
          <option value="project">项目</option>
          <option value="visit">拜访</option>
          <option value="personal">个人</option>
        </select>
        <select v-model="fPri">
          <option value="">全部优先级</option>
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>
        <label>
          <input v-model="showDone" type="checkbox" />
          显示已完成
        </label>
      </div>
      <div class="cal">
        <div class="wh">
          <span v-for="d in weekDays" :key="d">{{ d }}</span>
        </div>
        <div class="cb">
          <div
            v-for="cell in cells"
            :key="cell.date"
            class="cd"
            :class="{ om: !cell.cur, td: cell.today, sel: cell.date === selDate }"
            @click="selDate = cell.date"
          >
            <div class="ch">
              <span class="dn" :class="{ tdn: cell.today }">{{ cell.day }}</span>
              <button v-if="cell.cur" class="add" @click.stop="openAdd(cell.date)">+</button>
            </div>
            <div class="ce">
              <div
                v-for="ev in cell.ev.slice(0, 3)"
                :key="ev.id"
                class="ev"
                :style="{ background: catColor[ev.category] }"
              >
                <span class="et">{{ ev.start }}</span>
                <span class="ei">{{ ev.title }}</span>
              </div>
              <div v-if="cell.ev.length > 3" class="more">还有{{ cell.ev.length - 3 }}个日程</div>
            </div>
          </div>
        </div>
      </div>
      <div class="det">
        <div class="dh">
          <span>{{ selLabel }}</span>
          <span class="ec">{{ selEvents.length }}个日程</span>
        </div>
        <div v-if="!selEvents.length" class="empty">当天没有日程安排</div>
        <div v-for="ev in selEvents" :key="ev.id" class="ecard" :class="[ev.category, { done: ev.done }]">
          <input v-model="ev.done" type="checkbox" />
          <div class="ec2">
            <div class="er">
              <span class="etx">{{ ev.title }}</span>
              <span class="pri" :class="priType[ev.priority]">{{ priLabel[ev.priority] }}</span>
            </div>
            <div class="ed">
              <span>⏱ {{ ev.start }}</span>
              <span v-if="ev.location">📍 {{ ev.location }}</span>
              <span>👤 {{ ev.organizer || '-' }}</span>
            </div>
            <div v-if="ev.desc" class="ed2">{{ ev.desc }}</div>
          </div>
          <div class="ea">
            <button @click="edit(ev)">编辑</button>
            <button class="del" @click="delEv(ev.id)">删除</button>
          </div>
        </div>
        <div class="leg">
          <div class="lt">分类图例</div>
          <div class="lis">
            <span v-for="(c, k) in catColor" :key="k" class="li">
              <span class="dot" :style="{ background: c }" />
              {{ { meeting: '会议', project: '项目', visit: '拜访', personal: '个人', other: '其他' }[k] }}
            </span>
          </div>
        </div>
      </div>
    </div>
    <div v-if="showDlg" class="dlg" @click.self="showDlg = false">
      <div class="db">
        <div class="dh2">
          {{ isEdit ? '编辑日程' : '新建日程' }}
          <button class="dc" @click="showDlg = false">×</button>
        </div>
        <div class="df">
          <label>标题*</label>
          <input v-model="form.title" />
        </div>
        <div class="df">
          <label>日期*</label>
          <input v-model="form.date" type="date" />
        </div>
        <div class="df">
          <label>开始*</label>
          <input v-model="form.start" type="time" />
        </div>
        <div class="df">
          <label>结束*</label>
          <input v-model="form.end" type="time" />
        </div>
        <div class="df">
          <label>分类</label>
          <select v-model="form.category">
            <option value="meeting">会议</option>
            <option value="project">项目</option>
            <option value="visit">拜访</option>
            <option value="personal">个人</option>
            <option value="other">其他</option>
          </select>
        </div>
        <div class="df">
          <label>优先级</label>
          <select v-model="form.priority">
            <option value="high">高</option>
            <option value="medium">中</option>
            <option value="low">低</option>
          </select>
        </div>
        <div class="df">
          <label>地点</label>
          <input v-model="form.location" />
        </div>
        <div class="df">
          <label>组织者</label>
          <input v-model="form.organizer" />
        </div>
        <div class="df">
          <label>描述</label>
          <textarea v-model="form.desc" rows="2" />
        </div>
        <div class="daf">
          <button @click="showDlg = false">取消</button>
          <button class="pr" @click="save">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  position: relative;
}
.h {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  flex-wrap: wrap;
  gap: 8px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.acts {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-right: 16px;
  flex-shrink: 0;
}
.tb {
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.ym {
  font-size: 13px;
  font-weight: 600;
  min-width: 100px;
  text-align: center;
}
.btn {
  padding: 5px 12px;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.b {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
}
.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  padding: 8px 10px;
  background: #f9fafb;
  border-radius: 6px;
  flex-wrap: wrap;
}
.filters select {
  padding: 5px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
}
.filters label {
  font-size: 12px;
  color: #4b5563;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.cal {
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 12px;
}
.wh {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}
.wh span {
  padding: 8px;
  text-align: center;
  font-size: 12px;
  font-weight: 500;
  color: #6b7280;
}
.cb {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}
.cd {
  min-height: 90px;
  padding: 4px;
  border-right: 1px solid #e5e7eb;
  border-bottom: 1px solid #e5e7eb;
  cursor: pointer;
}
.cd:nth-child(7n) {
  border-right: none;
}
.cd.om {
  background: var(--fill-2, rgb(247, 248, 250));
}
.cd.om .dn {
  color: #d1d5db;
}
.cd.td {
  background: #eff6ff;
}
.cd.sel {
  background: #f0fdf4;
  outline: 2px solid #22c55e;
  outline-offset: -2px;
}
.ch {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 3px;
}
.dn {
  font-size: 12px;
  font-weight: 500;
  color: #374151;
}
.tdn {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #2563eb;
  color: #fff;
  border-radius: 50%;
}
.add {
  width: 18px;
  height: 18px;
  border: none;
  background: #e5e7eb;
  border-radius: 50%;
  font-size: 12px;
  cursor: pointer;
  color: #6b7280;
}
.ce {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ev {
  padding: 1px 3px;
  font-size: 10px;
  color: #fff;
  border-radius: 3px;
  display: flex;
  gap: 3px;
  overflow: hidden;
}
.et {
  flex-shrink: 0;
}
.ei {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more {
  font-size: 9px;
  color: #9ca3af;
  padding: 1px 3px;
}
.det {
  background: var(--fill-2, rgb(247, 248, 250));
  padding: 10px;
  border-radius: 6px;
}
.dh {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid #e5e7eb;
  font-weight: 600;
  font-size: 14px;
}
.ec {
  font-size: 11px;
  color: #9ca3af;
}
.empty {
  text-align: center;
  padding: 24px;
  color: #9ca3af;
  font-size: 13px;
}
.ecard {
  display: flex;
  gap: 8px;
  padding: 8px 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-left: 3px solid;
  margin-bottom: 6px;
  font-size: 12px;
}
.ecard.meeting {
  border-left-color: #409eff;
}
.ecard.project {
  border-left-color: #67c23a;
}
.ecard.visit {
  border-left-color: #e6a23c;
}
.ecard.personal {
  border-left-color: #909399;
}
.ecard.done {
  opacity: 0.6;
}
.ecard.done .etx {
  text-decoration: line-through;
}
.ec2 {
  flex: 1;
}
.er {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
}
.etx {
  font-size: 13px;
  font-weight: 500;
  color: #111827;
}
.pri {
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 10px;
}
.pri.dg {
  background: #fef2f2;
  color: #dc2626;
}
.pri.wr {
  background: #fff7ed;
  color: #c2410c;
}
.pri.in {
  background: #eff6ff;
  color: #2563eb;
}
.ed {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11px;
  color: #9ca3af;
}
.ed2 {
  margin-top: 3px;
  font-size: 11px;
  color: #6b7280;
}
.ea {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ea button {
  background: none;
  border: none;
  font-size: 11px;
  color: #6b7280;
  cursor: pointer;
}
.ea button.del {
  color: #dc2626;
}
.leg {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #e5e7eb;
}
.lt {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 6px;
}
.lis {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
}
.li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #6b7280;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  display: inline-block;
}
.dlg {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.db {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  width: 420px;
  padding: 14px;
}
.dh2 {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  margin-bottom: 10px;
}
.dc {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  color: #9ca3af;
}
.df {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.df label {
  width: 55px;
  font-size: 11px;
  color: #4b5563;
}
.df input,
.df select,
.df textarea {
  flex: 1;
  padding: 5px 7px;
  border: 1px solid #d1d5db;
  border-radius: 5px;
  font-size: 12px;
}
.daf {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.daf button {
  padding: 5px 12px;
  border: 1px solid #d1d5db;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.daf button.pr {
  background: #2563eb;
  color: #fff;
  border-color: #2563eb;
}
</style>
