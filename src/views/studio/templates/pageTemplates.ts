/**
 * 页面模板库（文档 11 P1-T26-13 / §7.13 15.16）。
 * 登录 / 列表 / 详情 / 表单 / 仪表盘。20260922-chenweihua
 */

import type { ComponentSchema } from '../types/schema';
import {
  makeAvatar,
  makeButton,
  makeCard,
  makeDivider,
  makeFrame,
  makeInput,
  makeNav,
  makeRect,
  makeTable,
  makeTabs,
  makeText
} from './builders';

export interface PageTemplate {
  id: string;
  name: string;
  desc: string;
  /** 以左上角原点生成整页节点；id 每次新建 */
  build: (left: number, top: number) => ComponentSchema[];
}

export const PAGE_TEMPLATES: readonly PageTemplate[] = [
  {
    id: 'page-login',
    name: '登录页',
    desc: '居中卡片：账号 / 密码 / 登录',
    build(x, y) {
      const frame = makeFrame('登录页', x, y, 390, 844);
      const card = makeRect(x + 32, y + 200, 326, 360, '#ffffff', '登录卡片', 12);
      card.style = {
        ...card.style,
        shadow: [{ x: 0, y: 8, blur: 24, spread: 0, color: 'rgb(0 0 0 / 10%)' }]
      };
      return [
        frame,
        card,
        makeText('欢迎回来', x + 56, y + 232, 278, 28),
        makeText('请登录以继续', x + 56, y + 272, 278, 14, '#6b7280'),
        makeInput('请输入账号', x + 56, y + 320, 278, 38, '账号'),
        makeInput('请输入密码', x + 56, y + 380, 278, 38, '密码'),
        makeButton('登录', x + 56, y + 460, 278, 40, 'primary'),
        makeButton('忘记密码？', x + 56, y + 514, 120, 32, 'ghost')
      ];
    }
  },
  {
    id: 'page-list',
    name: '列表页',
    desc: '顶栏 + 搜索 + 表格',
    build(x, y) {
      return [
        makeFrame('列表页', x, y, 1280, 800),
        makeNav(['概览', '列表', '设置'], x + 24, y + 24, 400, 48),
        makeText('数据列表', x + 24, y + 96, 320, 24),
        makeInput('搜索名称…', x + 24, y + 140, 320, 36),
        makeButton('新建', x + 360, y + 140, 96, 36, 'primary'),
        makeTable(x + 24, y + 200, 1232, 520)
      ];
    }
  },
  {
    id: 'page-detail',
    name: '详情页',
    desc: '头像摘要 + 页签 + 信息卡',
    build(x, y) {
      return [
        makeFrame('详情页', x, y, 960, 720),
        makeAvatar(x + 32, y + 32, 56),
        makeText('陈伟华', x + 108, y + 36, 400, 22),
        makeText('产品经理 · 在职', x + 108, y + 68, 400, 14, '#6b7280'),
        makeButton('编辑', x + 820, y + 40, 96, 36, 'secondary'),
        makeDivider(x + 32, y + 112, 896),
        makeTabs(['基本信息', '权限', '日志'], x + 32, y + 132, 400, 44),
        makeCard('联系方式', '手机 · 邮箱 · 企业微信', x + 32, y + 200, 440, 140),
        makeCard('组织信息', '研发中心 · 设计组', x + 500, y + 200, 428, 140),
        makeCard('备注', '可在此补充业务说明或附件入口。', x + 32, y + 360, 896, 160)
      ];
    }
  },
  {
    id: 'page-form',
    name: '表单页',
    desc: '多字段表单 + 提交区',
    build(x, y) {
      return [
        makeFrame('表单页', x, y, 720, 780),
        makeText('新建申请', x + 40, y + 40, 400, 26),
        makeText('请填写以下信息后提交', x + 40, y + 80, 400, 14, '#6b7280'),
        makeInput('请输入标题', x + 40, y + 130, 640, 38, '标题'),
        makeInput('请选择类型', x + 40, y + 200, 640, 38, '类型'),
        makeInput('请输入说明', x + 40, y + 270, 640, 38, '说明'),
        makeInput('金额', x + 40, y + 340, 300, 38, '金额'),
        makeInput('截止日期', x + 380, y + 340, 300, 38, '截止日期'),
        makeDivider(x + 40, y + 420, 640),
        makeButton('提交', x + 464, y + 460, 100, 36, 'primary'),
        makeButton('取消', x + 580, y + 460, 100, 36, 'secondary')
      ];
    }
  },
  {
    id: 'page-dashboard',
    name: '仪表盘',
    desc: '导航 + 指标卡 + 表格',
    build(x, y) {
      return [
        makeFrame('仪表盘', x, y, 1440, 900),
        makeNav(['仪表盘', '项目', '报表', '设置'], x + 32, y + 24, 520, 48),
        makeText('工作台', x + 32, y + 100, 320, 26),
        makeCard('今日访问', '8,642', x + 32, y + 160, 280, 120),
        makeCard('转化率', '3.8%', x + 336, y + 160, 280, 120),
        makeCard('待办', '12', x + 640, y + 160, 280, 120),
        makeCard('告警', '2', x + 944, y + 160, 280, 120),
        makeText('近期项目', x + 32, y + 320, 320, 20),
        makeTable(x + 32, y + 360, 1376, 420)
      ];
    }
  }
];

export function findPageTemplate(id: string): PageTemplate | undefined {
  return PAGE_TEMPLATES.find(item => item.id === id);
}
