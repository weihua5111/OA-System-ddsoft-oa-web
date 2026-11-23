/**
 * CRM模块 - API服务层
 * @author chenweihua
 * @date 2026-04-22
 *
 * 20261123-chenweihua：改为「演示/后台」双源网关。
 *   - demoMode = true ：返回 mockData / 内联静态演示数据（演示用，零后端依赖）
 *   - demoMode = false：走 /crm/** 契约（demo/backend.ts 适配），未接入的域返回空数据并 console 提示一次
 * 一键切换入口在 crm-shell 顶栏，状态持久化在 demo/mode.ts；关闭演示后不静默回退演示数据。
 */

import { moveCrmCustomerToPublic } from '@/service/api/crms';
import { CrmIndustryOptions } from './types';
import type {
  CrmContact,
  CrmContactQuery,
  CrmContract,
  CrmContractQuery,
  CrmCustomer,
  CrmCustomerFull,
  CrmCustomerQuery,
  CrmDashboardStats,
  CrmFollowupQuery,
  CrmFollowupRecord,
  CrmLead,
  CrmLeadQuery,
  CrmMarketing,
  CrmMarketingQuery,
  CrmOpportunity,
  CrmOpportunityQuery,
  CrmOrder,
  CrmOrderQuery,
  CrmProject,
  CrmProjectQuery,
  CrmPublicPoolCustomer,
  CrmPurchase,
  CrmPurchaseQuery,
  CrmSalesFunnel,
  CrmSalesRanking,
  CrmService,
  CrmServiceQuery,
  CrmTask,
  CrmTaskQuery,
  CrmWorkOrder,
  CrmWorkOrderQuery
} from './types';
import {
  allContacts,
  allCustomers,
  getMockCustomerDetail,
  getMockCustomerList,
  getMockDashboardStats,
  getMockFollowupList,
  getMockLeadList,
  getMockOpportunityList,
  getMockPublicPoolCustomers,
  getMockSalesFunnel,
  getMockSalesRanking
} from './mockData';
import * as backend from './demo/backend';
import { demoMode } from './demo/mode';
import { crmPending } from './demo/source';

// ==================== 客户管理 ====================

/** 获取客户列表 */
export function fetchCustomerList(params: CrmCustomerQuery) {
  if (!demoMode.value) return backend.customerPage(params).then(data => ({ data }));
  return new Promise<{ data: { rows: CrmCustomer[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockCustomerList(params) });
    }, 300);
  });
}

/** 获取客户详情 */
export function fetchCustomerDetail(id: string) {
  if (!demoMode.value) return backend.customerDetail(id).then(data => ({ data }));
  return new Promise<{ data: CrmCustomerFull | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockCustomerDetail(id) });
    }, 200);
  });
}

