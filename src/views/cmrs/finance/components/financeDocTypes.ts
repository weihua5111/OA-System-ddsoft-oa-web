/**
 * 财务单据类型
 *
 * 20261027-chenweihua：回款单 / 退款单 / 报销单三者的详情页是同一套骨架，
 * 类型定义单独放一个文件 —— `<script setup>` 里不允许写 export，
 * 而入口页与详情组件都要引用这个类型。
 */
export type FinanceDocType = 'payment' | 'refund' | 'reimbursement';
