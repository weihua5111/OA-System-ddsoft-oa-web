/**
 * CRM 统计卡片类型定义
 * @author chenweihua
 * @date 2026-12-21
 */
import type { Component } from 'vue';

/** 单个 KPI 统计卡片配置 */
export interface CrmKpiItem {
  /** 唯一标识，点击时通过 select 事件回传 */
  key: string;
  /** 指标名称 */
  label: string;
  /** 指标值（数字或已格式化字符串） */
  value: string | number;
  /** 副指标说明 */
  sub?: string;
  /** 主题色：primary 主题色 / info 信息蓝 / warning 警告橙 / danger 危险红 */
  tone?: 'primary' | 'info' | 'warning' | 'danger';
  /** 左侧图标组件（@vicons/ionicons5） */
  icon?: Component;
  /** 是否可点击（可点击时渲染为 button 并触发 select 事件） */
  clickable?: boolean;
  /** 可选的 0-100 进度值（如置信度），展示在卡片底部 */
  percent?: number;
}