/** 保存客户 */
export function saveCustomer(data: Partial<CrmCustomer>) {
  if (!demoMode.value) return backend.customerSave(data).then(res => ({ data: res }));
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `cust_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除客户 */
export function deleteCustomer(id: string) {
  if (!demoMode.value) return backend.customerRemove(id).then(res => ({ data: res }));
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 转移客户负责人 */
export function transferCustomerOwner(id: string, newOwnerId: string) {
  if (!demoMode.value) return crmPending({ success: false }, `转移客户负责人(${id} → ${newOwnerId})`);
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

/** 放入公海池 */
export function moveToPublicPool(id: string) {
  if (!demoMode.value) return moveCrmCustomerToPublic(id).then(() => ({ data: { success: true } }));
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 300);
  });
}

// ==================== 公海池 ====================

/** 获取公海池客户列表 */
export function fetchPublicPoolCustomers(params: any) {
  if (!demoMode.value) return backend.publicPoolPage(params).then(data => ({ data }));
  return new Promise<{ data: { rows: CrmPublicPoolCustomer[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockPublicPoolCustomers(params) });
    }, 300);
  });
}

/** 抢取公海客户 */
export function grabCustomer(id: string) {
  if (!demoMode.value) return backend.poolClaim(id).then(data => ({ data }));
  return new Promise<{ data: { success: boolean; customerId?: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, customerId: id } });
    }, 500);
  });
}

// ==================== 仪表盘 ====================

/** 获取仪表盘统计数据 */
export function fetchDashboardStats() {
  // 工作台聚合口径（30+ 字段）尚未与 /crm/dashboard 的 VO 对齐，后台态先给空值，避免用错口径画错图
  if (!demoMode.value) return crmPending(null as unknown as CrmDashboardStats, '工作台统计(fetchDashboardStats)');
  return new Promise<{ data: CrmDashboardStats }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockDashboardStats() });
    }, 200);
  });
}

/** 获取销售漏斗 */
export function fetchSalesFunnel() {
  if (!demoMode.value) return crmPending<CrmSalesFunnel[]>([], '销售漏斗(fetchSalesFunnel)');
  return new Promise<{ data: CrmSalesFunnel[] }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockSalesFunnel() });
    }, 200);
  });
}

/** 获取销售排行 */
export function fetchSalesRanking() {
  if (!demoMode.value) return crmPending<CrmSalesRanking[]>([], '销售排行(fetchSalesRanking)');
  return new Promise<{ data: CrmSalesRanking[] }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockSalesRanking() });
    }, 200);
  });
}

// ==================== 联系人 ====================

/** 获取联系人列表 */
export function fetchContactList(params: CrmContactQuery) {
  return new Promise<{ data: { rows: CrmContact[]; total: number } }>(resolve => {
    setTimeout(() => {
      const filtered = allContacts.filter(c => {
        if (params.keyword) {
          const keyword = params.keyword.toLowerCase();
          if (!c.name.toLowerCase().includes(keyword) && !c.mobile.includes(keyword)) {
            return false;
          }
        }
        if (params.customerId && c.customerId !== params.customerId) {
          return false;
        }
        if (params.contactStatus && c.contactStatus !== params.contactStatus) {
          return false;
        }
        return true;
      });
      const total = filtered.length;
      const startIndex = (params.pageNo - 1) * params.pageSize;
      const rows = filtered.slice(startIndex, startIndex + params.pageSize);
      resolve({ data: { rows, total } });
    }, 200);
  });
}

/** 保存联系人 */
export function saveContact(data: Partial<CrmContact>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `contact_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除联系人 */
export function deleteContact(_id: string) {
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

// ==================== 跟进记录 ====================

/** 获取跟进记录列表 */
export function fetchFollowupList(params: CrmFollowupQuery) {
  return new Promise<{ data: { rows: CrmFollowupRecord[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockFollowupList(params) });
    }, 200);
  });
}

/** 保存跟进记录 */
export function saveFollowup(data: Partial<CrmFollowupRecord>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `followup_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 线索管理 ====================

/** 获取线索列表 */
export function fetchLeadList(params: CrmLeadQuery) {
  if (!demoMode.value) return backend.leadPage(params).then(data => ({ data }));
  return new Promise<{ data: { rows: CrmLead[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockLeadList(params) });
    }, 200);
  });
}

/** 保存线索 */
export function saveLead(data: Partial<CrmLead>) {
  if (!demoMode.value) return backend.leadSave(data).then(res => ({ data: res }));
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `lead_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除线索 */
export function deleteLead(id: string) {
  if (!demoMode.value) return backend.leadRemove(id).then(res => ({ data: res }));
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

/** 转化线索为客户 */
export function convertLead(id: string) {
  if (!demoMode.value) return backend.leadConvert(id).then(res => ({ data: res }));
  return new Promise<{ data: { success: boolean; customerId?: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, customerId: `cust_${Date.now()}` } });
    }, 500);
  });
}

// ==================== 商机管理 ====================

/** 获取商机列表 */
export function fetchOpportunityList(params: CrmOpportunityQuery) {
  if (!demoMode.value) return backend.opportunityPage(params).then(data => ({ data }));
  return new Promise<{ data: { rows: CrmOpportunity[]; total: number } }>(resolve => {
    setTimeout(() => {
      resolve({ data: getMockOpportunityList(params) });
    }, 200);
  });
}

/** 保存商机 */
export function saveOpportunity(data: Partial<CrmOpportunity>) {
  if (!demoMode.value) return backend.opportunitySave(data).then(res => ({ data: res }));
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `opp_${Date.now()}`, success: true } });
    }, 300);
  });
}

