/**
 * 6 套白板模板，对齐 miro-whiteboard pro.js TEMPLATES。
 * 20260919-chenweihua
 */

import type { ComponentSchema } from '../types/schema';
import { makeConnector, makeDiamond, makeFrame, makeSticky, makeText, mixTowardWhite } from './builders';

export interface BoardTemplate {
  id: string;
  name: string;
  desc: string;
  /** 以左上角原点生成节点；id 每次新建 */
  build: (left: number, top: number) => ComponentSchema[];
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: 'retro',
    name: '团队复盘看板',
    desc: '三列：做得好 / 待改进 / 行动项',
    build(x, y) {
      const out: ComponentSchema[] = [makeText('团队复盘 · Sprint XX', x, y, 640, 34)];
      const cols = [
        { t: '做得好', c: '#C4E58A', items: ['需求澄清提前一周', '灰度发布零回滚', '文档同步及时'] },
        { t: '待改进', c: '#FFA9C0', items: ['评审排期偏紧', '埋点口径不统一'] },
        { t: '行动项', c: '#A6D8FF', items: ['补齐漏斗埋点', '固定评审窗口', '沉淀检查清单'] }
      ];
      cols.forEach((col, i) => {
        const cx = x + i * 460;
        out.push(makeFrame(col.t, cx, y + 70, 400, 620));
        out.push(makeText(col.t, cx + 20, y + 82, 360, 18, '#4c6fff'));
        col.items.forEach((it, k) => {
          out.push(makeSticky(it, cx + 34, y + 120 + k * 190, 330, 150, col.c, 16));
        });
      });
      return out;
    }
  },
  {
    id: 'journey',
    name: '用户旅程地图',
    desc: '阶段 × 行为/痛点/机会',
    build(x, y) {
      const stages = ['认知', '考虑', '注册', '首用', '留存', '推荐'];
      const rows = [
        {
          t: '用户行为',
          c: '#A6D8FF',
          accent: '#4c6fff',
          items: ['看到广告', '对比方案', '填写资料', '创建首个项目', '每周回访', '邀请同事']
        },
        { t: '情绪曲线', c: '#FFE082', accent: '#f2810c', items: ['好奇', '犹豫', '期待', '紧张', '满意', '自豪'] },
        {
          t: '痛点',
          c: '#FFA9C0',
          accent: '#e5484d',
          items: ['信息过载', '定价不清', '字段太多', '引导缺失', '提醒太频繁', '邀请入口深']
        },
        {
          t: '机会点',
          c: '#C4E58A',
          accent: '#30a46c',
          items: ['场景化落地页', '价格计算器', '第三方登录', '模板引导', '智能摘要', '一键邀请']
        }
      ];
      const out: ComponentSchema[] = [makeText('用户旅程地图', x, y, 720, 32)];
      stages.forEach((s, i) => {
        out.push(makeText(s, x + 200 + i * 240, y + 60, 200, 20, '#64748b'));
      });
      rows.forEach((r, ri) => {
        const ry = y + 110 + ri * 210;
        out.push(makeFrame(r.t, x, ry - 10, 1600, 190, r.accent));
        out.push(makeText(r.t, x + 16, ry, 140, 16, r.accent));
        r.items.forEach((it, i) => {
          out.push(makeSticky(it, x + 200 + i * 240, ry, 220, 150, r.c, 15));
        });
      });
      return out;
    }
  },
  {
    id: 'swot',
    name: 'SWOT 分析',
    desc: '优势 / 劣势 / 机会 / 威胁',
    build(x, y) {
      const q = [
        { t: 'S 优势', c: '#C4E58A', ox: 0, oy: 0, items: ['品牌口碑', '技术积累'] },
        { t: 'W 劣势', c: '#FFA9C0', ox: 520, oy: 0, items: ['渠道单一', '人力紧张'] },
        { t: 'O 机会', c: '#A6D8FF', ox: 0, oy: 460, items: ['政策红利', '海外市场'] },
        { t: 'T 威胁', c: '#FFD166', ox: 520, oy: 460, items: ['价格战', '替代产品'] }
      ];
      const out: ComponentSchema[] = [makeText('SWOT 分析', x, y, 520, 32)];
      q.forEach(g => {
        out.push(makeFrame(g.t, x + g.ox, y + 60 + g.oy, 480, 420));
        out.push(makeText(g.t, x + g.ox + 20, y + 72 + g.oy, 440, 18, '#4c6fff'));
        g.items.forEach((it, i) => {
          out.push(makeSticky(it, x + g.ox + 40, y + 120 + g.oy + i * 170, 400, 140, g.c, 16));
        });
      });
      return out;
    }
  },
  {
    id: 'agile',
    name: '敏捷看板',
    desc: '待办 / 进行中 / 评审 / 完成',
    build(x, y) {
      const cols = [
        { t: '待办 Backlog', items: ['登录改版', '消息中心', '权限矩阵'], c: '#FFE082' },
        { t: '进行中', items: ['画布性能优化', '评论功能'], c: '#A6D8FF' },
        { t: '评审中', items: ['导出 PDF'], c: '#FFC48A' },
        { t: '已完成', items: ['多页支持', '模板库'], c: '#C4E58A' }
      ];
      const out: ComponentSchema[] = [makeText('敏捷看板', x, y, 520, 32)];
      cols.forEach((c, i) => {
        const cx = x + i * 380;
        out.push(makeFrame(c.t, cx, y + 70, 340, 700));
        out.push(makeText(c.t, cx + 16, y + 82, 300, 18, '#4c6fff'));
        c.items.forEach((it, k) => {
          out.push(makeSticky(it, cx + 30, y + 120 + k * 170, 280, 140, c.c, 16));
        });
      });
      return out;
    }
  },
  {
    id: 'mindmap',
    name: '思维导图',
    desc: '中心主题 + 三级分支',
    build(x, y) {
      const out: ComponentSchema[] = [];
      const root = makeSticky('中心主题', x + 400, y + 300, 240, 120, '#C9B6FF', 20);
      out.push(root);
      const branchColors = ['#A6D8FF', '#8FE3D2', '#C4E58A', '#FFC48A'];
      ['方向一', '方向二', '方向三', '方向四'].forEach((t, i) => {
        const n = makeSticky(t, x + 760, y + 60 + i * 200, 200, 96, branchColors[i], 17);
        out.push(n);
        out.push(makeConnector(root.id, n.id, 'curve'));
        for (let k = 0; k < 2; k += 1) {
          const kn = makeSticky(
            '子主题',
            x + 1060,
            y + 20 + i * 200 + k * 110,
            180,
            84,
            mixTowardWhite(branchColors[i], 0.35),
            15
          );
          out.push(kn);
          out.push(makeConnector(n.id, kn.id, 'curve'));
        }
      });
      return out;
    }
  },
  {
    id: 'swimlane',
    name: '流程泳道图',
    desc: '角色 × 阶段的跨部门流程',
    build(x, y) {
      const lanes = [
        { t: '申请人', c: '#A6D8FF', steps: ['填写申请', '补充材料'] },
        { t: '主管', c: '#FFE082', steps: ['一审'] },
        { t: '财务', c: '#C4E58A', steps: ['预算校验', '付款'] },
        { t: '归档', c: '#D9D9E3', steps: ['存档', '通知申请人'] }
      ];
      const out: ComponentSchema[] = [makeText('报销审批流程', x, y, 620, 32)];
      let prev: ComponentSchema | null = null;
      lanes.forEach((l, li) => {
        const ly = y + 80 + li * 200;
        out.push(makeFrame(l.t, x, ly - 14, 1500, 176));
        out.push(makeText(l.t, x + 16, ly, 120, 16, '#4c6fff'));
        l.steps.forEach((s, si) => {
          const n = makeSticky(s, x + 40 + si * 300, ly + 10, 220, 120, l.c, 16);
          out.push(n);
          if (prev) out.push(makeConnector(prev.id, n.id, 'elbow', '#8b93a1'));
          prev = n;
        });
      });
      out.push(makeDiamond('材料不全?', x + 640, y + 480, 200, 100, '#FFA9C0', '#e5484d'));
      return out;
    }
  }
];

export function findBoardTemplate(id: string): BoardTemplate | undefined {
  return BOARD_TEMPLATES.find(item => item.id === id);
}