/** 删除商机 */
export function deleteOpportunity(id: string) {
  if (!demoMode.value) return backend.opportunityRemove(id).then(res => ({ data: res }));
  return new Promise<{ data: { success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true } });
    }, 200);
  });
}

// ==================== 合同管理 ====================

/** 获取合同列表 */
export function fetchContractList(params: CrmContractQuery) {
  return new Promise<{ data: { rows: CrmContract[]; total: number } }>(resolve => {
    setTimeout(() => {
      const filtered = allCustomers.slice(0, 20).map(c => ({
        id: `contract_${c.id}`,
        customerId: c.id,
        customerName: c.customerName,
        contractNo: `HT2026${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`,
        contractName: `${c.customerName}合作合同`,
        contractAmount: Math.floor(Math.random() * 500 + 10) * 10000,
        signedDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        expireDate: new Date(Date.now() + Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        contractStatus: 'effective',
        receivedAmount: Math.floor(Math.random() * 300) * 10000,
        unreceivedAmount: Math.floor(Math.random() * 200) * 10000,
        overdueAmount: Math.floor(Math.random() * 50) * 10000,
        paymentCycle: 'days_30',
        paymentMethods: ['银行转账'],
        paymentPlans: [],
        collectionRecords: [],
        invoiceRecords: [],
        createTime: new Date().toISOString(),
        createBy: '系统',
        updateTime: new Date().toISOString(),
        updateBy: '系统'
      }));

      let result = filtered;
      if (params.keyword) {
        const keyword = params.keyword.toLowerCase();
        result = result.filter(
          c => c.contractNo.toLowerCase().includes(keyword) || c.customerName.toLowerCase().includes(keyword)
        );
      }

      const total = result.length;
      const startIndex = (params.pageNo - 1) * params.pageSize;
      const rows = result.slice(startIndex, startIndex + params.pageSize);

      resolve({ data: { rows, total } });
    }, 200);
  });
}

/** 保存合同 */
export function saveContractApi(data: Partial<CrmContract>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `contract_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 订单管理 ====================

/** 获取订单列表 */
export function fetchOrderList(params: CrmOrderQuery) {
  return new Promise<{ data: { rows: CrmOrder[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmOrder[] = allCustomers.slice(0, 30).map((c, idx) => ({
        id: `order_${idx}`,
        orderNo: `DD${new Date().getFullYear()}${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`,
        customerId: c.id,
        customerName: c.customerName,
        orderAmount: Math.floor(Math.random() * 50 + 5) * 10000,
        paidAmount: Math.floor(Math.random() * 40 + 5) * 10000,
        status: 'completed',
        orderDate: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        deliveryAddress: c.city + c.address,
        contactName: c.contactName,
        contactPhone: c.contactPhone,
        items: [],
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString()
      }));

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 获取订单详情 */
export function fetchOrderDetail(_id: string) {
  return new Promise<{ data: CrmOrder | null }>(resolve => {
    setTimeout(() => {
      resolve({ data: null });
    }, 200);
  });
}

// ==================== 项目管理 ====================

/** 获取项目列表 */
export function fetchProjectList(params: CrmProjectQuery) {
  return new Promise<{ data: { rows: CrmProject[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmProject[] = allCustomers.slice(0, 20).map((c, idx) => ({
        id: `proj_${idx}`,
        projectName: `${c.customerName}信息化项目`,
        customerId: c.id,
        customerName: c.customerName,
        projectType: '信息化建设',
        status: 'in_progress',
        startDate: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        endDate: new Date(Date.now() + Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        projectManager: `项目经理${(idx % 5) + 1}`,
        teamMembers: ['开发', '测试', '产品'],
        progress: Math.floor(Math.random() * 80 + 10),
        budget: Math.floor(Math.random() * 200 + 50) * 10000,
        cost: Math.floor(Math.random() * 150 + 30) * 10000,
        milestones: [],
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString()
      }));

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 保存项目 */
export function saveProject(data: Partial<CrmProject>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `proj_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 任务管理 ====================

/** 获取任务列表 */
export function fetchTaskList(params: CrmTaskQuery) {
  return new Promise<{ data: { rows: CrmTask[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmTask[] = Array.from({ length: 30 }, (_, idx) => ({
        id: `task_${idx}`,
        taskTitle: ['完成方案文档', '客户拜访', '合同审批', '项目启动会', '月度汇报'][idx % 5],
        taskType: '销售任务',
        customerId: allCustomers[idx % allCustomers.length]?.id,
        customerName: allCustomers[idx % allCustomers.length]?.customerName,
        status: 'in_progress',
        priority: ['low', 'medium', 'high', 'urgent'][idx % 4] as any,
        assigneeId: 'owner_001',
        assigneeName: '张三',
        dueDate: new Date(Date.now() + (idx % 30) * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: '任务描述信息',
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString()
      }));

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 保存任务 */
export function saveTask(data: Partial<CrmTask>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `task_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 产品管理 ====================

/** 获取产品列表 */
export function fetchProductList(_params: any) {
  return new Promise<{ data: { rows: any[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows = [
        {
          id: 'p1',
          productName: 'CRM系统',
          productCode: 'CRM-001',
          category: 'software',
          standardPrice: 50000,
          status: 'active'
        },
        {
          id: 'p2',
          productName: 'ERP系统',
          productCode: 'ERP-001',
          category: 'software',
          standardPrice: 80000,
          status: 'active'
        },
        {
          id: 'p3',
          productName: 'OA办公系统',
          productCode: 'OA-001',
          category: 'software',
          standardPrice: 30000,
          status: 'active'
        },
        {
          id: 'p4',
          productName: '数据分析平台',
          productCode: 'BI-001',
          category: 'software',
          standardPrice: 60000,
          status: 'active'
        },
        {
          id: 'p5',
          productName: '人力资源系统',
          productCode: 'HR-001',
          category: 'software',
          standardPrice: 45000,
          status: 'active'
        }
      ];
      resolve({ data: { rows, total: rows.length } });
    }, 200);
  });
}

/** 保存产品 */
export function saveProduct(data: any) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `prod_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 服务管理 ====================

/** 获取服务列表 */
export function fetchServiceList(params: CrmServiceQuery) {
  return new Promise<{ data: { rows: CrmService[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmService[] = allCustomers.slice(0, 20).map((c, idx) => ({
        id: `svc_${idx}`,
        serviceNo: `FW${new Date().getFullYear()}${String(idx + 1).padStart(5, '0')}`,
        customerId: c.id,
        customerName: c.customerName,
        serviceType: '技术支持',
        status: 'completed',
        serviceContent: '系统使用培训和日常技术支持',
        serviceStaff: `技术人员${(idx % 3) + 1}`,
        serviceDate: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        satisfaction: Math.floor(Math.random() * 2 + 4),
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString()
      }));

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 保存服务 */
export function saveService(data: Partial<CrmService>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `svc_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 工单管理 ====================

/** 获取工单列表 */
export function fetchWorkOrderList(params: CrmWorkOrderQuery) {
  return new Promise<{ data: { rows: CrmWorkOrder[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmWorkOrder[] = allCustomers.slice(0, 25).map((c, idx) => ({
        id: `wo_${idx}`,
        workOrderNo: `GD${new Date().getFullYear()}${String(idx + 1).padStart(5, '0')}`,
        title: ['系统故障', '功能咨询', '数据处理', '权限申请', '需求变更'][idx % 5],
        customerId: c.id,
        customerName: c.customerName,
        contactName: c.contactName,
        contactPhone: c.contactPhone,
        category: '技术支持',
        priority: 'medium',
        status: 'resolved',
        content: '工单描述内容',
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString()
      }));

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 保存工单 */
export function saveWorkOrder(data: Partial<CrmWorkOrder>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `wo_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 营销管理 ====================

/** 获取营销活动列表 */
export function fetchMarketingList(params: CrmMarketingQuery) {
  return new Promise<{ data: { rows: CrmMarketing[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmMarketing[] = [
        {
          id: 'm1',
          campaignName: '春季促销活动',
          campaignType: '促销活动',
          status: 'completed',
          startDate: '2026-01-01',
          endDate: '2026-03-31',
          budget: 500000,
          actualCost: 480000,
          targetCount: 1000,
          reachCount: 85000,
          responseCount: 3200,
          conversionCount: 156,
          conversionRate: 4.88,
          channels: ['短信', '邮件', '微信'],
          createTime: '2025-12-01',
          updateTime: '2026-04-01'
        },
        {
          id: 'm2',
          campaignName: '新产品发布会',
          campaignType: '产品发布',
          status: 'ongoing',
          startDate: '2026-04-01',
          endDate: '2026-04-30',
          budget: 300000,
          actualCost: 150000,
          targetCount: 500,
          reachCount: 45000,
          responseCount: 1800,
          conversionCount: 89,
          conversionRate: 4.94,
          channels: ['线下活动', '直播'],
          createTime: '2026-03-15',
          updateTime: '2026-04-15'
        },
        {
          id: 'm3',
          campaignName: '客户回访计划',
          campaignType: '客户维护',
          status: 'planning',
          startDate: '2026-05-01',
          endDate: '2026-05-31',
          budget: 100000,
          actualCost: 0,
          targetCount: 300,
          reachCount: 0,
          responseCount: 0,
          conversionCount: 0,
          conversionRate: 0,
          channels: ['电话', '上门'],
          createTime: '2026-04-10',
          updateTime: '2026-04-10'
        }
      ];

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 保存营销活动 */
export function saveCampaign(data: Partial<CrmMarketing>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `mkt_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 采购管理 ====================

/** 获取采购列表 */
export function fetchPurchaseList(params: CrmPurchaseQuery) {
  return new Promise<{ data: { rows: CrmPurchase[]; total: number } }>(resolve => {
    setTimeout(() => {
      const rows: CrmPurchase[] = Array.from({ length: 20 }, (_, idx) => ({
        id: `pur_${idx}`,
        purchaseNo: `CG${new Date().getFullYear()}${String(idx + 1).padStart(5, '0')}`,
        supplierId: `sup_${idx}`,
        supplierName: `供应商${idx + 1}`,
        contactName: `联系人${(idx % 5) + 1}`,
        contactPhone: `138${String(Math.floor(Math.random() * 100000000)).padStart(8, '0')}`,
        totalAmount: Math.floor(Math.random() * 50 + 5) * 10000,
        paidAmount: Math.floor(Math.random() * 40 + 5) * 10000,
        status: 'completed',
        purchaseDate: new Date(Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        expectedDate: new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        items: [],
        createTime: new Date().toISOString(),
        updateTime: new Date().toISOString()
      }));

      const total = rows.length;
      const startIndex = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
      resolve({ data: { rows: rows.slice(startIndex, startIndex + (params.pageSize || 10)), total } });
    }, 200);
  });
}

/** 保存采购 */
export function savePurchase(data: Partial<CrmPurchase>) {
  return new Promise<{ data: { id: string; success: boolean } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { id: data.id || `pur_${Date.now()}`, success: true } });
    }, 300);
  });
}

// ==================== 高级分析 ====================

/** 获取高级分析数据 */
export function fetchAdvancedData() {
  return new Promise<{ data: any }>(resolve => {
    setTimeout(() => {
      const months = ['1月', '2月', '3月', '4月', '5月', '6月'];
      resolve({
        data: {
          salesForecast: months.map(month => ({
            month,
            predictedAmount: Math.floor(Math.random() * 200 + 100) * 10000,
            predictedCount: Math.floor(Math.random() * 20 + 10),
            confidence: Math.floor(Math.random() * 20 + 75)
          })),
          rfmAnalysis: allCustomers.slice(0, 20).map(c => ({
            customerId: c.id,
            customerName: c.customerName,
            rScore: Math.floor(Math.random() * 5 + 1),
            fScore: Math.floor(Math.random() * 5 + 1),
            mScore: Math.floor(Math.random() * 5 + 1),
            rfmLevel: ['重要价值', '重要发展', '重要保持', '重要挽留'][Math.floor(Math.random() * 4)] as any,
            totalScore: Math.floor(Math.random() * 12 + 3)
          })),
          funnelDiagnosis: [
            { stage: 'lead', stageName: '线索', count: 500, conversionRate: 100, avgDays: 0, lossRate: 0 },
            { stage: 'qualified', stageName: '合格', count: 280, conversionRate: 56, avgDays: 7, lossRate: 44 },
            { stage: 'opportunity', stageName: '商机', count: 150, conversionRate: 53.6, avgDays: 15, lossRate: 46.4 },
            { stage: 'proposal', stageName: '方案', count: 80, conversionRate: 53.3, avgDays: 10, lossRate: 46.7 },
            { stage: 'negotiation', stageName: '谈判', count: 45, conversionRate: 56.3, avgDays: 8, lossRate: 43.8 },
            { stage: 'contract', stageName: '合同', count: 30, conversionRate: 66.7, avgDays: 5, lossRate: 33.3 }
          ]
        }
      });
    }, 300);
  });
}

// ==================== 统计分析 ====================

/** 获取统计分析数据 */
export function fetchStatistics(_params: any) {
  // 分析口径依赖后端 /crm/summary 与多个统计 VO，联调前先返回空结构，页面显示空图而不是假数据
  if (!demoMode.value) {
    return crmPending({ trend: [], byIndustry: [], bySource: [] }, '数据分析(fetchStatistics)');
  }
  return new Promise<{ data: any }>(resolve => {
    setTimeout(() => {
      resolve({
        data: {
          trend: Array.from({ length: 12 }, (_, i) => ({
            month: `${i + 1}月`,
            revenue: Math.floor(Math.random() * 200 + 100) * 10000,
            customers: Math.floor(Math.random() * 20 + 10),
            contracts: Math.floor(Math.random() * 10 + 5)
          })),
          byIndustry: CrmIndustryOptions.slice(0, 8).map(ind => ({
            // 20261123-chenweihua：取字典 label（中文行业名）；原来把整个
            // {label,value} 对象塞进 industry，统计页行业列渲染成 [object Object]
            industry: ind.label,
            count: Math.floor(Math.random() * 30 + 5),
            amount: Math.floor(Math.random() * 500 + 100) * 10000
          })),
          bySource: [
            { source: '官网注册', count: 120, amount: 600 },
            { source: '展会获客', count: 85, amount: 850 },
            { source: '客户推荐', count: 60, amount: 900 },
            { source: '电话营销', count: 45, amount: 225 },
            { source: '网络推广', count: 40, amount: 320 },
            { source: '合作伙伴', count: 30, amount: 450 }
          ]
        }
      });
    }, 300);
  });
}

// ==================== 导出功能 ====================

/** 导出客户数据 */
export function exportCustomers(_params?: CrmCustomerQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/customers_export.xlsx' } });
    }, 500);
  });
}

/** 导出跟进记录 */
export function exportFollowups(_params?: CrmFollowupQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/followups_export.xlsx' } });
    }, 500);
  });
}

/** 导出商机数据 */
export function exportOpportunities(_params?: CrmOpportunityQuery) {
  return new Promise<{ data: { success: boolean; url: string } }>(resolve => {
    setTimeout(() => {
      resolve({ data: { success: true, url: '/temp/opportunities_export.xlsx' } });
    }, 500);
  });
}

// ==================== 事件总线 ====================

/** CRM模块事件总线 */
export interface CrmEventBus {
  /** 打开跟进记录新建表单（从客户详情页发起） */
  openFollowupForm: (params?: { customerId?: string; customerName?: string }) => void;
  /** 跟进记录保存成功 */
  followupSaved: () => void;
}

type EventCallback = (...args: any[]) => void;

class CrmEventBusImpl implements CrmEventBus {
  private events: Record<string, EventCallback[]> = {};

  on(event: string, callback: EventCallback) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(callback);
  }

  off(event: string, callback: EventCallback) {
    if (this.events[event]) {
      this.events[event] = this.events[event].filter(cb => cb !== callback);
    }
  }

  emit(event: string, ...args: any[]) {
    if (this.events[event]) {
      this.events[event].forEach(cb => cb(...args));
    }
  }

  openFollowupForm(params?: { customerId?: string; customerName?: string }) {
    this.emit('openFollowupForm', params);
  }

  followupSaved() {
    this.emit('followupSaved');
  }
}

export const crmEventBus = new CrmEventBusImpl();
