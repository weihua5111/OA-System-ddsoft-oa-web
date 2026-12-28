/**
 * 20261227：专项审计 2.0 —— 分区 D（IT 与数据 + 舞弊与合规）11 类专项方法链与台账种子。演示内存态，不改既有种子。
 */
import { type SpecialTypeDef, specialScoreGrade } from './special-expansion-types';

export const SPECIAL_DATA_D: SpecialTypeDef[] = [
  {
    key: 'special/it',
    category: 'digital',
    name: 'IT 审计',
    code: 'ZX-DIG-01',
    priority: 'CORE',
    tagline: '信息系统与 ITGC/ITAC 全链路审计',
    summary:
      '围绕信息系统清单、IT 一般控制与应用控制、账号权限、变更发布、运维灾备开展审计，验证财务与业务数据的完整性、准确性与可用性。重点揭示权限泛滥、变更失控、运维违规与灾备不足等风险，夯实数字化转型的 IT 治理底座。',
    objectives: [
      '评价 IT 治理架构、职责分工与制度体系的健全性和有效性',
      '测试访问安全、变更管理、运维与灾备等 ITGC 设计及运行有效性',
      '验证关键应用控制（输入、处理、接口、输出）与财务数据完整性',
      '核查账号权限全生命周期管理与特权账号管控情况',
      '评估系统可用性、容量管理、灾备演练及审计问题整改成效'
    ],
    scope:
      '覆盖集团总部及二级单位在用核心业务系统（ERP、财务共享、资金、OA、SRM、人力等）、基础设施、云资源与外包运维服务，审计期间为 2025 年度至现场审计日，重大事项可追溯以前年度。',
    basis: [
      {
        name: '《中华人民共和国网络安全法》',
        clause: '第二十一条网络安全等级保护、安全管理制度、日志留存与数据备份等网络运营者安全保护义务相关条款',
        usage: '用于等保合规、账号权限、日志审计、备份灾备与安全事件检查定性'
      },
      {
        name: '《信息安全技术 网络安全等级保护基本要求》（GB/T 22239-2019）',
        clause: '三级安全通用要求中身份鉴别、访问控制、安全审计、入侵防范、恶意代码防范与备份恢复控制点',
        usage: '用于系统定级备案、控制测试与整改标准对照'
      },
      {
        name: '《中华人民共和国数据安全法》',
        clause: '数据分类分级保护、数据安全风险评估、数据安全保护义务与应急处置相关条款',
        usage: '用于系统数据安全责任与数据处理活动检查'
      },
      {
        name: '《企业内部控制基本规范》及配套指引（财会〔2008〕7号等）',
        clause: '内部环境、风险评估、控制活动、信息与沟通、内部监督要素及信息系统控制应用指引',
        usage: '用于 ITGC/ITAC 与财务报告内部控制有效性评价'
      },
      {
        name: 'COBIT 2019 框架',
        clause: 'EDM 治理域与 APO/BAI/DSS/MEA 管理域中访问管理、变更管理、运维与绩效评价目标',
        usage: '用于 IT 治理成熟度评价与审计程序设计'
      },
      {
        name: '《信息技术服务 运行维护 第1部分：通用要求》（GB/T 28827.1-2022）',
        clause: '运维服务交付、事件管理、问题管理、变更发布与服务报告相关要求',
        usage: '用于运维流程、变更管理与外包运维服务审计'
      }
    ],
    risks: [
      {
        area: '账号权限',
        risk: '共享账号、高权限账号长期未复核，离职账号未及时停用，存在越权操作与舞弊隐患',
        level: 'HIGH',
        signal: '特权账号超 90 天未复核仍启用、离职人员账号残留、共享口令多人使用',
        programCode: 'P-03',
        alert: true,
        hits: 23,
        amountWan: 0
      },
      {
        area: '变更管理',
        risk: '生产变更无审批、无回退方案，紧急变更事后补单，易引发系统故障与数据错误',
        level: 'HIGH',
        signal: '变更工单缺失、窗口外发布、紧急变更无 CAB 评审记录',
        programCode: 'P-05',
        alert: true,
        hits: 17,
        amountWan: 860
      },
      {
        area: '应用控制',
        risk: '关键系统输入校验、审批流与接口控制缺失，可能导致财务数据错报与越权付款',
        level: 'HIGH',
        signal: '审批流可绕过、单据字段可后台修改、接口无校验',
        programCode: 'P-09',
        alert: true,
        hits: 12,
        amountWan: 2360
      },
      {
        area: '运维安全',
        risk: '高危补丁修复不及时、弱口令与多余端口暴露，面临入侵与勒索风险',
        level: 'MID',
        signal: '高危漏洞超期未修复、公网开放 3389/22 端口、弱口令扫描命中',
        programCode: 'P-06',
        alert: false,
        hits: 31,
        amountWan: 0
      },
      {
        area: '备份灾备',
        risk: '备份失败无告警、恢复演练缺失，RTO/RPO 不达标',
        level: 'MID',
        signal: '备份作业连续失败、无恢复演练记录、异地备份未同步',
        programCode: 'P-08',
        alert: false,
        hits: 9,
        amountWan: 420
      },
      {
        area: '接口数据',
        risk: '系统间接口无对账、失败重传无监控，主数据不一致形成单边账',
        level: 'MID',
        signal: '接口失败堆积、ERP 与资金/SRM 流水差异、主数据重复',
        programCode: 'P-10',
        alert: false,
        hits: 26,
        amountWan: 540
      },
      {
        area: '外包与云',
        risk: '外包人员权限过大、保密与离场回收不完整，云资源安全配置宽松',
        level: 'LOW',
        signal: '外包账号长期有效、安全组开放范围过大、无离场回收记录',
        programCode: 'P-11',
        alert: false,
        hits: 8,
        amountWan: 150
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: 'IT 治理与制度审阅',
        method: '访谈 IT 治理委员会与信息化部门，审阅 IT 战略、职责矩阵、制度清单与年度 IT 预算，评价治理架构运行',
        dataSource: 'OA 制度库、IT 治理会议纪要、年度预算',
        sample: '近 2 年治理会议纪要与 12 项核心制度',
        risk: '治理职责不清、制度缺失或执行流于形式'
      },
      {
        code: 'P-02',
        name: '信息系统清单与资产核对',
        method: '将 CMDB、资产台账与实际运行系统、云资源比对，核实系统定级、负责人与上线状态',
        dataSource: 'CMDB、IT 资产台账、云平台、等保备案库',
        sample: '全部在用系统及抽样 20% 云资源',
        risk: '账实不符、未备案系统与影子 IT'
      },
      {
        code: 'P-03',
        name: '账号权限与职责分离测试',
        method: '导出账号、角色与权限表，结合人事离职名单与登录日志，测试授权审批、定期复核与职责分离',
        dataSource: 'IAM、各应用账号库、HR 系统、OA 审批流',
        sample: '特权账号全量 + 普通账号 10% 抽样',
        risk: '越权访问、共享账号、离职账号残留'
      },
      {
        code: 'P-04',
        name: '特权账号与堡垒机审计',
        method: '检查堡垒机纳管率、口令轮转、录屏审计与数据库直连情况，抽查特权操作日志',
        dataSource: '堡垒机、特权账号管理系统、数据库审计平台',
        sample: '全部特权账号及近 90 天高危操作',
        risk: '特权操作不可追溯、口令共用'
      },
      {
        code: 'P-05',
        name: '变更发布与版本管理测试',
        method: '抽取生产变更工单，与发布记录、堡垒机操作时间比对，检查审批、测试、回退与紧急变更补单',
        dataSource: 'ITSM、CI/CD 平台、堡垒机、OA 审批流',
        sample: '近 12 个月变更全量及紧急变更 100%',
        risk: '未授权变更、无回退方案导致故障'
      },
      {
        code: 'P-06',
        name: '运维事件与补丁漏洞检查',
        method: '分析事件工单、漏洞扫描与补丁记录，核查 SLA 达成、弱口令与暴露面收敛',
        dataSource: 'ITSM、漏洞扫描平台、SOC/SIEM、堡垒机',
        sample: '高危漏洞全量与近 6 个月事件单',
        risk: '漏洞利用、入侵与勒索'
      },
      {
        code: 'P-07',
        name: '日志审计与安全事件分析',
        method: '核查日志留存期限、审计策略与安全事件处置闭环，分析异常登录与批量导出行为',
        dataSource: '日志审计平台、SOC/SIEM、堡垒机、数据库审计',
        sample: '近 6 个月安全告警与事件全量',
        risk: '攻击行为未发现、日志被篡改'
      },
      {
        code: 'P-08',
        name: '备份恢复与灾备演练验证',
        method: '检查备份策略、作业成功率与告警，现场执行抽样恢复演练，核对 RTO/RPO',
        dataSource: '备份系统、容灾平台、灾备演练报告',
        sample: '核心系统 100% 覆盖、抽样恢复 5 套',
        risk: '备份不可用、灾备失效'
      },
      {
        code: 'P-09',
        name: '应用控制（ITAC）穿行测试',
        method: '选取关键业务流程执行穿行，测试输入校验、审批流、处理逻辑与输出报表控制',
        dataSource: 'ERP、财务共享、资金系统、OA 审批流',
        sample: '付款、收款、采购、总账 4 条流程各 25 笔',
        risk: '应用控制失效导致错报或舞弊'
      },
      {
        code: 'P-10',
        name: '接口与数据一致性核对',
        method: '抽取跨系统接口交易流水进行双向对账，检查失败重试、监控告警与主数据一致性',
        dataSource: 'ESB/集成平台、ERP、SRM、资金与总账系统',
        sample: '近 3 个月接口交易按金额分层抽样',
        risk: '单边账、重复入账、主数据不一致'
      },
      {
        code: 'P-11',
        name: '外包与云服务管理审查',
        method: '审阅外包合同、SLA、保密协议与离场记录，核查云账号、安全组、加密与配置基线',
        dataSource: 'SRM、合同台账、云平台配置中心、堡垒机',
        sample: '前 10 大外包商及全部核心云账号',
        risk: '外包失控、云配置泄露'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '关键系统等保备案测评覆盖率',
        formula: '已完成定级备案与测评系统数 / 应覆盖系统总数 ×100%',
        target: '100%',
        actual: '96.4%',
        unit: '%',
        weight: 12,
        score: 92.0,
        level: specialScoreGrade(92.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '特权账号定期复核率',
        formula: '按期复核合格特权账号数 / 特权账号总数 ×100%',
        target: '≥95%',
        actual: '78.6%',
        unit: '%',
        weight: 12,
        score: 78.6,
        level: specialScoreGrade(78.6),
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '离职账号及时注销率',
        formula: '离职后 5 个工作日内注销账号数 / 应注销账号数 ×100%',
        target: '100%',
        actual: '91.2%',
        unit: '%',
        weight: 11,
        score: 90.5,
        level: specialScoreGrade(90.5),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '生产变更审批合规率',
        formula: '审批与回退记录完整变更数 / 生产变更总数 ×100%',
        target: '≥98%',
        actual: '86.8%',
        unit: '%',
        weight: 11,
        score: 84.0,
        level: specialScoreGrade(84.0),
        trend: 'DOWN'
      },
      {
        code: 'I-05',
        name: '高危漏洞修复及时率',
        formula: '限期内修复高危漏洞数 / 高危漏洞总数 ×100%',
        target: '≥95%',
        actual: '88.5%',
        unit: '%',
        weight: 11,
        score: 86.2,
        level: specialScoreGrade(86.2),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '备份作业成功率',
        formula: '成功备份作业数 / 计划备份作业数 ×100%',
        target: '≥99%',
        actual: '97.1%',
        unit: '%',
        weight: 11,
        score: 91.0,
        level: specialScoreGrade(91.0),
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: '灾备演练计划完成率',
        formula: '年度实际完成演练次数 / 年度计划次数 ×100%',
        target: '100%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 79.5,
        level: specialScoreGrade(79.5),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: 'ITGC 控制测试有效率',
        formula: '运行有效控制数 / 测试控制总数 ×100%',
        target: '≥90%',
        actual: '82.4%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: specialScoreGrade(82.0),
        trend: 'FLAT'
      },
      {
        code: 'I-09',
        name: '接口对账差异率（逆向）',
        formula: '对账差异笔数 / 接口交易总笔数 ×100%',
        target: '≤0.5%',
        actual: '1.3%',
        unit: '%',
        weight: 10,
        score: 72.5,
        level: specialScoreGrade(72.5),
        trend: 'DOWN'
      }
    ],
    questions: [
      {
        type: '账号权限管理',
        symptom: '存在共享账号、僵尸账号及离职未注销账号，权限授予无审批与定期复核',
        basis: '《网络安全法》第二十一条等级保护义务；GB/T 22239-2019 访问控制要求',
        handling: '限期清理回收、追责违规授权，纳入 ITGC 缺陷与整改台账',
        severity: 'HIGH'
      },
      {
        type: '特权账号管控',
        symptom: '堡垒机外直连数据库、特权口令多人共用且无定期轮转',
        basis: 'GB/T 22239-2019 身份鉴别与安全审计控制点；企业账号管理制度',
        handling: '纳入堡垒机与特权口令库统一管控，启用操作录屏与二次认证',
        severity: 'HIGH'
      },
      {
        type: '变更发布管理',
        symptom: '生产紧急变更未审批、无回退方案，窗口外发布且事后补单',
        basis: 'COBIT 2019 BAI06 变更管理；GB/T 28827.1-2022 变更管理要求',
        handling: '补全变更台账与 CAB 评审，完善紧急变更事后复核与问责',
        severity: 'MID'
      },
      {
        type: '备份与灾备',
        symptom: '核心系统备份长期失败未告警，未开展恢复演练，RTO/RPO 无验证',
        basis: '《网络安全法》第二十一条数据备份与灾难恢复要求',
        handling: '重建备份监控与演练计划，评估并修订 RTO/RPO 与灾备预案',
        severity: 'HIGH'
      },
      {
        type: '漏洞与暴露面',
        symptom: '高危漏洞超期未修复，外网暴露不必要端口与服务，存在弱口令',
        basis: '《网络安全法》网络安全保护义务；等保三级入侵防范要求',
        handling: '限期补丁修复、收敛暴露面，建立漏洞修复 SLA 与通报机制',
        severity: 'MID'
      },
      {
        type: '应用控制',
        symptom: '关键审批流可绕过、字段可后台修改，存在越权单据处理',
        basis: '《企业内部控制基本规范》信息系统控制相关要求',
        handling: '修复系统控制并补测，追溯异常单据与操作人',
        severity: 'HIGH'
      },
      {
        type: '接口与主数据',
        symptom: 'ERP 与 SRM、资金系统接口无对账，主数据重复且不一致',
        basis: '《企业内部控制应用指引第18号——信息系统》',
        handling: '建立接口监控与每日对账机制，完成主数据清洗与唯一编码',
        severity: 'MID'
      },
      {
        type: '外包与云安全',
        symptom: '外包运维权限过大、无保密与离场回收记录，云安全组配置宽松',
        basis: '《网络安全法》网络运营者安全保护义务及外包合同安全条款',
        handling: '收权并签署保密协议，完成云配置基线核查与整改',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '高权限账号长期未复核模型',
        logic: '关联账号清单、角色权限表与登录日志，筛选特权/管理员账号超 90 天未复核且近 30 天有登录或权限变更的记录',
        source: 'CMDB、IAM 账号库、堡垒机日志、OA 审批流',
        hits: 23,
        amountWan: 0
      },
      {
        name: '离职人员账号残留模型',
        logic: '将 HR 离职生效名单与 IAM、各业务系统账号及登录日志比对，识别离职后仍启用或仍有登录的账号',
        source: 'HR 系统、IAM、堡垒机、日志审计平台',
        hits: 11,
        amountWan: 0
      },
      {
        name: '生产变更异常识别模型',
        logic: '将变更工单与发布记录、堡垒机操作时间比对，识别无工单、窗口外、无回退方案的生产变更',
        source: 'ITSM、CI/CD 平台、堡垒机、OA 审批流',
        hits: 17,
        amountWan: 860
      },
      {
        name: '接口对账差异模型',
        logic: '抽取 ERP 与 SRM、资金、总账接口流水，按单号与金额双向比对，识别单边账、重复推送与失败重试',
        source: 'ERP、SRM、资金系统、ESB 集成平台',
        hits: 26,
        amountWan: 540
      }
    ],
    templates: [
      { name: 'IT 审计方案与资料清单', phase: '计划', required: true },
      { name: '信息系统清单与 ITGC 控制测试底稿', phase: '现场', required: true },
      { name: '账号权限与特权账号核查表', phase: '现场', required: true },
      { name: '变更运维与备份灾备穿行测试底稿', phase: '现场', required: true },
      { name: 'IT 审计发现问题汇总与定性表', phase: '报告', required: true },
      { name: 'IT 审计整改跟踪与验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 4, findings: 18, amountWan: 1260 },
      { year: '2023', projects: 5, findings: 24, amountWan: 1820 },
      { year: '2024', projects: 6, findings: 31, amountWan: 2460 },
      { year: '2025', projects: 7, findings: 38, amountWan: 3120 },
      { year: '2026', projects: 6, findings: 29, amountWan: 2080 }
    ],
    projects: [
      {
        id: 'sp-it-01',
        code: 'ZX-2026-101',
        name: '集团总部核心系统 ITGC 专项审计',
        org: '集团总部信息技术中心',
        leader: '陈志远',
        period: '2026-03-01 至 2026-04-30',
        status: 'ONGOING',
        progress: 68,
        riskLevel: 'HIGH',
        findings: 12,
        amountWan: 3260,
        rectRate: 12,
        planEnd: '2027-03-31',
        teamSize: 7,
        scope: 'ERP、财务共享、资金、OA 等 12 套核心系统 ITGC、账号权限与变更管理'
      },
      {
        id: 'sp-it-02',
        code: 'ZX-2026-102',
        name: '二级单位网络安全与等保测评复核审计',
        org: '华南区域事业部',
        leader: '林婉清',
        period: '2027-01-10 至 2027-03-20',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 5,
        scope: '6 家二级单位等保三级系统、安全运营与漏洞整改情况'
      },
      {
        id: 'sp-it-03',
        code: 'ZX-2026-103',
        name: '财务共享平台应用控制与接口审计',
        org: '财务共享服务中心',
        leader: '黄启明',
        period: '2026-08-05 至 2026-10-31',
        status: 'REPORTING',
        progress: 92,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 2360,
        rectRate: 40,
        planEnd: '2027-01-20',
        teamSize: 6,
        scope: '付款、收款、总账流程应用控制及 ERP-资金-SRM 接口一致性'
      },
      {
        id: 'sp-it-04',
        code: 'ZX-2026-104',
        name: '云基础设施与外包运维专项审计',
        org: '云平台运营部',
        leader: '周敏',
        period: '2026-05-06 至 2026-07-31',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 860,
        rectRate: 65,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: '公有云与私有云配置基线、外包运维权限及 SLA 履约'
      },
      {
        id: 'sp-it-05',
        code: 'ZX-2026-105',
        name: '2025 年度 IT 一般控制审计整改回头看',
        org: '审计部',
        leader: '郑海峰',
        period: '2026-01-12 至 2026-03-31',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 5,
        amountWan: 420,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 3,
        scope: '上年度 IT 审计 18 项问题整改验收与控制运行复测'
      }
    ],
    findings: [
      {
        id: 'sf-it-01',
        code: 'WT-2026-101',
        projectId: 'sp-it-01',
        projectName: '集团总部核心系统 ITGC 专项审计',
        title: '核心 ERP 特权账号 23 个超 90 天未复核，其中 4 个存在共享口令',
        basis: '《网络安全法》第二十一条；GB/T 22239-2019 访问控制要求',
        amountWan: 0,
        severity: 'HIGH',
        owner: '信息技术中心账号管理组',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-it-02',
        code: 'WT-2026-102',
        projectId: 'sp-it-01',
        projectName: '集团总部核心系统 ITGC 专项审计',
        title: '17 笔生产变更无审批工单，6 笔缺少回退方案即发布',
        basis: 'COBIT 2019 BAI06；GB/T 28827.1-2022 变更管理要求',
        amountWan: 860,
        severity: 'HIGH',
        owner: '信息技术中心运维部',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-it-03',
        code: 'WT-2026-103',
        projectId: 'sp-it-03',
        projectName: '财务共享平台应用控制与接口审计',
        title: '财务共享与资金系统接口存在单边账 26 笔，涉及金额 540 万元',
        basis: '《企业内部控制应用指引第18号——信息系统》',
        amountWan: 540,
        severity: 'MID',
        owner: '财务共享服务中心系统组',
        dueDate: '2027-01-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-it-04',
        code: 'WT-2026-104',
        projectId: 'sp-it-04',
        projectName: '云基础设施与外包运维专项审计',
        title: '云安全组对公网开放 3389/22 端口，2 个外包账号离场未回收',
        basis: '《网络安全法》第二十一条及外包安全合同条款',
        amountWan: 150,
        severity: 'HIGH',
        owner: '云平台运营部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-it-05',
        code: 'WT-2026-105',
        projectId: 'sp-it-05',
        projectName: '2025 年度 IT 一般控制审计整改回头看',
        title: '3 套核心系统备份失败未告警，审计期内未开展恢复演练',
        basis: '《网络安全法》第二十一条数据备份与灾难恢复要求',
        amountWan: 420,
        severity: 'MID',
        owner: '信息技术中心灾备组',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-it-06',
        code: 'WT-2026-106',
        projectId: 'sp-it-03',
        projectName: '财务共享平台应用控制与接口审计',
        title: '付款审批流可被绕过，12 笔付款单未经复核即支付，涉及 2360 万元',
        basis: '《企业内部控制基本规范》信息系统控制要求',
        amountWan: 2360,
        severity: 'HIGH',
        owner: '财务共享服务中心',
        dueDate: '2027-01-20',
        status: 'OPEN'
      },
      {
        id: 'sf-it-07',
        code: 'WT-2026-107',
        projectId: 'sp-it-05',
        projectName: '2025 年度 IT 一般控制审计整改回头看',
        title: '3 套非核心系统账号台账未按月更新，历史账号清理记录不完整',
        basis: '集团信息系统账号与权限管理制度',
        amountWan: 0,
        severity: 'LOW',
        owner: '信息技术中心账号管理组',
        dueDate: '2026-11-30',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/cyber',
    category: 'digital',
    name: '网络安全与数据合规审计',
    code: 'ZX-DIG-02',
    priority: 'CORE',
    tagline: '网络安全攻防与数据合规一体化审计',
    summary:
      '面向网络安全等级保护、关键信息基础设施保护、数据分类分级、数据出境与个人信息保护开展审计，验证安全技术防护、安全运营与数据合规义务的落地情况。重点揭示高危漏洞、违规数据出境、个人信息超范围处理与安全事件处置不力等风险。',
    objectives: [
      '评价网络安全责任制、等保测评与关键信息基础设施保护落实情况',
      '测试边界防护、终端安全、身份认证、漏洞管理与安全运营有效性',
      '核查数据分类分级、重要数据目录、数据出境与个人信息处理合规性',
      '评估安全事件监测、报告、应急演练与供应链安全管理能力',
      '推动网络安全与数据合规问题整改及长效机制建设'
    ],
    scope:
      '覆盖集团及成员单位互联网出口、核心业务系统、云平台、办公终端、数据中心与数据处理活动，延伸至主要云服务商、安全服务商与外包开发供应商；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: '《中华人民共和国网络安全法》',
        clause: '网络安全等级保护、关键信息基础设施保护、网络安全事件应急预案与报告、个人信息保护相关条款',
        usage: '用于安全防护、事件处置与个人信息合规检查定性'
      },
      {
        name: '《中华人民共和国数据安全法》',
        clause: '数据分类分级保护、重要数据保护、数据安全风险评估、数据处理者安全义务相关条款',
        usage: '用于数据安全管理制度与重要数据处理活动审计'
      },
      {
        name: '《中华人民共和国个人信息保护法》',
        clause: '告知同意、最小必要、个人信息处理者义务、个人信息出境与敏感个人信息保护相关条款',
        usage: '用于个人信息收集、使用、共享与出境合规审计'
      },
      {
        name: '《网络数据安全管理条例》（国务院令第790号，2025年1月1日施行）',
        clause: '网络数据分类分级、重要数据安全、数据出境安全管理、平台服务提供者义务相关章节',
        usage: '用于网络数据处理活动与出境合规最新口径检查'
      },
      {
        name: '《信息安全技术 网络安全等级保护基本要求》（GB/T 22239-2019）',
        clause: '安全通信网络、安全区域边界、安全计算环境、安全管理中心及安全管理制度要求',
        usage: '用于等保三级系统技术与管理控制测试'
      },
      {
        name: '《数据出境安全评估办法》《个人信息出境标准合同办法》',
        clause: '数据出境安全评估申报、标准合同备案、个人信息保护认证的适用条件与程序要求',
        usage: '用于数据出境路径合规性与备案材料核查'
      }
    ],
    risks: [
      {
        area: '数据出境',
        risk: '未经安全评估或标准合同备案向境外提供重要数据、个人信息，存在合规处罚与业务中断风险',
        level: 'HIGH',
        signal: '境外服务器/API 传输数据、出境台账缺失、未开展个人信息保护影响评估',
        programCode: 'P-04',
        alert: true,
        hits: 6,
        amountWan: 1800
      },
      {
        area: '个人信息保护',
        risk: '超范围收集、强制授权、未提供删除与撤回同意渠道，第三方共享未单独同意',
        level: 'HIGH',
        signal: 'App 权限申请与业务无关、隐私政策未更新、SDK 收集清单不全',
        programCode: 'P-05',
        alert: true,
        hits: 19,
        amountWan: 0
      },
      {
        area: '漏洞与攻击面',
        risk: '高危漏洞与暴露面长期未收敛，弱口令、未授权访问可被利用导致入侵',
        level: 'HIGH',
        signal: '漏洞扫描高危项超期、互联网暴露管理后台、攻防演练发现失陷主机',
        programCode: 'P-02',
        alert: true,
        hits: 34,
        amountWan: 2600
      },
      {
        area: '安全运营',
        risk: 'SOC 告警处置闭环不足，日志留存不足六个月，安全事件报告不及时',
        level: 'MID',
        signal: '高危告警平均响应超 72 小时、日志在线留存不足、无事件上报记录',
        programCode: 'P-06',
        alert: false,
        hits: 21,
        amountWan: 0
      },
      {
        area: '数据分类分级',
        risk: '数据资产未分类分级，重要数据识别不全，权限与加密策略缺乏依据',
        level: 'MID',
        signal: '数据资产目录无分级标签、核心库未加密、重要数据目录未报备',
        programCode: 'P-03',
        alert: false,
        hits: 14,
        amountWan: 900
      },
      {
        area: '供应链安全',
        risk: '开源组件与第三方供应商安全评估不足，存在投毒、后门与数据泄露风险',
        level: 'MID',
        signal: '高危开源组件漏洞、供应商无安全协议、外包代码未审计',
        programCode: 'P-08',
        alert: false,
        hits: 12,
        amountWan: 320
      },
      {
        area: '密码与备份',
        risk: '重要系统未按要求使用商用密码，备份数据明文存储且恢复验证不足',
        level: 'LOW',
        signal: '未开展密码应用安全性评估、备份介质未加密',
        programCode: 'P-07',
        alert: false,
        hits: 7,
        amountWan: 260
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '安全治理与责任制审阅',
        method: '审阅网络安全责任制、议事规则、年度预算、等保与关基保护台账，访谈安全负责人',
        dataSource: 'OA 制度库、安全委员会纪要、等保备案库',
        sample: '近 2 年安全制度与会议纪要',
        risk: '安全责任悬空、投入不足'
      },
      {
        code: 'P-02',
        name: '漏洞管理与攻防暴露面检查',
        method: '复核漏洞扫描、渗透测试与攻防演练报告，验证高危漏洞修复闭环与互联网暴露面收敛',
        dataSource: '漏洞扫描平台、SOC/SIEM、攻防演练报告、资产测绘平台',
        sample: '高危漏洞全量 + 20 套互联网系统',
        risk: '漏洞被利用、未授权访问'
      },
      {
        code: 'P-03',
        name: '数据分类分级与重要数据核查',
        method: '核对数据资产目录、分类分级平台与重要数据目录，抽查数据库标签、权限与加密配置',
        dataSource: '数据资产目录、数据分类分级平台、数据库审计、CMDB',
        sample: '核心数据域 100% 覆盖、抽样 30 张表',
        risk: '重要数据漏管、保护策略缺失'
      },
      {
        code: 'P-04',
        name: '数据出境合规审计',
        method: '梳理出境场景与链路，核查安全评估申报、标准合同备案、认证与个人信息保护影响评估',
        dataSource: '数据出境台账、API 网关、云资源、法务合同、评估报告',
        sample: '全部出境系统与境外接收方合同',
        risk: '违规出境、行政处罚'
      },
      {
        code: 'P-05',
        name: '个人信息保护专项测试',
        method: '测试 App/小程序/网站告知同意、最小必要、第三方 SDK、查询删除与撤回同意机制',
        dataSource: '应用商店检测报告、隐私政策、SDK 清单、用户投诉台账',
        sample: '12 个主要 App/小程序与 8 个 SDK',
        risk: '超范围处理、告知同意缺陷'
      },
      {
        code: 'P-06',
        name: '安全运营与应急处置评估',
        method: '检查 SOC 告警分级、响应时限、演练记录、日志留存与事件上报，复盘真实安全事件',
        dataSource: 'SOC/SIEM、日志审计平台、工单系统、监管通报',
        sample: '近 12 个月高危告警与事件全量',
        risk: '监测盲区、处置迟缓'
      },
      {
        code: 'P-07',
        name: '密码应用与数据备份检查',
        method: '核查密评报告、国密算法应用、密钥管理与备份加密、恢复演练',
        dataSource: '密码评估报告、KMS、备份系统、灾备报告',
        sample: '等保三级系统 100% 覆盖',
        risk: '密码不合规、备份泄露'
      },
      {
        code: 'P-08',
        name: '供应链与外包安全审查',
        method: '审查供应商安全评估、合同安全条款、开源组件治理与外包代码安全审计',
        dataSource: 'SRM、合同台账、SCA 组件平台、代码仓库',
        sample: '前 15 大供应商与 30 个核心开源组件',
        risk: '供应链投毒与泄露'
      },
      {
        code: 'P-09',
        name: '身份认证与终端安全测试',
        method: '抽查多因素认证、特权账号、终端 EDR、补丁与移动设备管理策略',
        dataSource: 'IAM、堡垒机、EDR、MDM、AD 域控',
        sample: '特权账号全量 + 终端 5% 抽样',
        risk: '账号被盗、终端失陷'
      },
      {
        code: 'P-10',
        name: '云安全配置基线核查',
        method: '使用云安全态势管理工具核查 IAM、安全组、存储桶、日志与加密配置',
        dataSource: '云平台、CSPM、配置审计、堡垒机',
        sample: '全部核心云账号与存储桶',
        risk: '云配置错误导致数据泄露'
      },
      {
        code: 'P-11',
        name: '安全培训与意识教育评价',
        method: '检查全员安全培训、钓鱼演练与外包人员培训记录，抽查培训效果',
        dataSource: '学习平台、钓鱼演练平台、人事培训档案',
        sample: '总部及 3 家二级单位',
        risk: '人员意识薄弱导致社工攻击'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '等保测评按期完成率',
        formula: '按期完成测评系统数 / 应测评系统数 ×100%',
        target: '100%',
        actual: '93.5%',
        unit: '%',
        weight: 12,
        score: 91.0,
        level: specialScoreGrade(91.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '高危漏洞平均修复时长',
        formula: '高危漏洞从发现到修复平均自然日',
        target: '≤15 天',
        actual: '21.6 天',
        unit: '天',
        weight: 12,
        score: 76.5,
        level: specialScoreGrade(76.5),
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '数据分类分级覆盖率',
        formula: '已完成分级的数据表/数据域数 / 应分级总数 ×100%',
        target: '≥95%',
        actual: '82.0%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: specialScoreGrade(80.5),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '数据出境合规备案率',
        formula: '完成评估/备案/认证的出境场景数 / 全部出境场景数 ×100%',
        target: '100%',
        actual: '75.0%',
        unit: '%',
        weight: 11,
        score: 74.0,
        level: specialScoreGrade(74.0),
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '个人信息合规检测通过率',
        formula: '检测通过的 App/小程序数 / 受检总数 ×100%',
        target: '≥95%',
        actual: '88.0%',
        unit: '%',
        weight: 11,
        score: 85.5,
        level: specialScoreGrade(85.5),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '高危告警及时处置率',
        formula: '规定时限内闭环高危告警数 / 高危告警总数 ×100%',
        target: '≥90%',
        actual: '79.4%',
        unit: '%',
        weight: 11,
        score: 78.0,
        level: specialScoreGrade(78.0),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '日志留存合规率',
        formula: '日志留存≥6 个月的系统数 / 应覆盖系统数 ×100%',
        target: '100%',
        actual: '90.0%',
        unit: '%',
        weight: 11,
        score: 89.0,
        level: specialScoreGrade(89.0),
        trend: 'FLAT'
      },
      {
        code: 'I-08',
        name: '供应商安全评估覆盖率',
        formula: '完成安全评估的关键供应商数 / 关键供应商总数 ×100%',
        target: '≥90%',
        actual: '72.5%',
        unit: '%',
        weight: 11,
        score: 73.5,
        level: specialScoreGrade(73.5),
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '安全演练与培训完成率',
        formula: '实际完成演练/培训人次 / 计划人次 ×100%',
        target: '≥95%',
        actual: '94.2%',
        unit: '%',
        weight: 10,
        score: 90.0,
        level: specialScoreGrade(90.0),
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '数据出境',
        symptom: '向境外总部或云服务传输数据未评估、未备案，出境台账与实际链路不符',
        basis: '《数据出境安全评估办法》《个人信息出境标准合同办法》；《网络数据安全管理条例》相关章节',
        handling: '立即暂停违规出境链路，补做评估或备案，完善出境台账与合同',
        severity: 'HIGH'
      },
      {
        type: '个人信息处理',
        symptom: 'App 强制索取与业务无关权限，隐私政策未列明 SDK 收集范围，未提供撤回同意入口',
        basis: '《个人信息保护法》最小必要、告知同意与个人权利保障条款',
        handling: '整改权限与隐私政策，完成 SDK 治理与合规检测复测',
        severity: 'HIGH'
      },
      {
        type: '漏洞与攻击面',
        symptom: '互联网管理后台暴露、高危漏洞超期未修，攻防演练中被获取服务器权限',
        basis: '《网络安全法》等级保护与安全保护义务；GB/T 22239-2019 入侵防范要求',
        handling: '限期修复并复盘，收敛暴露面，落实漏洞 SLA 与红蓝对抗',
        severity: 'HIGH'
      },
      {
        type: '安全运营',
        symptom: 'SOC 告警无人处置、日志留存不足六个月，安全事件未按规定上报',
        basis: '《网络安全法》网络安全事件应急预案与报告条款',
        handling: '建立 7×24 值守与分级响应，补齐日志平台与上报流程',
        severity: 'MID'
      },
      {
        type: '数据分类分级',
        symptom: '核心数据未分级标识，重要数据目录未识别报备，数据库访问未按级授权',
        basis: '《数据安全法》数据分类分级与重要数据保护条款',
        handling: '完成数据资产分级与重要数据目录，落地差异化管控',
        severity: 'MID'
      },
      {
        type: '供应链安全',
        symptom: '使用存在高危漏洞的开源组件，外包开发无代码审计与安全验收',
        basis: '《网络安全法》供应链安全相关要求及合同安全条款',
        handling: '建立 SCA 与供应商安全准入，开展代码审计与整改',
        severity: 'MID'
      },
      {
        type: '密码应用',
        symptom: '重要系统未开展密评，敏感数据明文传输存储，密钥由开发人员保管',
        basis: '《密码法》及商用密码应用安全性评估相关要求',
        handling: '制定密评计划，实施国密改造与密钥分级管理',
        severity: 'LOW'
      },
      {
        type: '云配置安全',
        symptom: '对象存储桶公开可读、云账号未启用 MFA、安全组放行全网管理端口',
        basis: 'GB/T 22239-2019 安全计算环境与安全区域边界要求',
        handling: '按 CSPM 基线立即整改并纳入持续巡检',
        severity: 'HIGH'
      }
    ],
    models: [
      {
        name: '数据出境未申报识别模型',
        logic: '解析 API 网关、云流量与境外 IP 访问日志，关联出境数据字段与出境台账，识别无评估/备案记录的跨境数据传输',
        source: 'API 网关、SOC/SIEM、数据资产目录、法务合同台账',
        hits: 6,
        amountWan: 1800
      },
      {
        name: '个人信息超范围收集模型',
        logic: '比对 App 权限清单、SDK 行为与隐私政策披露，识别与业务功能无关的权限申请和未声明的数据收集',
        source: '应用检测平台、SDK 清单、隐私政策库、用户投诉台账',
        hits: 19,
        amountWan: 0
      },
      {
        name: '高危漏洞超期未修复模型',
        logic: '关联漏洞扫描工单、资产重要性等级与修复 SLA，筛选超期未修复且暴露在互联网的高危漏洞',
        source: '漏洞扫描平台、CMDB、ITSM、资产测绘平台',
        hits: 34,
        amountWan: 2600
      },
      {
        name: '云存储桶公开暴露模型',
        logic: '扫描云对象存储、数据库与安全组配置，识别公开可读、宽松授权与全网放行管理端口的配置',
        source: '云平台、CSPM、配置审计、CMDB',
        hits: 11,
        amountWan: 0
      }
    ],
    templates: [
      { name: '网络安全与数据合规审计方案', phase: '计划', required: true },
      { name: '等保与安全控制测试底稿', phase: '现场', required: true },
      { name: '数据出境与个人信息合规核查表', phase: '现场', required: true },
      { name: '漏洞、日志与安全事件分析底稿', phase: '现场', required: true },
      { name: '安全与数据合规问题定性报告', phase: '报告', required: true },
      { name: '安全整改与复测验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 14, amountWan: 980 },
      { year: '2023', projects: 4, findings: 21, amountWan: 1560 },
      { year: '2024', projects: 6, findings: 33, amountWan: 2480 },
      { year: '2025', projects: 8, findings: 42, amountWan: 3960 },
      { year: '2026', projects: 7, findings: 31, amountWan: 2840 }
    ],
    projects: [
      {
        id: 'sp-cyber-01',
        code: 'ZX-2026-201',
        name: '集团网络安全等级保护与攻防专项审计',
        org: '集团网络安全和信息化领导小组办公室',
        leader: '高立群',
        period: '2026-02-16 至 2026-05-31',
        status: 'ONGOING',
        progress: 74,
        riskLevel: 'HIGH',
        findings: 14,
        amountWan: 4260,
        rectRate: 18,
        planEnd: '2027-02-28',
        teamSize: 8,
        scope: '总部及 4 家核心二级单位等保三级系统、互联网暴露面与安全运营'
      },
      {
        id: 'sp-cyber-02',
        code: 'ZX-2026-202',
        name: '数据出境与个人信息保护合规审计',
        org: '法务合规部、数据管理部',
        leader: '苏婉',
        period: '2026-06-01 至 2026-09-30',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 11,
        amountWan: 1800,
        rectRate: 35,
        planEnd: '2027-01-31',
        teamSize: 6,
        scope: '跨境业务、境外总部数据传输、12 个 App 与第三方 SDK 个人信息处理'
      },
      {
        id: 'sp-cyber-03',
        code: 'ZX-2026-203',
        name: '云平台安全配置与供应链安全审计',
        org: '云平台运营部、采购管理部',
        leader: '罗建邦',
        period: '2026-04-07 至 2026-07-18',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'MID',
        findings: 8,
        amountWan: 320,
        rectRate: 70,
        planEnd: '2027-03-31',
        teamSize: 5,
        scope: '核心云账号配置基线、前 15 大安全供应商与开源组件治理'
      },
      {
        id: 'sp-cyber-04',
        code: 'ZX-2026-204',
        name: '2025 年度安全事件处置与应急演练回头看',
        org: '安全运营中心',
        leader: '唐婧',
        period: '2026-01-05 至 2026-03-20',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 260,
        rectRate: 100,
        planEnd: '2026-08-31',
        teamSize: 4,
        scope: '上年度 9 起安全事件复盘、应急预案与演练整改验收'
      },
      {
        id: 'sp-cyber-05',
        code: 'ZX-2026-205',
        name: '二级单位数据分类分级与重要数据保护审计',
        org: '华南区域事业部',
        leader: '梁咏诗',
        period: '2027-02-15 至 2027-04-30',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-06-30',
        teamSize: 5,
        scope: '6 家区域单位数据资产分级、重要数据目录与数据库访问控制'
      }
    ],
    findings: [
      {
        id: 'sf-cyber-01',
        code: 'WT-2026-201',
        projectId: 'sp-cyber-02',
        projectName: '数据出境与个人信息保护合规审计',
        title: '向境外总部传输客户与员工数据 6 个场景未开展出境评估或标准合同备案',
        basis: '《数据出境安全评估办法》《个人信息出境标准合同办法》；《网络数据安全管理条例》',
        amountWan: 1800,
        severity: 'HIGH',
        owner: '数据管理部、国际业务部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-cyber-02',
        code: 'WT-2026-202',
        projectId: 'sp-cyber-01',
        projectName: '集团网络安全等级保护与攻防专项审计',
        title: '互联网管理后台暴露且 34 个高危漏洞超期未修复，攻防演练中 2 台主机失陷',
        basis: '《网络安全法》第二十一条；GB/T 22239-2019 入侵防范要求',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '安全运营中心',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-cyber-03',
        code: 'WT-2026-203',
        projectId: 'sp-cyber-03',
        projectName: '云平台安全配置与供应链安全审计',
        title: '3 个对象存储桶公开可读，11 个云账号未启用多因素认证',
        basis: 'GB/T 22239-2019 安全计算环境与区域边界要求',
        amountWan: 0,
        severity: 'HIGH',
        owner: '云平台运营部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-cyber-04',
        code: 'WT-2026-204',
        projectId: 'sp-cyber-02',
        projectName: '数据出境与个人信息保护合规审计',
        title: '2 款 App 强制索取通讯录与定位权限，8 个第三方 SDK 未在隐私政策披露',
        basis: '《个人信息保护法》最小必要与告知同意条款',
        amountWan: 0,
        severity: 'HIGH',
        owner: '数字化产品部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-cyber-05',
        code: 'WT-2026-205',
        projectId: 'sp-cyber-01',
        projectName: '集团网络安全等级保护与攻防专项审计',
        title: 'SOC 高危告警平均响应 76 小时，6 套系统日志在线留存不足 6 个月',
        basis: '《网络安全法》第二十一条日志留存与监测要求',
        amountWan: 0,
        severity: 'MID',
        owner: '安全运营中心',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-cyber-06',
        code: 'WT-2026-206',
        projectId: 'sp-cyber-04',
        projectName: '2025 年度安全事件处置与应急演练回头看',
        title: '年度应急演练仅覆盖办公网，核心生产系统未开展勒索软件恢复演练',
        basis: '《网络安全法》网络安全事件应急预案要求',
        amountWan: 260,
        severity: 'MID',
        owner: '信息技术中心灾备组',
        dueDate: '2026-08-15',
        status: 'CLOSED'
      },
      {
        id: 'sf-cyber-07',
        code: 'WT-2026-207',
        projectId: 'sp-cyber-04',
        projectName: '2025 年度安全事件处置与应急演练回头看',
        title: '安全培训签到与考试档案不完整，2 家二级单位未完成钓鱼演练复盘',
        basis: '《网络安全法》网络安全教育培训相关要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '安全运营中心',
        dueDate: '2026-11-15',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/digital',
    category: 'digital',
    name: '数字化转型与数据资产审计',
    code: 'ZX-DIG-03',
    priority: 'COMMON',
    tagline: '转型投资绩效与数据资产入表审计',
    summary:
      '围绕数字化转型规划落地、重大数字化项目建设、数据中台与数据资产入表开展审计，评价转型投入的经济性、效率性与效果性。重点揭示规划与业务脱节、项目超概算、数据资产确认计量不规范及数据要素价值未实现等问题。',
    objectives: [
      '评价数字化转型战略、规划、治理与投资决策机制的有效性',
      '核查重大数字化项目立项、采购、建设、验收与绩效实现情况',
      '审计数据资源盘点、确权、成本归集与数据资产入表的合规性',
      '评价数据中台、主数据与数据共享服务的建设成效与运营水平',
      '揭示数字化项目浪费、重复建设与数据资产减值风险'
    ],
    scope:
      '覆盖集团数字化转型专项规划及 2023 年以来投资 500 万元以上数字化项目、数据资源相关会计处理、数据中台与数据产品运营；延伸核查项目承建商与数据服务商，审计期间为 2023 年度至现场审计日。',
    basis: [
      {
        name: '《企业数据资源相关会计处理暂行规定》（财会〔2023〕11号）',
        clause: '数据资源适用无形资产、存货等准则的确认条件、初始计量、后续计量与披露要求',
        usage: '用于数据资产入表确认、计量与披露审计'
      },
      {
        name: '《企业会计准则第6号——无形资产》',
        clause: '无形资产确认条件、研究开发支出资本化、摊销与减值相关条款',
        usage: '用于数字化系统与数据资源资本化审计'
      },
      {
        name: '《中央企业数字化转型相关指导意见》',
        clause: '数字化转型战略、数字基础设施、数据治理与价值创造相关要求（按集团转发文件执行）',
        usage: '用于转型规划与治理评价'
      },
      {
        name: '《中华人民共和国数据安全法》《中华人民共和国个人信息保护法》',
        clause: '数据处理安全义务、个人信息处理规则与数据交易合规相关条款',
        usage: '用于数据资产开发利用合规性检查'
      },
      {
        name: '《中华人民共和国招标投标法》及其实施条例',
        clause: '依法必须招标项目的招标范围、程序与评标相关规定',
        usage: '用于数字化项目采购与招标审计'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '固定资产投资、信息化建设、采购与资金管理等领域违规经营投资责任追究情形',
        usage: '用于项目损失与责任认定参考'
      }
    ],
    risks: [
      {
        area: '规划与投资决策',
        risk: '数字化规划与业务战略脱节，重复建设、盲目上马，投资决策论证不充分',
        level: 'HIGH',
        signal: '同类系统多套并存、立项可研与实际需求偏差大、无后评价',
        programCode: 'P-01',
        alert: true,
        hits: 9,
        amountWan: 6800
      },
      {
        area: '项目建设管理',
        risk: '项目超概算、工期延误、变更签证频繁，验收流于形式',
        level: 'HIGH',
        signal: '概算调整超 10%、验收材料缺测试报告、付款进度超里程碑',
        programCode: 'P-03',
        alert: true,
        hits: 14,
        amountWan: 4200
      },
      {
        area: '数据资产入表',
        risk: '数据资源确认条件不满足即入表，成本归集不清，减值测试缺失',
        level: 'HIGH',
        signal: '入表数据无权属与成本台账、资本化支出混入费用、无减值迹象评估',
        programCode: 'P-05',
        alert: true,
        hits: 7,
        amountWan: 2600
      },
      {
        area: '数据中台运营',
        risk: '数据中台使用率低、数据质量差，共享服务与数据产品未产生效益',
        level: 'MID',
        signal: '接口调用量低、数据需求积压、报表仍线下取数',
        programCode: 'P-06',
        alert: false,
        hits: 18,
        amountWan: 1200
      },
      {
        area: '采购与外包',
        risk: '数字化项目化整为零规避招标，供应商关联关系未披露，外包人员管理失控',
        level: 'MID',
        signal: '同一供应商多笔拆单、中标率异常、人员驻场与合同不符',
        programCode: 'P-04',
        alert: true,
        hits: 11,
        amountWan: 1800
      },
      {
        area: '数据要素合规',
        risk: '数据产品交易与对外开放缺乏合规审查，数据权属与收益分配不清',
        level: 'MID',
        signal: '数据开放合同无合规条款、对外提供数据未脱敏',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '系统运维与资产',
        risk: '建成系统无人运维、license 闲置，云资源与软件资产浪费',
        level: 'LOW',
        signal: 'License 使用率低于 30%、闲置云主机、运维费持续发生',
        programCode: 'P-08',
        alert: false,
        hits: 22,
        amountWan: 640
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '转型规划与治理评价',
        method: '审阅数字化转型规划、年度计划、治理组织与考核机制，访谈业务与 IT 部门',
        dataSource: '战略规划库、OA 会议纪要、KPI 考核台账',
        sample: '集团规划及 5 家二级单位实施方案',
        risk: '规划落地不足、治理缺位'
      },
      {
        code: 'P-02',
        name: '投资决策与可研复核',
        method: '抽查数字化项目立项、可研、概算与投资决策记录，复核论证充分性与审批权限',
        dataSource: '投资管理系统、OA 审批流、可研报告、董事会决议',
        sample: '500 万元以上项目全量 + 抽样 10 个',
        risk: '决策失误、盲目投资'
      },
      {
        code: 'P-03',
        name: '项目建设与验收审计',
        method: '检查招投标、合同、变更签证、进度款、测试与竣工验收，对比概算与实际投资',
        dataSource: 'SRM、合同系统、项目管理平台、财务总账',
        sample: '12 个重大项目全周期资料',
        risk: '超概算、质量缺陷、虚假验收'
      },
      {
        code: 'P-04',
        name: '采购与供应商审计',
        method: '分析招标方式、中标价格、供应商关联关系与拆单行为，核查外包履约',
        dataSource: 'SRM、招投标平台、工商股权穿透、OA 审批流',
        sample: '近 3 年数字化采购前 30 大供应商',
        risk: '围标串标、利益输送、规避招标'
      },
      {
        code: 'P-05',
        name: '数据资产入表专项审计',
        method: '复核数据资源权属、可辨认性、经济利益流入与成本归集，抽查无形资产/存货确认、摊销与披露',
        dataSource: '财务总账、数据资产台账、成本核算表、评估报告',
        sample: '全部入表数据资源及资本化项目',
        risk: '违规入表、计量不实、披露不充分'
      },
      {
        code: 'P-06',
        name: '数据中台与数据质量评价',
        method: '评价数据目录、主数据、质量规则、接口服务与数据产品调用情况，核查问题整改',
        dataSource: '数据资产目录、数据质量平台、API 网关、中台运维报告',
        sample: '10 个核心数据域与 30 个数据服务',
        risk: '中台闲置、数据不可用'
      },
      {
        code: 'P-07',
        name: '数据要素流通合规检查',
        method: '审查数据产品挂牌、数据开放与共享合同、脱敏与安全评估、收益分配机制',
        dataSource: '数据交易所记录、数据共享平台、合同台账、合规评估报告',
        sample: '全部对外数据产品与开放接口',
        risk: '数据流通合规风险、权属争议'
      },
      {
        code: 'P-08',
        name: '软件资产与云资源效能审计',
        method: '盘点 license、云资源、硬件资产与运维费用，分析使用率与闲置浪费',
        dataSource: 'CMDB、SAM 软件资产管理、云成本平台、财务台账',
        sample: '前 50 项软件与全部核心云账号',
        risk: '资产闲置、费用虚高'
      },
      {
        code: 'P-09',
        name: '数字化项目绩效后评价',
        method: '对照立项目标与 KPI，评价系统上线率、业务线上化率、降本增效与用户满意度',
        dataSource: '项目后评价报告、业务系统日志、调查问卷、财务数据',
        sample: '近 2 年完工的 15 个项目',
        risk: '绩效未达预期、无后评价'
      },
      {
        code: 'P-10',
        name: 'AI 与新技术应用风险检查',
        method: '检查 AI 模型选型、训练数据、上线审批与效果评估，关注算法偏差与供应商锁定',
        dataSource: 'AI 模型登记台账、ML 平台、采购合同',
        sample: '已上线 8 个 AI 应用',
        risk: '新技术失控、供应商绑定'
      },
      {
        code: 'P-11',
        name: '数字化人才与组织能力评价',
        method: '核查数字化岗位编制、人才引进、培训与考核激励，评价业技融合机制',
        dataSource: 'HR 系统、培训平台、绩效台账',
        sample: '总部及 3 家试点单位',
        risk: '人才短缺制约转型'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '数字化规划目标达成率',
        formula: '已达成年度转型目标数 / 年度目标总数 ×100%',
        target: '≥90%',
        actual: '82.5%',
        unit: '%',
        weight: 12,
        score: 83.0,
        level: specialScoreGrade(83.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '重大项目概算控制率',
        formula: '竣工决算未超概算项目数 / 竣工项目总数 ×100%',
        target: '≥90%',
        actual: '76.0%',
        unit: '%',
        weight: 12,
        score: 77.5,
        level: specialScoreGrade(77.5),
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '数字化项目按期验收率',
        formula: '按合同工期验收项目数 / 到期项目总数 ×100%',
        target: '≥85%',
        actual: '71.4%',
        unit: '%',
        weight: 11,
        score: 73.0,
        level: specialScoreGrade(73.0),
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '数据资产入表合规率',
        formula: '确认计量披露合规的数据资源项 / 入表总数 ×100%',
        target: '100%',
        actual: '85.7%',
        unit: '%',
        weight: 11,
        score: 84.5,
        level: specialScoreGrade(84.5),
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '数据中台服务调用率',
        formula: '月均被调用数据服务数 / 已发布服务总数 ×100%',
        target: '≥80%',
        actual: '64.0%',
        unit: '%',
        weight: 11,
        score: 68.5,
        level: specialScoreGrade(68.5),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '核心数据域质量合格率',
        formula: '质量规则校验通过记录数 / 校验总记录数 ×100%',
        target: '≥95%',
        actual: '90.8%',
        unit: '%',
        weight: 11,
        score: 88.0,
        level: specialScoreGrade(88.0),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '数字化采购招标合规率',
        formula: '合规招标采购金额 / 数字化采购总额 ×100%',
        target: '≥98%',
        actual: '93.2%',
        unit: '%',
        weight: 11,
        score: 89.5,
        level: specialScoreGrade(89.5),
        trend: 'FLAT'
      },
      {
        code: 'I-08',
        name: '软件与云资产使用率',
        formula: '在用 license 与云资源价值 / 采购总价值 ×100%',
        target: '≥85%',
        actual: '72.6%',
        unit: '%',
        weight: 11,
        score: 74.0,
        level: specialScoreGrade(74.0),
        trend: 'DOWN'
      },
      {
        code: 'I-09',
        name: '项目后评价完成率',
        formula: '完成后评价项目数 / 应后评价完工项目数 ×100%',
        target: '100%',
        actual: '60.0%',
        unit: '%',
        weight: 10,
        score: 66.0,
        level: specialScoreGrade(66.0),
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '规划与重复建设',
        symptom: '多个部门同类系统重复立项，数据不互通，规划目标未分解到项目',
        basis: '中央企业数字化转型相关指导意见及集团数字化规划',
        handling: '统筹立项与架构评审，整合重复系统，建立项目组合管理',
        severity: 'HIGH'
      },
      {
        type: '项目超概算',
        symptom: '项目变更签证频繁，竣工决算超概算 10% 以上未履行调整审批',
        basis: '《中央企业违规经营投资责任追究实施办法》（国资委令第37号）投资与工程建设相关情形',
        handling: '核查变更真实性与责任，补办审批，追责并完善概算控制',
        severity: 'HIGH'
      },
      {
        type: '虚假验收',
        symptom: '未完成性能与安全测试即组织验收，验收报告缺少用户与测试签字',
        basis: '《招标投标法》及合同法关于竣工验收的规定、项目合同约定',
        handling: '重新组织验收，扣留质保金，追究承建商与验收责任',
        severity: 'HIGH'
      },
      {
        type: '数据资产入表',
        symptom: '不满足确认条件的数据资源入表，研发支出与数据成本混列，未披露会计政策',
        basis: '《企业数据资源相关会计处理暂行规定》（财会〔2023〕11号）、企业会计准则第6号',
        handling: '调整账务与披露，建立数据资源成本台账与减值测试',
        severity: 'HIGH'
      },
      {
        type: '规避招标与拆单',
        symptom: '同一供应商同类服务拆分为多笔低于招标限额合同，中标报价异常接近',
        basis: '《招标投标法》及其实施条例、企业采购管理制度',
        handling: '认定规避招标行为，移送采购与纪检部门，完善限额管控',
        severity: 'MID'
      },
      {
        type: '中台闲置',
        symptom: '数据中台发布服务调用量低，业务仍线下取数，数据质量问题无人负责',
        basis: '集团数据治理与数据中台管理办法',
        handling: '建立数据产品运营与考核机制，以用促建并清理僵尸服务',
        severity: 'MID'
      },
      {
        type: '数据流通合规',
        symptom: '对外数据产品未脱敏、未做合规评估即开放，收益分配无合同依据',
        basis: '《数据安全法》《个人信息保护法》及数据交易合规规则',
        handling: '暂停违规开放，补做评估与合同，明确权属与收益分配',
        severity: 'MID'
      },
      {
        type: '资产浪费',
        symptom: '软件 license 与云主机大量闲置，运维费按年刚性支付',
        basis: '企业资产与成本费用管理制度',
        handling: '开展资产盘点与退订，纳入云成本月度监控',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '数字化项目超概算与变更异常模型',
        logic: '关联立项概算、合同、变更签证、付款与决算数据，识别超概算 10%、变更累计超合同 15% 且审批缺失的项目',
        source: '投资管理系统、SRM、合同系统、财务总账',
        hits: 14,
        amountWan: 4200
      },
      {
        name: '数据资产入表合规校验模型',
        logic: '比对入表数据资源清单、权属证明、成本归集凭证与减值迹象，识别无权属、无成本、无经济利益证据的入表项',
        source: '财务总账、数据资产台账、成本核算表、评估报告',
        hits: 7,
        amountWan: 2600
      },
      {
        name: '采购拆单与供应商关联模型',
        logic: '按供应商、采购内容、时间与金额聚合订单，识别化整为零规避招标及供应商与员工工商关联',
        source: 'SRM、OA 审批流、工商股权穿透、招投标平台',
        hits: 11,
        amountWan: 1800
      },
      {
        name: '软件与云资源闲置模型',
        logic: '关联 license 采购、实际登录与云主机 CPU/内存使用率，识别连续 90 天低使用的资产',
        source: 'SAM、CMDB、云成本平台、IAM 登录日志',
        hits: 22,
        amountWan: 640
      }
    ],
    templates: [
      { name: '数字化转型与数据资产审计方案', phase: '计划', required: true },
      { name: '数字化项目立项与概算审计底稿', phase: '现场', required: true },
      { name: '项目建设验收与采购审计底稿', phase: '现场', required: true },
      { name: '数据资产入表复核底稿', phase: '现场', required: true },
      { name: '数字化绩效与问题定性报告', phase: '报告', required: true },
      { name: '整改跟踪与后评价验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 12, amountWan: 2100 },
      { year: '2023', projects: 5, findings: 22, amountWan: 4600 },
      { year: '2024', projects: 7, findings: 31, amountWan: 6200 },
      { year: '2025', projects: 8, findings: 36, amountWan: 7800 },
      { year: '2026', projects: 6, findings: 27, amountWan: 5300 }
    ],
    projects: [
      {
        id: 'sp-dig-01',
        code: 'ZX-2026-301',
        name: '集团数字化转型规划落地与重大项目绩效审计',
        org: '战略发展部、数字化部',
        leader: '程立',
        period: '2026-03-02 至 2026-06-30',
        status: 'ONGOING',
        progress: 64,
        riskLevel: 'HIGH',
        findings: 13,
        amountWan: 6800,
        rectRate: 10,
        planEnd: '2027-03-31',
        teamSize: 8,
        scope: '转型规划执行、12 个 500 万元以上数字化项目与后评价'
      },
      {
        id: 'sp-dig-02',
        code: 'ZX-2026-302',
        name: '数据资产入表与数据资源会计处理专项审计',
        org: '财务部、数据管理部',
        leader: '许文静',
        period: '2026-07-06 至 2026-10-15',
        status: 'REPORTING',
        progress: 93,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 2600,
        rectRate: 45,
        planEnd: '2027-01-25',
        teamSize: 6,
        scope: '2025 年报与 2026 年中期数据资源确认、计量、摊销与披露'
      },
      {
        id: 'sp-dig-03',
        code: 'ZX-2026-303',
        name: '数据中台运营效能与数据质量审计',
        org: '数据管理部',
        leader: '高翔',
        period: '2026-04-13 至 2026-08-31',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'MID',
        findings: 10,
        amountWan: 1200,
        rectRate: 58,
        planEnd: '2027-02-28',
        teamSize: 5,
        scope: '10 个核心数据域、30 个数据服务与数据质量规则运行'
      },
      {
        id: 'sp-dig-04',
        code: 'ZX-2026-304',
        name: '数字化采购与外包供应商专项审计',
        org: '采购管理部、审计部',
        leader: '罗敏',
        period: '2026-01-19 至 2026-05-29',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 9,
        amountWan: 1800,
        rectRate: 100,
        planEnd: '2026-10-31',
        teamSize: 4,
        scope: '近 3 年数字化采购前 30 大供应商、拆单与关联关系'
      },
      {
        id: 'sp-dig-05',
        code: 'ZX-2026-305',
        name: '软件资产与云资源成本效能审计',
        org: '信息技术中心、财务部',
        leader: '邓超',
        period: '2027-02-01 至 2027-04-15',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-06-15',
        teamSize: 3,
        scope: '软件 license、云主机与运维费使用效率及闲置退订'
      }
    ],
    findings: [
      {
        id: 'sf-dig-01',
        code: 'WT-2026-301',
        projectId: 'sp-dig-01',
        projectName: '集团数字化转型规划落地与重大项目绩效审计',
        title: '3 个同类营销系统重复立项，合计投资 6800 万元且数据不互通',
        basis: '集团数字化转型规划与项目组合管理要求',
        amountWan: 6800,
        severity: 'HIGH',
        owner: '数字化部、市场部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-dig-02',
        code: 'WT-2026-302',
        projectId: 'sp-dig-02',
        projectName: '数据资产入表与数据资源会计处理专项审计',
        title: '2 项数据资源不满足确认条件即入表，涉及 2600 万元且未披露会计政策',
        basis: '财会〔2023〕11号；《企业会计准则第6号——无形资产》',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '财务部会计处',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-dig-03',
        code: 'WT-2026-303',
        projectId: 'sp-dig-03',
        projectName: '数据中台运营效能与数据质量审计',
        title: '中台 30 个数据服务中 11 个月调用量为零，核心客户域质量合格率仅 86%',
        basis: '集团数据治理与数据中台管理办法',
        amountWan: 1200,
        severity: 'MID',
        owner: '数据管理部平台组',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-dig-04',
        code: 'WT-2026-304',
        projectId: 'sp-dig-04',
        projectName: '数字化采购与外包供应商专项审计',
        title: '同一供应商 14 笔合同拆单规避公开招标，涉及 1800 万元',
        basis: '《招标投标法》及其实施条例；企业采购管理制度',
        amountWan: 1800,
        severity: 'HIGH',
        owner: '采购管理部',
        dueDate: '2026-12-15',
        status: 'CLOSED'
      },
      {
        id: 'sf-dig-05',
        code: 'WT-2026-305',
        projectId: 'sp-dig-01',
        projectName: '集团数字化转型规划落地与重大项目绩效审计',
        title: '2 个项目未开展后评价即结项，实际业务线上化率低于立项目标 22 个百分点',
        basis: '中央企业投资项目后评价相关要求及集团制度',
        amountWan: 0,
        severity: 'MID',
        owner: '战略发展部',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-dig-06',
        code: 'WT-2026-306',
        projectId: 'sp-dig-03',
        projectName: '数据中台运营效能与数据质量审计',
        title: '数据产品对外共享未做脱敏与合规评估，3 个接口存在个人信息明文返回',
        basis: '《数据安全法》《个人信息保护法》',
        amountWan: 0,
        severity: 'HIGH',
        owner: '数据管理部、法务合规部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-dig-07',
        code: 'WT-2026-307',
        projectId: 'sp-dig-04',
        projectName: '数字化采购与外包供应商专项审计',
        title: '部分数字化项目验收文档未归档，软件著作权与源代码交付清单不完整',
        basis: '集团项目验收与知识产权管理制度',
        amountWan: 0,
        severity: 'LOW',
        owner: '数字化部项目管理办公室',
        dueDate: '2026-12-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'governance/data',
    category: 'digital',
    name: '数据治理审计',
    code: 'ZX-DIG-04',
    priority: 'COMMON',
    tagline: '数据治理体系与数据质量审计',
    summary:
      '围绕数据治理组织、制度标准、数据质量、元数据与主数据管理、数据生命周期开展审计，评价数据责任体系与治理机制运行有效性。重点揭示数据标准缺失、质量问题反复、主数据不一致与数据责任不清等治理短板。',
    objectives: [
      '评价数据治理组织架构、数据所有者与 steward 责任落实情况',
      '审查数据标准、数据模型、元数据与数据字典管理的完整性',
      '测试数据质量规则、问题工单闭环与质量考核机制运行',
      '核查主数据、参考数据与数据生命周期管理有效性',
      '评价数据治理对报表、监管报送与经营决策的支撑能力'
    ],
    scope:
      '覆盖集团数据治理委员会、数据管理部门与 8 个核心数据域（客户、供应商、产品、组织、人员、财务、项目、合同），延伸至 ERP、CRM、SRM、MDM 与数据平台；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: '《中华人民共和国数据安全法》',
        clause: '数据处理者建立健全数据安全管理制度、数据分类分级与风险监测相关条款',
        usage: '用于数据治理与安全责任衔接检查'
      },
      {
        name: '《企业数据资源相关会计处理暂行规定》（财会〔2023〕11号）',
        clause: '数据资源确认、计量、披露及数据治理基础要求相关内容',
        usage: '用于数据资源管理与入表基础审计'
      },
      {
        name: '《信息技术服务 治理 第5部分：大数据治理规范》（GB/T 34960.5-2018）',
        clause: '数据治理组织、制度、数据架构、数据质量、数据安全与数据生命周期治理要求',
        usage: '用于数据治理成熟度评价'
      },
      {
        name: '《数据管理能力成熟度评估模型》（GB/T 36073-2018，DCMM）',
        clause: '数据战略、数据治理、数据架构、数据标准、数据质量、数据安全等能力域等级要求',
        usage: '用于治理能力对标与成熟度评分'
      },
      {
        name: '《企业内部控制应用指引第18号——信息系统》',
        clause: '信息系统建设、运行维护、数据输入输出与数据质量控制相关要求',
        usage: '用于系统数据控制与质量责任审计'
      },
      {
        name: '集团《数据治理管理办法》《数据质量管理办法》《主数据管理办法》',
        clause: '数据 Owner/Steward 职责、标准落地、质量问题分级与考核条款',
        usage: '用于内部治理制度执行检查'
      }
    ],
    risks: [
      {
        area: '治理组织与责任',
        risk: '数据所有者虚化，业务部门不参与标准与质量治理，问题整改推诿',
        level: 'HIGH',
        signal: '数据 Owner 未任命、质量工单超期未处理、考核未纳入绩效',
        programCode: 'P-01',
        alert: true,
        hits: 16,
        amountWan: 0
      },
      {
        area: '数据标准',
        risk: '数据标准与字典缺失或未落地，同义不同名、口径不一致影响报表与监管报送',
        level: 'HIGH',
        signal: '同一客户多编码、指标口径冲突、标准覆盖率低',
        programCode: 'P-03',
        alert: true,
        hits: 21,
        amountWan: 1500
      },
      {
        area: '数据质量',
        risk: '完整性、准确性、及时性问题突出，质量规则覆盖率低且整改无闭环',
        level: 'HIGH',
        signal: '客户手机号缺失率高、财务主数据重复、报送数据反复退回',
        programCode: 'P-04',
        alert: true,
        hits: 38,
        amountWan: 2200
      },
      {
        area: '主数据管理',
        risk: '客户、供应商、组织主数据多头维护，MDM 与业务系统不同步',
        level: 'MID',
        signal: '重复供应商编码、组织架构变更未同步、合并客户单据无法关联',
        programCode: 'P-05',
        alert: false,
        hits: 27,
        amountWan: 980
      },
      {
        area: '元数据与血缘',
        risk: '元数据采集不全、血缘断裂，影响数据溯源、影响分析与审计取证',
        level: 'MID',
        signal: '报表字段无血缘、数据字典与实际表结构不一致',
        programCode: 'P-06',
        alert: false,
        hits: 19,
        amountWan: 0
      },
      {
        area: '生命周期',
        risk: '数据留存与归档策略缺失，历史数据冗余存储，销毁无审批与记录',
        level: 'MID',
        signal: '生产库堆积十年以上数据、到期数据未归档、销毁无台账',
        programCode: 'P-07',
        alert: false,
        hits: 12,
        amountWan: 360
      },
      {
        area: '治理成效',
        risk: '数据治理投入未转化为业务价值，数据服务与报表自动化率低',
        level: 'LOW',
        signal: '治理项目验收后活跃度下降、人工取数仍占比高',
        programCode: 'P-09',
        alert: false,
        hits: 8,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '治理组织与制度审阅',
        method: '审阅数据治理委员会、Owner/Steward 任命、制度体系与考核办法，访谈关键岗位',
        dataSource: 'OA 制度库、任命文件、会议纪要、绩效台账',
        sample: '集团及 8 个数据域责任文件',
        risk: '治理责任悬空'
      },
      {
        code: 'P-02',
        name: '数据战略与治理规划评价',
        method: '检查数据战略、年度计划、预算与治理路线图落地情况，评价与业务战略对齐度',
        dataSource: '战略规划、年度工作计划、预算系统',
        sample: '近 3 年治理规划与总结',
        risk: '治理缺乏统筹'
      },
      {
        code: 'P-03',
        name: '数据标准与数据模型审查',
        method: '比对数据标准、数据字典、概念/逻辑模型与系统实际结构，核查标准落标率',
        dataSource: '数据标准平台、元数据平台、ER 模型、数据库',
        sample: '8 个核心数据域标准全量',
        risk: '标准缺失、口径不一'
      },
      {
        code: 'P-04',
        name: '数据质量规则与工单测试',
        method: '复核质量规则配置、检查结果、问题工单分派整改与复验闭环，独立跑批验证',
        dataSource: '数据质量平台、工单系统、数据仓库、报表平台',
        sample: '120 条质量规则与近 6 个月工单',
        risk: '质量问题失真、整改不闭环'
      },
      {
        code: 'P-05',
        name: '主数据管理专项审计',
        method: '测试客户、供应商、组织、人员主数据的申请、审批、合并、分发与同步控制',
        dataSource: 'MDM、CRM、SRM、HR、ERP',
        sample: '主数据全量 + 抽样 500 条',
        risk: '主数据重复与不一致'
      },
      {
        code: 'P-06',
        name: '元数据与数据血缘检查',
        method: '核查技术/业务元数据采集、血缘解析、数据字典更新与影响分析能力',
        dataSource: '元数据平台、数据开发平台、BI 报表',
        sample: '核心报表 30 张与上游链路',
        risk: '血缘断裂、溯源困难'
      },
      {
        code: 'P-07',
        name: '数据生命周期与归档审计',
        method: '检查数据分类留存期限、归档、备份、销毁审批与记录，评估存储成本',
        dataSource: '数据生命周期平台、备份系统、存储资源台账',
        sample: '核心库表与 5 年以上历史数据',
        risk: '数据冗余、违规销毁'
      },
      {
        code: 'P-08',
        name: '数据安全与权限治理衔接',
        method: '抽查数据分级、访问授权、脱敏与审计日志，验证治理与安全控制协同',
        dataSource: '数据分类分级平台、IAM、数据库审计',
        sample: '敏感数据表 50 张',
        risk: '分级与权限脱节'
      },
      {
        code: 'P-09',
        name: '数据治理成效与报表支撑评价',
        method: '统计报表自动化率、监管报送退回率、数据服务调用与业务满意度',
        dataSource: 'BI 平台、监管报送系统、满意度调查',
        sample: '月度管理报表 40 张',
        risk: '治理价值未体现'
      },
      {
        code: 'P-10',
        name: '治理工具平台运行审计',
        method: '检查数据治理平台功能可用性、规则调度、告警与权限管理及运维记录',
        dataSource: '数据治理平台、运维工单、监控系统',
        sample: '平台近 12 个月运行日志',
        risk: '工具空转、运维不足'
      },
      {
        code: 'P-11',
        name: '数据治理培训与文化评价',
        method: '检查数据素养培训、宣贯与数据责任制执行情况，抽查业务人员认知',
        dataSource: '学习平台、培训记录、访谈记录',
        sample: '3 家二级单位',
        risk: '业务参与度低'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '数据 Owner 任命覆盖率',
        formula: '已任命 Owner 的核心数据域数 / 核心数据域总数 ×100%',
        target: '100%',
        actual: '87.5%',
        unit: '%',
        weight: 12,
        score: 88.0,
        level: specialScoreGrade(88.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '数据标准落标率',
        formula: '已落地标准的数据项数 / 应落标数据项总数 ×100%',
        target: '≥90%',
        actual: '71.0%',
        unit: '%',
        weight: 12,
        score: 72.5,
        level: specialScoreGrade(72.5),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '核心数据质量合格率',
        formula: '质量校验通过记录数 / 校验总记录数 ×100%',
        target: '≥95%',
        actual: '89.6%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: specialScoreGrade(86.0),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '质量问题工单闭环率',
        formula: '按期闭环工单 / 应闭环工单总数 ×100%',
        target: '≥90%',
        actual: '76.8%',
        unit: '%',
        weight: 11,
        score: 78.5,
        level: specialScoreGrade(78.5),
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '主数据重复率',
        formula: '重复主数据记录数 / 主数据总量 ×100%（逆向）',
        target: '≤1%',
        actual: '3.4%',
        unit: '%',
        weight: 11,
        score: 69.0,
        level: specialScoreGrade(69.0),
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '元数据采集覆盖率',
        formula: '已采集元数据的核心系统数 / 应采集系统数 ×100%',
        target: '≥90%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: specialScoreGrade(80.5),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '监管报送一次通过率',
        formula: '一次校验通过报送次数 / 报送总次数 ×100%',
        target: '≥95%',
        actual: '88.2%',
        unit: '%',
        weight: 11,
        score: 85.0,
        level: specialScoreGrade(85.0),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '报表自动化率',
        formula: '自动生成报表数 / 管理报表总数 ×100%',
        target: '≥80%',
        actual: '67.5%',
        unit: '%',
        weight: 11,
        score: 71.5,
        level: specialScoreGrade(71.5),
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '数据治理考核纳入率',
        formula: '已纳入绩效考核的数据责任单位数 / 应纳入单位数 ×100%',
        target: '100%',
        actual: '62.0%',
        unit: '%',
        weight: 10,
        score: 65.5,
        level: specialScoreGrade(65.5),
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '治理责任',
        symptom: '数据 Owner 未正式任命，质量问题工单在 IT 与业务间推诿，未纳入考核',
        basis: 'GB/T 34960.5-2018 数据治理组织要求；集团数据治理办法',
        handling: '正式任命 Owner/Steward，明确 RACI 并纳入绩效考核',
        severity: 'HIGH'
      },
      {
        type: '数据标准',
        symptom: '客户、供应商等核心数据无统一标准，指标口径在财务与业务报表间不一致',
        basis: 'GB/T 36073-2018（DCMM）数据标准能力域；集团数据标准管理办法',
        handling: '发布核心数据标准与指标口径，推动系统落标与差异整改',
        severity: 'HIGH'
      },
      {
        type: '数据质量',
        symptom: '客户联系方式、银行账号等关键字段缺失或错误，质量规则覆盖不足且无复验',
        basis: '《企业内部控制应用指引第18号——信息系统》数据质量控制要求',
        handling: '补齐质量规则，建立工单—整改—复验闭环与质量看板',
        severity: 'HIGH'
      },
      {
        type: '主数据',
        symptom: '同一供应商在 SRM 与 ERP 存在多个编码，客户合并后单据无法关联',
        basis: '集团主数据管理办法；MDM 建设规范',
        handling: '开展主数据清洗与合并，强化 MDM 唯一入口与分发控制',
        severity: 'MID'
      },
      {
        type: '元数据血缘',
        symptom: '报表字段无血缘说明，源系统变更后无法评估下游影响，数据字典过时',
        basis: 'GB/T 36073-2018 数据架构与元数据管理要求',
        handling: '完善元数据采集与血缘解析，建立变更影响分析流程',
        severity: 'MID'
      },
      {
        type: '生命周期',
        symptom: '生产库长期堆积历史数据，到期数据归档与销毁无审批记录',
        basis: '《数据安全法》数据处理安全义务；集团数据生命周期管理规定',
        handling: '制定留存与销毁策略，补齐归档、销毁审批与审计记录',
        severity: 'MID'
      },
      {
        type: '报送质量',
        symptom: '监管报送数据多次因口径与质量问题被退回，报送前无独立校验',
        basis: '监管报送制度及企业数据质量管理要求',
        handling: '建立报送校验规则与责任追究，开展报送数据专项治理',
        severity: 'HIGH'
      },
      {
        type: '治理成效',
        symptom: '治理平台建成后使用率低，业务仍依赖线下台账与人工取数',
        basis: 'DCMM 数据治理价值创造相关要求',
        handling: '以数据产品与场景牵引运营，建立服务目录与满意度评价',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '主数据重复识别模型',
        logic: '对客户、供应商名称、统一社会信用代码、银行账号、联系方式进行模糊匹配与规则打分，识别疑似重复主数据',
        source: 'MDM、CRM、SRM、ERP',
        hits: 27,
        amountWan: 980
      },
      {
        name: '数据质量问题闭环超期模型',
        logic: '关联质量规则结果、工单分派与整改期限，筛选超期未整改、重复发生且无复验记录的问题',
        source: '数据质量平台、工单系统',
        hits: 38,
        amountWan: 2200
      },
      {
        name: '指标口径不一致识别模型',
        logic: '比对 BI 报表、监管报送与财务总账中的同名指标公式与取值，识别口径差异与手工调整',
        source: 'BI 平台、监管报送系统、财务总账、指标平台',
        hits: 16,
        amountWan: 1500
      },
      {
        name: '数据生命周期异常模型',
        logic: '分析表数据量、最后访问时间与留存策略，识别超期未归档、长期未访问与无销毁审批的数据',
        source: '数据平台、存储台账、元数据平台',
        hits: 12,
        amountWan: 360
      }
    ],
    templates: [
      { name: '数据治理审计方案与成熟度评价表', phase: '计划', required: true },
      { name: '治理组织与制度审阅底稿', phase: '现场', required: true },
      { name: '数据标准与质量规则测试底稿', phase: '现场', required: true },
      { name: '主数据与元数据核查底稿', phase: '现场', required: true },
      { name: '数据治理审计报告与定性表', phase: '报告', required: true },
      { name: '治理问题整改验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 15, amountWan: 620 },
      { year: '2023', projects: 4, findings: 21, amountWan: 980 },
      { year: '2024', projects: 5, findings: 29, amountWan: 1460 },
      { year: '2025', projects: 6, findings: 34, amountWan: 1820 },
      { year: '2026', projects: 5, findings: 26, amountWan: 1350 }
    ],
    projects: [
      {
        id: 'sp-govdata-01',
        code: 'ZX-2026-401',
        name: '集团数据治理体系运行有效性审计',
        org: '数据管理部',
        leader: '顾岚',
        period: '2026-02-23 至 2026-05-31',
        status: 'ONGOING',
        progress: 70,
        riskLevel: 'MID',
        findings: 11,
        amountWan: 1500,
        rectRate: 20,
        planEnd: '2027-03-31',
        teamSize: 6,
        scope: '治理组织、标准、质量、元数据与考核机制，覆盖 8 个核心数据域'
      },
      {
        id: 'sp-govdata-02',
        code: 'ZX-2026-402',
        name: '客户与供应商主数据质量专项审计',
        org: 'CRM 运营中心、采购管理部',
        leader: '白若溪',
        period: '2026-06-15 至 2026-09-30',
        status: 'REPORTING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 980,
        rectRate: 42,
        planEnd: '2027-01-20',
        teamSize: 5,
        scope: '客户、供应商主数据重复、合并、分发与 MDM 控制'
      },
      {
        id: 'sp-govdata-03',
        code: 'ZX-2026-403',
        name: '监管报送数据质量与口径一致性审计',
        org: '财务部、风控合规部',
        leader: '秦宇',
        period: '2026-04-01 至 2026-07-15',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 2200,
        rectRate: 60,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: '12 项监管报送、管理报表与财务总账口径一致性'
      },
      {
        id: 'sp-govdata-04',
        code: 'ZX-2026-404',
        name: '数据生命周期与存储成本审计',
        org: '信息技术中心',
        leader: '侯磊',
        period: '2026-01-08 至 2026-03-25',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 5,
        amountWan: 360,
        rectRate: 100,
        planEnd: '2026-08-31',
        teamSize: 3,
        scope: '数据归档、销毁审批、存储冗余与成本优化'
      },
      {
        id: 'sp-govdata-05',
        code: 'ZX-2026-405',
        name: '二级单位数据治理成熟度评估',
        org: '审计部、数据管理部',
        leader: '孟瑶',
        period: '2027-03-01 至 2027-05-20',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-07-31',
        teamSize: 5,
        scope: '6 家二级单位 DCMM 对标与治理能力提升'
      }
    ],
    findings: [
      {
        id: 'sf-govdata-01',
        code: 'WT-2026-401',
        projectId: 'sp-govdata-02',
        projectName: '客户与供应商主数据质量专项审计',
        title: '供应商主数据存在重复编码 1,286 条，涉及 3 家供应商合并后往来账款无法核销',
        basis: '集团主数据管理办法；《企业内部控制应用指引第18号——信息系统》',
        amountWan: 980,
        severity: 'HIGH',
        owner: '采购管理部主数据组',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-govdata-02',
        code: 'WT-2026-402',
        projectId: 'sp-govdata-03',
        projectName: '监管报送数据质量与口径一致性审计',
        title: '3 项监管报送指标与财务总账口径不一致，2025 年被监管退回 5 次',
        basis: '监管报送制度；GB/T 36073-2018 数据标准要求',
        amountWan: 2200,
        severity: 'HIGH',
        owner: '财务部报表处',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govdata-03',
        code: 'WT-2026-403',
        projectId: 'sp-govdata-01',
        projectName: '集团数据治理体系运行有效性审计',
        title: '8 个核心数据域中 5 个未正式任命数据 Owner，质量工单平均超期 46 天',
        basis: 'GB/T 34960.5-2018 数据治理组织要求',
        amountWan: 0,
        severity: 'MID',
        owner: '数据管理部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govdata-04',
        code: 'WT-2026-404',
        projectId: 'sp-govdata-03',
        projectName: '监管报送数据质量与口径一致性审计',
        title: '客户手机号、银行账号等关键字段缺失率 6.8%，质量规则仅覆盖 40% 核心表',
        basis: '《企业内部控制应用指引第18号——信息系统》',
        amountWan: 0,
        severity: 'HIGH',
        owner: '数据管理部质量组',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-govdata-05',
        code: 'WT-2026-405',
        projectId: 'sp-govdata-04',
        projectName: '数据生命周期与存储成本审计',
        title: '生产库堆积 2018 年前历史数据约 18TB，数据销毁无审批与记录',
        basis: '《数据安全法》数据处理安全义务；集团生命周期管理规定',
        amountWan: 360,
        severity: 'MID',
        owner: '信息技术中心数据库组',
        dueDate: '2026-12-20',
        status: 'CLOSED'
      },
      {
        id: 'sf-govdata-06',
        code: 'WT-2026-406',
        projectId: 'sp-govdata-01',
        projectName: '集团数据治理体系运行有效性审计',
        title: '核心报表 30 张中 11 张无数据血缘，源系统变更影响无法评估',
        basis: 'GB/T 36073-2018 元数据管理要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '数据管理部平台组',
        dueDate: '2027-04-30',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'governance/privacy',
    category: 'digital',
    name: '隐私保护审计',
    code: 'ZX-DIG-05',
    priority: 'COMMON',
    tagline: '个人信息全生命周期合规审计',
    summary:
      '围绕个人信息处理告知同意、最小必要、个人权利保障、个人信息保护影响评估与第三方共享开展审计，评价隐私管理体系与技术措施有效性。重点揭示过度收集、强制授权、权利请求处理不力、员工与客户信息泄露等隐私合规风险。',
    objectives: [
      '评价个人信息保护治理架构、制度与个人信息保护负责人履职情况',
      '测试告知同意、最小必要、目的限制与敏感个人信息保护合规性',
      '核查个人信息查阅、复制、更正、删除、撤回同意与可携带权利落实',
      '审计个人信息保护影响评估（PIA）、第三方共享与委托处理管理',
      '检查隐私安全事件应急、投诉举报处置与未成年人信息保护'
    ],
    scope:
      '覆盖面向客户的 App、小程序、官网、营销系统与客服系统，以及 HR、OA、门禁等员工信息处理场景；延伸至 30 家主要第三方 SDK 与数据处理服务商；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: '《中华人民共和国个人信息保护法》',
        clause: '告知同意、最小必要、敏感个人信息、个人权利、个人信息保护影响评估、委托处理与共同处理相关条款',
        usage: '用于个人信息处理活动全流程合规审计'
      },
      {
        name: '《中华人民共和国数据安全法》',
        clause: '数据分类分级、数据安全保护义务与风险监测处置相关条款',
        usage: '用于个人信息安全措施与事件处置检查'
      },
      {
        name: '《中华人民共和国网络安全法》',
        clause: '个人信息收集使用规则、不得泄露篡改毁损及日志留存相关条款',
        usage: '用于网络运营者个人信息保护义务检查'
      },
      {
        name: '《网络数据安全管理条例》（国务院令第790号，2025年施行）',
        clause: '个人信息处理、网络平台服务提供者义务、数据出境与投诉处理相关章节',
        usage: '用于最新监管口径对照'
      },
      {
        name: '《信息安全技术 个人信息安全规范》（GB/T 35273-2020）',
        clause: '个人信息收集、存储、使用、共享、转让、公开披露与个人信息安全事件处置要求',
        usage: '用于隐私控制基线与测评'
      },
      {
        name: '《个人信息保护影响评估指南》（GB/T 39335-2020）',
        clause: 'PIA 评估流程、风险识别、评估指标与报告要求',
        usage: '用于影响评估质量审计'
      }
    ],
    risks: [
      {
        area: '告知同意',
        risk: '隐私政策冗长晦涩、默认勾选与捆绑同意，敏感信息单独同意缺失',
        level: 'HIGH',
        signal: '首次启动未弹隐私政策、勾选框默认选中、敏感权限无单独同意',
        programCode: 'P-02',
        alert: true,
        hits: 17,
        amountWan: 0
      },
      {
        area: '最小必要',
        risk: '超范围收集通讯录、位置、相册等权限，业务功能与信息收集不匹配',
        level: 'HIGH',
        signal: '权限申请与功能无关、后台频繁读取、SDK 超范围采集',
        programCode: 'P-03',
        alert: true,
        hits: 24,
        amountWan: 0
      },
      {
        area: '个人权利',
        risk: '查阅、复制、更正、删除、撤回同意与账号注销请求处理超期或无渠道',
        level: 'HIGH',
        signal: '客服工单无隐私标签、注销流程需线下、删除请求无系统闭环',
        programCode: 'P-04',
        alert: true,
        hits: 13,
        amountWan: 0
      },
      {
        area: '敏感信息',
        risk: '身份证、银行卡、人脸、健康等敏感个人信息未加密、未做单独告知与 PIA',
        level: 'HIGH',
        signal: '敏感字段明文存储、人脸识别无替代方案、PIA 报告缺失',
        programCode: 'P-05',
        alert: true,
        hits: 9,
        amountWan: 1200
      },
      {
        area: '第三方共享',
        risk: 'SDK 与外包服务商共享个人信息未签数据处理协议、未做尽调与清单管理',
        level: 'MID',
        signal: 'SDK 清单不全、无 DPA、共享接口无审批',
        programCode: 'P-06',
        alert: false,
        hits: 15,
        amountWan: 0
      },
      {
        area: '员工信息',
        risk: '员工人脸、监控、考勤与背景调查信息收集缺乏告知与必要性论证',
        level: 'MID',
        signal: '门禁人脸无替代方式、监控覆盖私密区域、背调未获授权',
        programCode: 'P-07',
        alert: false,
        hits: 8,
        amountWan: 0
      },
      {
        area: '投诉与事件',
        risk: '隐私投诉处置无台账，泄露事件通知与报告机制不健全',
        level: 'MID',
        signal: '12315/监管转办超期、无泄露应急预案与演练',
        programCode: 'P-08',
        alert: false,
        hits: 6,
        amountWan: 300
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '隐私治理体系与责任人审查',
        method: '审阅个人信息保护负责人任命、制度、组织与预算，检查隐私合规考核与培训',
        dataSource: 'OA 制度库、任命文件、培训平台、会议纪要',
        sample: '总部及 4 家二级单位',
        risk: '治理责任与资源不足'
      },
      {
        code: 'P-02',
        name: '告知同意与隐私政策测试',
        method: '真机走查 App/小程序首次启动、权限申请、隐私政策与单独同意流程，核验版本更新机制',
        dataSource: '应用商店、测试设备、隐私政策库、埋点日志',
        sample: '12 个主要应用与 30 个功能点',
        risk: '告知同意缺陷'
      },
      {
        code: 'P-03',
        name: '最小必要与权限审计',
        method: '分析权限申请清单、SDK 行为与后台数据采集，比对业务功能与收集字段',
        dataSource: '应用检测平台、SDK 清单、API 网关、数据字典',
        sample: '全部 App 权限与前 20 个 SDK',
        risk: '过度收集与隐形采集'
      },
      {
        code: 'P-04',
        name: '个人权利请求闭环测试',
        method: '以测试账号发起查阅、复制、更正、删除、撤回同意、注销与可携带请求，计时并核验结果',
        dataSource: '客服系统、隐私请求工单、IAM、数据平台',
        sample: '每类权利请求 10 笔',
        risk: '权利保障不到位'
      },
      {
        code: 'P-05',
        name: '敏感个人信息保护审计',
        method: '核查敏感信息识别、单独同意、PIA、加密脱敏、访问控制与留存期限',
        dataSource: '数据分类分级平台、数据库审计、PIA 报告、KMS',
        sample: '身份证/银行卡/人脸/健康数据域',
        risk: '敏感信息泄露'
      },
      {
        code: 'P-06',
        name: '第三方共享与委托处理审查',
        method: '审阅 SDK 与服务商清单、数据处理协议（DPA）、安全评估、共享审批与退出机制',
        dataSource: 'SRM、合同台账、SDK 管理平台、数据共享审批流',
        sample: '30 家主要 SDK 与数据服务商',
        risk: '第三方泄露与违规共享'
      },
      {
        code: 'P-07',
        name: '员工与场景化隐私检查',
        method: '检查 HR、门禁、监控、背调、营销画像等场景的告知、必要性与最小化措施',
        dataSource: 'HR 系统、门禁与监控平台、营销系统、OA 审批',
        sample: '3 个员工场景与 2 个营销场景',
        risk: '员工与客户隐私侵权'
      },
      {
        code: 'P-08',
        name: '隐私投诉与事件应急评估',
        method: '分析投诉举报、监管转办与隐私事件，检查应急预案、通知报告与演练',
        dataSource: '客服工单、12345/12315 台账、SOC、应急演练记录',
        sample: '近 12 个月投诉与事件全量',
        risk: '处置不力、监管处罚'
      },
      {
        code: 'P-09',
        name: '隐私影响评估（PIA）质量复核',
        method: '抽查新业务、新系统、新共享场景 PIA 报告，核验风险识别与缓解措施落地',
        dataSource: 'PIA 台账、项目立项材料、整改记录',
        sample: '近 2 年 15 份 PIA',
        risk: '评估流于形式'
      },
      {
        code: 'P-10',
        name: '未成年人与特殊群体保护检查',
        method: '检查未成年人模式、年龄识别、监护人同意与青少年信息处理规则',
        dataSource: 'App 未成年人模式、用户画像、隐私政策',
        sample: '面向公众的 5 个应用',
        risk: '未成年人信息违规处理'
      },
      {
        code: 'P-11',
        name: '隐私技术措施有效性验证',
        method: '测试脱敏、加密、令牌化、数据最小化与隐私计算等技术措施运行有效性',
        dataSource: '数据安全平台、KMS、脱敏平台、数据库审计',
        sample: '核心数据域 20 张表',
        risk: '技术防护失效'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '隐私合规制度完备率',
        formula: '已建立并执行的隐私制度数 / 应建立制度数 ×100%',
        target: '100%',
        actual: '90.0%',
        unit: '%',
        weight: 12,
        score: 89.0,
        level: specialScoreGrade(89.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: 'App 隐私检测通过率',
        formula: '检测通过应用数 / 受检应用总数 ×100%',
        target: '≥95%',
        actual: '75.0%',
        unit: '%',
        weight: 12,
        score: 76.0,
        level: specialScoreGrade(76.0),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '权限与收集最小必要符合率',
        formula: '符合最小必要的权限/字段数 / 抽查总数 ×100%',
        target: '≥95%',
        actual: '82.0%',
        unit: '%',
        weight: 11,
        score: 81.5,
        level: specialScoreGrade(81.5),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '个人权利请求按时办结率',
        formula: '法定时限内办结请求数 / 请求总数 ×100%',
        target: '≥95%',
        actual: '78.6%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: specialScoreGrade(79.0),
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '敏感信息加密覆盖率',
        formula: '已加密敏感字段数 / 应加密敏感字段总数 ×100%',
        target: '100%',
        actual: '86.4%',
        unit: '%',
        weight: 11,
        score: 85.5,
        level: specialScoreGrade(85.5),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '第三方 DPA 签署率',
        formula: '已签署数据处理协议的服务商数 / 应签署总数 ×100%',
        target: '100%',
        actual: '70.0%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: specialScoreGrade(72.0),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: 'PIA 应评尽评率',
        formula: '已完成 PIA 的高风险场景数 / 应评估场景总数 ×100%',
        target: '100%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: specialScoreGrade(80.5),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '隐私投诉办结满意率',
        formula: '满意办结投诉数 / 办结投诉总数 ×100%',
        target: '≥90%',
        actual: '84.2%',
        unit: '%',
        weight: 11,
        score: 83.0,
        level: specialScoreGrade(83.0),
        trend: 'FLAT'
      },
      {
        code: 'I-09',
        name: '隐私培训覆盖率',
        formula: '完成隐私培训员工数 / 应培训员工数 ×100%',
        target: '≥95%',
        actual: '92.8%',
        unit: '%',
        weight: 10,
        score: 91.0,
        level: specialScoreGrade(91.0),
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '告知同意',
        symptom: '隐私政策未在首次启动显著展示，默认勾选同意，敏感信息无单独同意弹窗',
        basis: '《个人信息保护法》第十三条、第十四条、第十七条及敏感信息单独同意条款',
        handling: '整改弹窗与同意机制，更新隐私政策并重新取得同意',
        severity: 'HIGH'
      },
      {
        type: '超范围收集',
        symptom: 'App 强制索取通讯录、位置等与核心功能无关权限，后台高频读取',
        basis: '《个人信息保护法》第六条最小必要原则；GB/T 35273-2020',
        handling: '清理无关权限与采集行为，优化功能与权限关联',
        severity: 'HIGH'
      },
      {
        type: '权利请求',
        symptom: '账号注销需线下提交材料，删除与复制请求超过 15 个工作日未响应',
        basis: '《个人信息保护法》第四十四条至第四十七条个人权利条款',
        handling: '上线线上权利请求入口与工单 SLA，完成存量请求清理',
        severity: 'HIGH'
      },
      {
        type: '敏感信息',
        symptom: '人脸、身份证、银行卡信息明文存储，未开展 PIA 且无替代验证方式',
        basis: '《个人信息保护法》第二十八条至第三十二条敏感个人信息条款；GB/T 39335-2020',
        handling: '加密脱敏、补做 PIA，提供非人脸替代方案并限制访问',
        severity: 'HIGH'
      },
      {
        type: '第三方共享',
        symptom: '20 余个 SDK 未签数据处理协议，共享个人信息无审批与清单',
        basis: '《个人信息保护法》第二十一条委托处理、第二十三条对外提供条款',
        handling: '完成 SDK 尽调、DPA 签署与共享台账，下架不合规 SDK',
        severity: 'MID'
      },
      {
        type: '员工隐私',
        symptom: '门禁强制人脸识别且无替代方式，办公监控覆盖更衣室、卫生间附近区域',
        basis: '《个人信息保护法》第十三条、第二十六条公共场所图像采集条款',
        handling: '提供刷卡等替代方式，调整监控点位并告知',
        severity: 'MID'
      },
      {
        type: '营销画像',
        symptom: '基于个人信息的自动化营销未提供拒绝渠道，画像标签可用于差别定价',
        basis: '《个人信息保护法》第二十四条自动化决策条款',
        handling: '提供关闭个性化推荐与拒绝营销选项，审计定价规则',
        severity: 'MID'
      },
      {
        type: '事件处置',
        symptom: '客户信息泄露事件未按规定通知监管与个人，无应急预案和演练',
        basis: '《个人信息保护法》第五十七条泄露通知与补救条款',
        handling: '完善应急预案、报告流程与演练，复盘已发生事件',
        severity: 'HIGH'
      }
    ],
    models: [
      {
        name: 'App 权限与功能最小必要匹配模型',
        logic: '解析 App 权限清单、SDK 行为与功能页面，识别与核心业务无关的权限申请和后台采集',
        source: '应用检测平台、SDK 清单、API 网关',
        hits: 24,
        amountWan: 0
      },
      {
        name: '个人权利请求超期模型',
        logic: '关联隐私请求工单与法定时限，识别查阅、删除、注销等请求超期未办结及无处理记录事项',
        source: '客服系统、隐私工单、IAM、数据平台',
        hits: 13,
        amountWan: 0
      },
      {
        name: '敏感个人信息明文暴露模型',
        logic: '扫描数据库、日志、接口与文件中的身份证、银行卡、手机号、人脸特征，识别未加密与未脱敏存储传输',
        source: '数据分类分级平台、数据库审计、DLP、API 网关',
        hits: 9,
        amountWan: 1200
      },
      {
        name: '第三方 SDK 违规共享模型',
        logic: '比对 SDK 清单、数据共享审批、DPA 与实际网络外传流量，识别未签约、未披露的第三方共享',
        source: 'SDK 管理平台、网络流量分析、合同台账',
        hits: 15,
        amountWan: 0
      }
    ],
    templates: [
      { name: '隐私保护审计方案与资料清单', phase: '计划', required: true },
      { name: '告知同意与 App 走查底稿', phase: '现场', required: true },
      { name: '个人权利请求测试底稿', phase: '现场', required: true },
      { name: '敏感信息与第三方共享核查表', phase: '现场', required: true },
      { name: '隐私合规审计报告与定性表', phase: '报告', required: true },
      { name: '隐私整改与复测验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 2, findings: 10, amountWan: 200 },
      { year: '2023', projects: 4, findings: 18, amountWan: 480 },
      { year: '2024', projects: 5, findings: 26, amountWan: 900 },
      { year: '2025', projects: 7, findings: 33, amountWan: 1500 },
      { year: '2026', projects: 6, findings: 24, amountWan: 1050 }
    ],
    projects: [
      {
        id: 'sp-priv-01',
        code: 'ZX-2026-501',
        name: '客户个人信息处理合规专项审计',
        org: '法务合规部、客户体验中心',
        leader: '沈知微',
        period: '2026-03-09 至 2026-06-20',
        status: 'ONGOING',
        progress: 66,
        riskLevel: 'HIGH',
        findings: 12,
        amountWan: 1200,
        rectRate: 15,
        planEnd: '2027-03-31',
        teamSize: 7,
        scope: '12 个 App/小程序、营销与客服系统个人信息处理全流程'
      },
      {
        id: 'sp-priv-02',
        code: 'ZX-2026-502',
        name: '第三方 SDK 与数据服务商隐私合规审计',
        org: '法务合规部、数字化部',
        leader: '韩冰',
        period: '2026-05-11 至 2026-08-29',
        status: 'REPORTING',
        progress: 94,
        riskLevel: 'MID',
        findings: 8,
        amountWan: 0,
        rectRate: 38,
        planEnd: '2027-01-31',
        teamSize: 5,
        scope: '30 家 SDK 与数据处理服务商尽调、DPA 与共享链路'
      },
      {
        id: 'sp-priv-03',
        code: 'ZX-2026-503',
        name: '员工个人信息与职场监控合规审计',
        org: '人力资源部、行政安保部',
        leader: '冯雪',
        period: '2026-04-06 至 2026-07-10',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 0,
        rectRate: 66,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: 'HR、门禁人脸、办公监控、背景调查与员工画像场景'
      },
      {
        id: 'sp-priv-04',
        code: 'ZX-2026-504',
        name: '2025 年度隐私投诉与事件处置回头看',
        org: '客户体验中心、安全运营中心',
        leader: '蒋楠',
        period: '2026-01-12 至 2026-03-31',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 300,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 3,
        scope: '上年度 42 件隐私投诉与 2 起事件整改验收'
      },
      {
        id: 'sp-priv-05',
        code: 'ZX-2026-505',
        name: '未成年人保护与自动化决策专项检查',
        org: '法务合规部、产品部',
        leader: '任远',
        period: '2027-02-22 至 2027-05-15',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-06-30',
        teamSize: 4,
        scope: '未成年人模式、个性化推荐与自动化营销决策审计'
      }
    ],
    findings: [
      {
        id: 'sf-priv-01',
        code: 'WT-2026-501',
        projectId: 'sp-priv-01',
        projectName: '客户个人信息处理合规专项审计',
        title: '2 款 App 强制索取通讯录与位置权限，17 项隐私政策告知不符合单独同意要求',
        basis: '《个人信息保护法》第六条、第十四条及敏感信息条款',
        amountWan: 0,
        severity: 'HIGH',
        owner: '数字化产品部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-priv-02',
        code: 'WT-2026-502',
        projectId: 'sp-priv-02',
        projectName: '第三方 SDK 与数据服务商隐私合规审计',
        title: '21 个 SDK 未签署数据处理协议，其中 6 个存在未披露的个人信息外传',
        basis: '《个人信息保护法》第二十一条、第二十三条',
        amountWan: 0,
        severity: 'HIGH',
        owner: '数字化部、采购管理部',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-priv-03',
        code: 'WT-2026-503',
        projectId: 'sp-priv-03',
        projectName: '员工个人信息与职场监控合规审计',
        title: '总部门禁强制人脸核验且无替代方式，3 处监控点位覆盖非公共区域',
        basis: '《个人信息保护法》第十三条、第二十六条',
        amountWan: 0,
        severity: 'MID',
        owner: '行政安保部、人力资源部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-priv-04',
        code: 'WT-2026-504',
        projectId: 'sp-priv-01',
        projectName: '客户个人信息处理合规专项审计',
        title: '客户删除与账号注销请求平均耗时 22 个工作日，13 笔超法定时限',
        basis: '《个人信息保护法》第四十七条、第五十条',
        amountWan: 0,
        severity: 'HIGH',
        owner: '客户体验中心、IT 服务台',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-priv-05',
        code: 'WT-2026-505',
        projectId: 'sp-priv-01',
        projectName: '客户个人信息处理合规专项审计',
        title: '客户身份证号、银行卡号在客服系统与日志中明文存储，涉及约 86 万条',
        basis: '《个人信息保护法》第五十一条安全保护措施；GB/T 35273-2020',
        amountWan: 1200,
        severity: 'HIGH',
        owner: '信息技术中心数据安全组',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-priv-06',
        code: 'WT-2026-506',
        projectId: 'sp-priv-04',
        projectName: '2025 年度隐私投诉与事件处置回头看',
        title: '2 起客户信息泄露事件未在规定时限内向监管报告，应急演练未覆盖泄露场景',
        basis: '《个人信息保护法》第五十七条',
        amountWan: 300,
        severity: 'MID',
        owner: '安全运营中心、法务合规部',
        dueDate: '2026-09-15',
        status: 'CLOSED'
      },
      {
        id: 'sf-priv-07',
        code: 'WT-2026-507',
        projectId: 'sp-priv-04',
        projectName: '2025 年度隐私投诉与事件处置回头看',
        title: '隐私政策历史版本归档不完整，部分版本未标注生效日期与变更说明',
        basis: '《个人信息保护法》告知义务；GB/T 35273-2020',
        amountWan: 0,
        severity: 'LOW',
        owner: '法务合规部',
        dueDate: '2026-12-20',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'governance/it',
    category: 'digital',
    name: 'IT 治理审计',
    code: 'ZX-DIG-06',
    priority: 'COMMON',
    tagline: 'IT 战略、投资与治理体系审计',
    summary:
      '以 COBIT 与企业架构方法为框架，评价 IT 治理架构、战略对齐、投资组合、组织职责、外包 sourcing 与 IT 价值交付。重点揭示 IT 与业务脱节、投资分散、架构失控、外包依赖与 IT 风险治理薄弱等问题。',
    objectives: [
      '评价董事会与管理层 IT 治理职责、决策机制与治理指标体系',
      '审查 IT 战略与业务战略对齐、年度计划与预算执行',
      '评价 IT 投资组合管理、项目优先级与价值实现机制',
      '审查企业架构、数据架构与技术标准执行及技术债管理',
      '评价 IT 外包、供应商与 IT 风险、合规管理体系有效性'
    ],
    scope:
      '覆盖集团信息化领导机构、信息技术中心及 6 家二级单位 IT 管理部门，延伸至 IT 投资、外包合同、架构评审与 IT 风险台账；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: 'COBIT 2019 框架',
        clause: 'EDM 治理域与 APO/BAI/DSS/MEA 管理域中战略、组合、架构、供应商、风险与绩效评价目标',
        usage: '用于 IT 治理成熟度模型与审计程序设计'
      },
      {
        name: '《企业内部控制基本规范》及配套指引',
        clause: '内部控制环境、风险评估、控制活动与信息系统控制相关要求',
        usage: '用于 IT 治理与内控融合评价'
      },
      {
        name: '《中央企业信息化水平评价暂行办法》及相关评价指引',
        clause: '信息化领导力、基础建设、应用集成、信息安全与信息化绩效评价维度（按现行版本执行）',
        usage: '用于信息化水平对标'
      },
      {
        name: '《信息技术服务 治理 第1部分：治理框架》（GB/T 34960.1-2017）',
        clause: 'IT 治理框架、治理目标、治理机制与评价要求',
        usage: '用于治理体系完整性评价'
      },
      {
        name: '《信息技术 企业架构》相关国家标准（GB/T 36074 系列）',
        clause: '企业架构设计、架构治理与架构资产相关要求',
        usage: '用于架构治理审计'
      },
      {
        name: '集团《信息化管理办法》《IT 投资管理办法》《外包服务管理办法》',
        clause: 'IT 决策权限、立项审批、架构评审、供应商与绩效考核条款',
        usage: '用于内部制度执行检查'
      }
    ],
    risks: [
      {
        area: '治理架构',
        risk: 'IT 治理委员会空转，重大 IT 决策缺乏业务与风险部门参与，职责边界不清',
        level: 'HIGH',
        signal: '委员会年度会议次数少、议题无决议跟踪、IT 部门既当运动员又当裁判员',
        programCode: 'P-01',
        alert: true,
        hits: 7,
        amountWan: 0
      },
      {
        area: '战略对齐',
        risk: 'IT 战略与业务战略脱节，年度计划由技术驱动，业务需求满意度低',
        level: 'HIGH',
        signal: '无业务需求组合管理、IT 项目未映射业务目标、满意度调查偏低',
        programCode: 'P-02',
        alert: true,
        hits: 10,
        amountWan: 0
      },
      {
        area: '投资组合',
        risk: 'IT 投资分散、重复建设，预算执行与项目价值评价脱节',
        level: 'HIGH',
        signal: '同类系统多套、预算调剂频繁、项目无 ROI 后评价',
        programCode: 'P-03',
        alert: true,
        hits: 12,
        amountWan: 5600
      },
      {
        area: '架构管理',
        risk: '企业架构与技术标准缺失，系统集成困难、技术栈碎片化，技术债累积',
        level: 'MID',
        signal: '无架构评审记录、接口点对点、老旧技术栈占比高',
        programCode: 'P-04',
        alert: false,
        hits: 15,
        amountWan: 0
      },
      {
        area: '外包与供应商',
        risk: '核心系统过度依赖单一外包商，知识转移不足，合同 SLA 与退出机制薄弱',
        level: 'MID',
        signal: '单一供应商占比超 40%、无源代码托管、SLA 考核未扣款',
        programCode: 'P-05',
        alert: true,
        hits: 9,
        amountWan: 2100
      },
      {
        area: 'IT 风险与合规',
        risk: 'IT 风险台账不完整，等保、数据合规、业务连续性风险未纳入全面风险管理',
        level: 'MID',
        signal: 'IT 风险未进集团风险库、无业务连续性计划演练',
        programCode: 'P-06',
        alert: false,
        hits: 11,
        amountWan: 0
      },
      {
        area: '价值交付',
        risk: 'IT 绩效指标重投入轻产出，系统使用率与业务效益缺乏量化评价',
        level: 'LOW',
        signal: 'KPI 以项目数和预算为主、无系统活跃度与收益指标',
        programCode: 'P-07',
        alert: false,
        hits: 8,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: 'IT 治理架构与职责评价',
        method: '审阅治理委员会章程、议事规则、会议纪要与职责矩阵，访谈董事会、管理层与业务代表',
        dataSource: 'OA 会议纪要、治理制度、任命文件',
        sample: '近 2 年委员会会议与决议',
        risk: '治理机制空转'
      },
      {
        code: 'P-02',
        name: 'IT 战略与业务对齐审查',
        method: '比对 IT 战略、业务战略、年度计划与需求台账，评价需求管理与业务参与机制',
        dataSource: '战略规划、IT 计划、需求管理系统、满意度调查',
        sample: '集团及 3 家二级单位',
        risk: '战略脱节'
      },
      {
        code: 'P-03',
        name: 'IT 投资组合与预算审计',
        method: '分析 IT 预算、项目组合、立项与后评价，核查投资决策权限与重复建设',
        dataSource: '预算系统、投资管理系统、财务总账、项目台账',
        sample: '近 3 年 IT 投资 500 万元以上项目',
        risk: '投资浪费与决策违规'
      },
      {
        code: 'P-04',
        name: '企业架构与技术标准审查',
        method: '检查业务/数据/应用/技术架构资产、架构评审与技术标准执行，评估技术债',
        dataSource: '架构管理平台、CMDB、代码仓库、接口台账',
        sample: '核心应用 20 套',
        risk: '架构失控、集成困难'
      },
      {
        code: 'P-05',
        name: '外包与供应商治理审计',
        method: '分析供应商集中度、合同 SLA、源代码托管、知识转移与退出预案，评价采购与绩效',
        dataSource: 'SRM、合同系统、供应商绩效台账、验收报告',
        sample: '前 15 大 IT 供应商',
        risk: '供应商锁定与外包失控'
      },
      {
        code: 'P-06',
        name: 'IT 风险与合规管理评价',
        method: '检查 IT 风险识别评估、风险库、内控矩阵、合规义务清单与业务连续性管理',
        dataSource: '全面风险管理系统、合规台账、BCP 计划、演练记录',
        sample: 'IT 风险清单与 5 套 BCP',
        risk: '风险治理缺失'
      },
      {
        code: 'P-07',
        name: 'IT 绩效与价值交付评价',
        method: '构建 IT 平衡计分卡，分析系统可用性、活跃度、业务效率与成本效益指标',
        dataSource: 'ITSM、监控平台、BI、财务与业务系统日志',
        sample: '核心系统 12 套',
        risk: '价值无法量化'
      },
      {
        code: 'P-08',
        name: 'IT 组织与人才管理审查',
        method: '核查 IT 组织编制、岗位能力、关键岗位备份、培训与考核激励',
        dataSource: 'HR 系统、岗位说明书、培训档案',
        sample: '总部 IT 部门及 2 家单位',
        risk: '关键人依赖'
      },
      {
        code: 'P-09',
        name: 'IT 采购与合同管理审计',
        method: '抽查软硬件与服务采购方式、评标、合同条款、验收付款与知识产权约定',
        dataSource: 'SRM、招投标平台、合同系统、财务付款',
        sample: '近 2 年 30 份 IT 合同',
        risk: '采购违规与知识产权风险'
      },
      {
        code: 'P-10',
        name: 'IT 审计与监督整改评价',
        method: '梳理内外部 IT 审计、监管检查发现问题及整改闭环，评价审计结果运用',
        dataSource: '审计台账、监管检查报告、整改系统',
        sample: '近 3 年 IT 类问题',
        risk: '同类问题反复'
      },
      {
        code: 'P-11',
        name: '云与数字化基础设施治理评价',
        method: '评价云战略、多云管理、成本治理、容量规划与绿色低碳指标',
        dataSource: '云管理平台、成本平台、CMDB、监控系统',
        sample: '全部核心云资源',
        risk: '云成本失控与锁定'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: 'IT 治理委员会决议闭环率',
        formula: '按期闭环决议数 / 委员会决议总数 ×100%',
        target: '≥90%',
        actual: '82.0%',
        unit: '%',
        weight: 12,
        score: 83.5,
        level: specialScoreGrade(83.5),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: 'IT 战略目标对齐率',
        formula: '映射业务战略的 IT 项目数 / IT 项目总数 ×100%',
        target: '≥90%',
        actual: '76.5%',
        unit: '%',
        weight: 12,
        score: 77.0,
        level: specialScoreGrade(77.0),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: 'IT 预算执行偏差率',
        formula: '|实际支出-预算| / 预算 ×100%',
        target: '≤5%',
        actual: '9.8%',
        unit: '%',
        weight: 11,
        score: 74.5,
        level: specialScoreGrade(74.5),
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: 'IT 项目后评价覆盖率',
        formula: '完成后评价项目数 / 完工应评价项目数 ×100%',
        target: '100%',
        actual: '58.0%',
        unit: '%',
        weight: 11,
        score: 64.0,
        level: specialScoreGrade(64.0),
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '架构评审执行率',
        formula: '通过架构评审的新建系统数 / 新建系统总数 ×100%',
        target: '100%',
        actual: '73.0%',
        unit: '%',
        weight: 11,
        score: 75.5,
        level: specialScoreGrade(75.5),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '核心供应商集中度',
        formula: '第一大 IT 供应商采购额 / IT 采购总额 ×100%（逆向）',
        target: '≤25%',
        actual: '41.0%',
        unit: '%',
        weight: 11,
        score: 68.5,
        level: specialScoreGrade(68.5),
        trend: 'DOWN'
      },
      {
        code: 'I-07',
        name: 'IT 风险入库率',
        formula: '纳入集团风险库的 IT 风险数 / 识别 IT 风险总数 ×100%',
        target: '100%',
        actual: '84.0%',
        unit: '%',
        weight: 11,
        score: 82.5,
        level: specialScoreGrade(82.5),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '核心系统业务连续性演练率',
        formula: '年度完成 BCP 演练系统数 / 应演练系统数 ×100%',
        target: '100%',
        actual: '70.0%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: specialScoreGrade(72.0),
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '业务部门 IT 满意度',
        formula: '年度 IT 服务满意度调查加权得分',
        target: '≥85 分',
        actual: '79.4',
        unit: '分',
        weight: 10,
        score: 79.4,
        level: specialScoreGrade(79.4),
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '治理机制',
        symptom: 'IT 治理委员会长期未召开，重大 IT 投资与安全事项无集体决策记录',
        basis: 'GB/T 34960.1-2017 IT 治理框架；COBIT 2019 EDM 域',
        handling: '恢复委员会运作，明确决策事项清单与决议跟踪',
        severity: 'HIGH'
      },
      {
        type: '战略对齐',
        symptom: 'IT 项目按技术部门想法立项，未映射业务目标，上线后业务使用率低',
        basis: 'COBIT 2019 APO03 战略管理；集团信息化管理办法',
        handling: '建立业务需求组合管理与立项业务价值评审',
        severity: 'HIGH'
      },
      {
        type: '投资管理',
        symptom: 'IT 预算调剂随意，同类系统重复建设，项目完工无后评价',
        basis: '国资委令第37号投资管理相关责任情形；集团 IT 投资办法',
        handling: '强化投资组合与概算控制，落实后评价与责任追究',
        severity: 'HIGH'
      },
      {
        type: '架构治理',
        symptom: '新建系统未做架构评审，接口点对点对接，技术栈老旧且无标准',
        basis: 'GB/T 36074 企业架构系列标准',
        handling: '建立架构评审与技术标准清单，制定技术债治理计划',
        severity: 'MID'
      },
      {
        type: '外包依赖',
        symptom: '核心系统由单一外包商运维，无源代码托管与知识转移，SLA 未考核扣款',
        basis: '集团外包服务管理办法；合同约定',
        handling: '推进多供应商与源码托管，完善 SLA 考核与退出预案',
        severity: 'HIGH'
      },
      {
        type: '风险合规',
        symptom: 'IT 风险未纳入集团全面风险库，业务连续性计划多年未演练',
        basis: '《企业内部控制基本规范》风险评估要求；COBIT DSS04',
        handling: 'IT 风险入库并定期评估，落实 BCP 年度演练',
        severity: 'MID'
      },
      {
        type: '采购合同',
        symptom: 'IT 采购未招标或评标流于形式，合同知识产权与数据归属约定缺失',
        basis: '《招标投标法》《民法典》合同编及企业采购制度',
        handling: '规范采购方式与合同模板，补签知识产权与数据条款',
        severity: 'MID'
      },
      {
        type: '绩效评价',
        symptom: 'IT 考核只看项目数量与预算执行，缺少系统活跃度与业务价值指标',
        basis: '中央企业信息化水平评价相关要求',
        handling: '建立 IT 平衡计分卡与价值交付看板',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: 'IT 投资重复建设识别模型',
        logic: '对系统名称、功能模块、供应商与技术栈聚类，识别功能重叠且投资并存的系统',
        source: 'CMDB、项目台账、采购合同、应用架构库',
        hits: 12,
        amountWan: 5600
      },
      {
        name: '供应商集中度与锁定模型',
        logic: '按供应商汇总采购额、合同期限、源代码与运维依赖，识别单一供应商集中度超阈值及退出风险',
        source: 'SRM、合同系统、CMDB、供应商绩效库',
        hits: 9,
        amountWan: 2100
      },
      {
        name: 'IT 预算执行异常模型',
        logic: '比对预算、合同、付款与项目进度，识别年末突击支出、预算调剂频繁与超概算付款',
        source: '预算系统、财务总账、合同与项目系统',
        hits: 14,
        amountWan: 3300
      },
      {
        name: '架构合规缺口模型',
        logic: '比对新建系统清单与架构评审记录、技术标准库，识别未评审上线与违规技术栈',
        source: '架构管理平台、CMDB、代码仓库、OA 审批流',
        hits: 15,
        amountWan: 0
      }
    ],
    templates: [
      { name: 'IT 治理审计方案与成熟度模型', phase: '计划', required: true },
      { name: '治理架构与战略对齐审阅底稿', phase: '现场', required: true },
      { name: 'IT 投资组合与外包审计底稿', phase: '现场', required: true },
      { name: '架构、风险与绩效评价底稿', phase: '现场', required: true },
      { name: 'IT 治理审计报告与定性表', phase: '报告', required: true },
      { name: '治理整改与成熟度复评表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 13, amountWan: 1800 },
      { year: '2023', projects: 4, findings: 19, amountWan: 2600 },
      { year: '2024', projects: 5, findings: 24, amountWan: 3400 },
      { year: '2025', projects: 6, findings: 28, amountWan: 4200 },
      { year: '2026', projects: 5, findings: 21, amountWan: 3100 }
    ],
    projects: [
      {
        id: 'sp-govit-01',
        code: 'ZX-2026-601',
        name: '集团 IT 治理体系与战略对齐审计',
        org: '集团信息技术中心',
        leader: '陆明远',
        period: '2026-02-09 至 2026-05-15',
        status: 'ONGOING',
        progress: 72,
        riskLevel: 'MID',
        findings: 10,
        amountWan: 5600,
        rectRate: 18,
        planEnd: '2027-03-31',
        teamSize: 6,
        scope: '治理架构、IT 战略、投资组合、架构管理与绩效体系'
      },
      {
        id: 'sp-govit-02',
        code: 'ZX-2026-602',
        name: 'IT 外包供应商集中度与合同治理审计',
        org: '采购管理部、信息技术中心',
        leader: '苏婉清',
        period: '2026-05-18 至 2026-08-31',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 2100,
        rectRate: 40,
        planEnd: '2027-01-25',
        teamSize: 5,
        scope: '前 15 大 IT 供应商、SLA、源代码托管与退出机制'
      },
      {
        id: 'sp-govit-03',
        code: 'ZX-2026-603',
        name: 'IT 风险与业务连续性管理审计',
        org: '风控合规部、信息技术中心',
        leader: '钟立',
        period: '2026-04-13 至 2026-07-24',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 0,
        rectRate: 63,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: 'IT 风险入库、BCP 演练、云与供应链连续性'
      },
      {
        id: 'sp-govit-04',
        code: 'ZX-2026-604',
        name: '2025 年度 IT 投资后评价专项审计',
        org: '审计部、计划财务部',
        leader: '潘悦',
        period: '2026-01-05 至 2026-03-20',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 3300,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 4,
        scope: '近 2 年完工 IT 项目绩效、概算与价值实现'
      },
      {
        id: 'sp-govit-05',
        code: 'ZX-2026-605',
        name: '二级单位 IT 治理成熟度评估',
        org: '审计部、信息技术中心',
        leader: '何静',
        period: '2027-03-15 至 2027-05-31',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-07-15',
        teamSize: 5,
        scope: '6 家二级单位 COBIT 成熟度对标与整改建议'
      }
    ],
    findings: [
      {
        id: 'sf-govit-01',
        code: 'WT-2026-601',
        projectId: 'sp-govit-01',
        projectName: '集团 IT 治理体系与战略对齐审计',
        title: 'IT 治理委员会近 2 年仅召开 3 次，12 项重大 IT 投资无集体决策记录',
        basis: 'GB/T 34960.1-2017；COBIT 2019 EDM 域',
        amountWan: 0,
        severity: 'HIGH',
        owner: '信息技术中心综合管理部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-govit-02',
        code: 'WT-2026-602',
        projectId: 'sp-govit-02',
        projectName: 'IT 外包供应商集中度与合同治理审计',
        title: '核心 ERP 与运维服务由单一供应商承担，采购占比 41%，无源代码托管与退出预案',
        basis: '集团外包服务管理办法；合同约定',
        amountWan: 2100,
        severity: 'HIGH',
        owner: '采购管理部、信息技术中心',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govit-03',
        code: 'WT-2026-603',
        projectId: 'sp-govit-03',
        projectName: 'IT 风险与业务连续性管理审计',
        title: '11 项 IT 风险未纳入集团风险库，5 套核心系统 BCP 超过 2 年未演练',
        basis: '《企业内部控制基本规范》风险评估要求；COBIT DSS04',
        amountWan: 0,
        severity: 'MID',
        owner: '风控合规部、信息技术中心',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govit-04',
        code: 'WT-2026-604',
        projectId: 'sp-govit-04',
        projectName: '2025 年度 IT 投资后评价专项审计',
        title: '3 个同类 CRM 系统重复建设，合计投资 5600 万元，实际活跃率不足 35%',
        basis: '集团 IT 投资管理办法；国资委令第37号投资责任情形',
        amountWan: 5600,
        severity: 'HIGH',
        owner: '数字化部、市场部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-govit-05',
        code: 'WT-2026-605',
        projectId: 'sp-govit-01',
        projectName: '集团 IT 治理体系与战略对齐审计',
        title: '20 套核心应用中 15 套上线前未通过企业架构评审，接口点对点耦合严重',
        basis: 'GB/T 36074 企业架构系列标准',
        amountWan: 0,
        severity: 'MID',
        owner: '信息技术中心架构组',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-govit-06',
        code: 'WT-2026-606',
        projectId: 'sp-govit-04',
        projectName: '2025 年度 IT 投资后评价专项审计',
        title: 'IT 预算年末突击支出 3300 万元，14 笔合同付款进度超项目里程碑',
        basis: '《企业内部控制基本规范》资金活动控制要求',
        amountWan: 3300,
        severity: 'MID',
        owner: '计划财务部',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-govit-07',
        code: 'WT-2026-607',
        projectId: 'sp-govit-04',
        projectName: '2025 年度 IT 投资后评价专项审计',
        title: 'IT 项目后评价指标口径不统一，部分项目满意度问卷样本量不足',
        basis: '集团 IT 投资管理与后评价办法',
        amountWan: 0,
        severity: 'LOW',
        owner: '计划财务部、信息技术中心',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'governance/ai',
    category: 'digital',
    name: 'AI 治理审计',
    code: 'ZX-DIG-07',
    priority: 'EMERGING',
    tagline: '人工智能合规、伦理与风险治理审计',
    summary:
      '面向生成式人工智能与企业 AI 应用，审计模型登记、训练数据、算法备案、内容标识、伦理审查与人工监督机制。重点揭示未备案上线、训练数据侵权、AI 决策歧视、幻觉误导与供应商锁定等新型风险。',
    objectives: [
      '评价 AI 治理组织、制度、伦理审查与全生命周期管理机制',
      '核查 AI 模型与应用登记、算法备案、安全评估及内容标识合规性',
      '审计训练与微调数据来源合法性、知识产权与个人信息保护',
      '评价 AI 输出质量、可解释性、人工监督与高风险场景控制',
      '评估 AI 供应商管理、模型安全与业务连续性保障'
    ],
    scope:
      '覆盖集团已上线及试点的 12 个 AI 应用（智能客服、合同审查、审计助手、营销生成、招聘筛选、风控模型等）、模型平台与外部大模型服务；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: '《生成式人工智能服务管理暂行办法》（国家网信办等七部门令第15号）',
        clause: '生成式 AI 服务提供者内容安全、训练数据合法、个人信息保护、标识与备案相关条款',
        usage: '用于生成式 AI 应用合规审计'
      },
      {
        name: '《人工智能生成合成内容标识办法》（2025年9月1日施行）',
        clause: '生成合成内容显式标识与隐式标识、传播平台标识义务相关条款',
        usage: '用于 AI 生成内容标识检查'
      },
      {
        name: '《互联网信息服务算法推荐管理规定》',
        clause: '算法备案、算法机制机理审核、用户权益保护与不合理差别待遇相关条款',
        usage: '用于推荐、筛选与决策类算法审计'
      },
      {
        name: '《关于加强科技伦理治理的意见》（中办、国办）',
        clause: '增进人类福祉、尊重生命权利、坚持公平公正、保护隐私、保持透明可控等伦理原则',
        usage: '用于 AI 伦理审查与风险评价'
      },
      {
        name: '《中华人民共和国个人信息保护法》《中华人民共和国数据安全法》',
        clause: '自动化决策、个人信息处理、数据安全与训练数据合规相关条款',
        usage: '用于训练数据与 AI 决策合规检查'
      },
      {
        name: '《生成式人工智能服务安全基本要求》（TC260-003）',
        clause: '训练数据安全、模型安全、安全评估、语料来源与关键词过滤等实践要求',
        usage: '用于 AI 安全控制测评'
      }
    ],
    risks: [
      {
        area: '备案与准入',
        risk: '面向公众的生成式 AI 服务未履行算法备案与安全评估即上线',
        level: 'HIGH',
        signal: 'AI 应用无备案号、无安全评估报告、上线审批缺失',
        programCode: 'P-02',
        alert: true,
        hits: 4,
        amountWan: 0
      },
      {
        area: '训练数据',
        risk: '训练/微调语料来源不清，存在侵权、泄露个人信息与涉密数据风险',
        level: 'HIGH',
        signal: '语料无授权证明、含客户数据、未做脱敏与比例控制',
        programCode: 'P-03',
        alert: true,
        hits: 7,
        amountWan: 1600
      },
      {
        area: '内容安全与标识',
        risk: 'AI 生成内容未按规定添加标识，有害内容与幻觉输出缺少过滤和兜底',
        level: 'HIGH',
        signal: '输出无显式/隐式标识、无关键词与拒答策略、无人工复核',
        programCode: 'P-04',
        alert: true,
        hits: 18,
        amountWan: 0
      },
      {
        area: '自动化决策',
        risk: '招聘、授信、定价等场景 AI 决策存在歧视、不可解释且无人工申诉通道',
        level: 'HIGH',
        signal: '筛选模型无公平性测试、拒绝理由不可解释、无人工复核',
        programCode: 'P-05',
        alert: true,
        hits: 5,
        amountWan: 2400
      },
      {
        area: '模型与供应商',
        risk: '依赖单一外部大模型，API 数据被用于训练，供应商锁定与中断风险',
        level: 'MID',
        signal: '合同无数据不训练条款、无降级方案、无多模型备选',
        programCode: 'P-06',
        alert: false,
        hits: 8,
        amountWan: 900
      },
      {
        area: '伦理与组织',
        risk: 'AI 伦理审查流于形式，缺少 AI 风险清单、责任人与培训',
        level: 'MID',
        signal: '无伦理委员会、高风险应用未评审、员工 AI 使用无规范',
        programCode: 'P-01',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '审计与留痕',
        risk: 'AI 调用日志、提示词与输出不可追溯，审计证据链不完整',
        level: 'MID',
        signal: '日志保留不足、无模型版本与评测记录、无操作留痕',
        programCode: 'P-08',
        alert: false,
        hits: 10,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: 'AI 治理体系与伦理审查评价',
        method: '审阅 AI 治理组织、伦理委员会、制度规范、风险清单与培训记录，访谈 AI 负责人',
        dataSource: 'OA 制度库、伦理审查记录、会议纪要、培训平台',
        sample: '集团及 3 家试点单位',
        risk: '治理与伦理机制缺失'
      },
      {
        code: 'P-02',
        name: 'AI 应用登记、备案与准入审计',
        method: '核对 AI 模型登记台账、算法备案、安全评估、上线审批与变更管理',
        dataSource: 'AI 模型登记台账、网信备案系统、OA 审批流、ML 平台',
        sample: '全部 12 个 AI 应用与 3 个试点',
        risk: '未备案上线、准入失控'
      },
      {
        code: 'P-03',
        name: '训练数据合规审计',
        method: '核查语料来源、授权、脱敏、个人信息与涉密审查，抽查数据处理协议与数据集卡',
        dataSource: '数据资产目录、数据集管理平台、合同台账、DLP',
        sample: '全部训练/微调数据集',
        risk: '数据侵权与泄露'
      },
      {
        code: 'P-04',
        name: '内容安全与标识合规测试',
        method: '用红队提示词测试内容过滤、拒答、标识与日志，核查生成合成内容标识落地',
        dataSource: 'AI 应用、内容安全平台、标识系统、测试报告',
        sample: '8 个面向用户的 AI 应用',
        risk: '违法内容与标识缺失'
      },
      {
        code: 'P-05',
        name: '高风险 AI 决策与人工监督审查',
        method: '审查招聘、风控、定价等场景模型的公平性、可解释性、人工复核与申诉机制',
        dataSource: '模型卡、评测报告、业务系统、申诉工单',
        sample: '4 个高风险决策模型',
        risk: '歧视、错误决策与问责缺失'
      },
      {
        code: 'P-06',
        name: 'AI 供应商与模型安全审查',
        method: '评估外部模型供应商资质、合同数据条款、SLA、安全认证、多模型与降级方案',
        dataSource: 'SRM、合同台账、供应商安全评估、API 网关',
        sample: '前 5 大模型与平台供应商',
        risk: '供应商锁定与数据外泄'
      },
      {
        code: 'P-07',
        name: '模型质量与性能评测',
        method: '复核准确率、幻觉率、召回率、延迟与偏见评测，检查上线后监控与漂移管理',
        dataSource: 'ML 平台、评测集、监控看板、用户反馈',
        sample: '12 个模型版本',
        risk: '模型失效与漂移'
      },
      {
        code: 'P-08',
        name: 'AI 审计留痕与可追溯检查',
        method: '检查提示词、输出、模型版本、调用方与人工干预日志留存及审计工具接入',
        dataSource: 'AI 网关、日志平台、审计平台、模型登记台账',
        sample: '近 6 个月调用日志',
        risk: '无法追溯与取证'
      },
      {
        code: 'P-09',
        name: 'AI 知识产权与商业秘密审查',
        method: '检查模型输出权属、开源协议合规、提示词与知识库知识产权保护',
        dataSource: '合同、知识产权台账、SCA 平台、知识库',
        sample: '6 个生成类应用',
        risk: '侵权与商业秘密泄露'
      },
      {
        code: 'P-10',
        name: 'AI 业务连续性与应急演练',
        method: '评估模型服务中断、数据泄露、有害输出事件的应急预案与演练',
        dataSource: 'BCP 计划、应急演练记录、SOC 事件',
        sample: '核心 AI 应用 4 个',
        risk: 'AI 服务中断与舆情'
      },
      {
        code: 'P-11',
        name: '员工 AI 使用规范与培训评价',
        method: '检查内部 AI 使用政策、敏感数据输入禁令、培训与违规处置记录',
        dataSource: 'OA 制度、学习平台、DLP 告警、工单',
        sample: '总部及 2 家单位',
        risk: '员工违规使用导致泄密'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: 'AI 应用登记覆盖率',
        formula: '已登记 AI 应用数 / 实际在用 AI 应用数 ×100%',
        target: '100%',
        actual: '83.3%',
        unit: '%',
        weight: 12,
        score: 84.0,
        level: specialScoreGrade(84.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '应备案算法备案率',
        formula: '完成备案的面向公众服务数 / 应备案服务数 ×100%',
        target: '100%',
        actual: '75.0%',
        unit: '%',
        weight: 12,
        score: 76.0,
        level: specialScoreGrade(76.0),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '训练数据合规审查率',
        formula: '完成来源与合规审查数据集数 / 训练数据集总数 ×100%',
        target: '100%',
        actual: '71.4%',
        unit: '%',
        weight: 11,
        score: 73.0,
        level: specialScoreGrade(73.0),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: 'AI 内容标识覆盖率',
        formula: '已落实显式/隐式标识的生成内容场景数 / 应标识场景数 ×100%',
        target: '100%',
        actual: '68.0%',
        unit: '%',
        weight: 11,
        score: 70.5,
        level: specialScoreGrade(70.5),
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '高风险模型人工复核率',
        formula: '经人工复核的高风险决策数 / 高风险决策总数 ×100%',
        target: '100%',
        actual: '88.0%',
        unit: '%',
        weight: 11,
        score: 87.5,
        level: specialScoreGrade(87.5),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '模型评测通过率',
        formula: '通过上线评测模型版本数 / 送评版本总数 ×100%',
        target: '≥90%',
        actual: '82.0%',
        unit: '%',
        weight: 11,
        score: 81.5,
        level: specialScoreGrade(81.5),
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: 'AI 供应商合规评估率',
        formula: '完成评估的关键供应商数 / 关键供应商总数 ×100%',
        target: '100%',
        actual: '78.0%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: specialScoreGrade(79.0),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: 'AI 调用日志完整率',
        formula: '可追溯完整调用记录数 / 调用总数 ×100%',
        target: '≥95%',
        actual: '86.5%',
        unit: '%',
        weight: 11,
        score: 85.0,
        level: specialScoreGrade(85.0),
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '员工 AI 规范培训覆盖率',
        formula: '完成培训员工数 / 应培训员工数 ×100%',
        target: '≥95%',
        actual: '90.0%',
        unit: '%',
        weight: 10,
        score: 89.5,
        level: specialScoreGrade(89.5),
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '备案准入',
        symptom: '面向客户的智能客服与营销生成服务未完成算法备案和安全评估即上线',
        basis: '《生成式人工智能服务管理暂行办法》第十七条备案要求；算法推荐管理规定',
        handling: '暂停违规服务或限期补办备案评估，完善 AI 上线审批',
        severity: 'HIGH'
      },
      {
        type: '训练数据',
        symptom: '微调语料来自爬取网页与客户工单，无授权和脱敏，含个人信息',
        basis: '《生成式人工智能服务管理暂行办法》第七条训练数据合法性；《个人信息保护法》',
        handling: '下架不合规数据集，补授权与脱敏，建立数据集卡与审查',
        severity: 'HIGH'
      },
      {
        type: '内容标识',
        symptom: 'AI 生成的营销文案与图片无显式标识，元数据中无隐式标识',
        basis: '《人工智能生成合成内容标识办法》（2025）显式与隐式标识要求',
        handling: '上线标识能力，改造生成与传播链路并开展抽检',
        severity: 'HIGH'
      },
      {
        type: '自动化决策',
        symptom: '招聘筛选模型对特定群体存在明显偏差，决策无解释和申诉渠道',
        basis: '《个人信息保护法》第二十四条自动化决策；科技伦理治理意见',
        handling: '开展公平性评测，增加人工复核与申诉，必要时下架模型',
        severity: 'HIGH'
      },
      {
        type: '供应商风险',
        symptom: '外部大模型合同未约定数据不用于训练，无降级与退出方案',
        basis: '《数据安全法》数据处理安全义务；企业供应商管理办法',
        handling: '补签数据保护条款，建设多模型网关与降级预案',
        severity: 'MID'
      },
      {
        type: '幻觉与质量',
        symptom: '合同审查助手出现错误法律条款引用，上线后无准确率监控与反馈闭环',
        basis: '生成式 AI 服务安全基本要求（TC260-003）',
        handling: '建立评测集、人工抽检与幻觉告警，明确 AI 建议免责边界',
        severity: 'MID'
      },
      {
        type: '伦理审查',
        symptom: 'AI 伦理审查无独立委员会，高风险应用未经伦理评估即试点',
        basis: '《关于加强科技伦理治理的意见》',
        handling: '设立伦理审查机制，对高风险场景开展前置评估',
        severity: 'MID'
      },
      {
        type: '留痕审计',
        symptom: 'AI 调用日志仅保留 30 天，无法还原模型版本、提示词与人工干预',
        basis: '《生成式人工智能服务管理暂行办法》日志与追溯要求',
        handling: '统一 AI 网关日志，按规定期限留存并接入审计平台',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: 'AI 应用未备案上线识别模型',
        logic: '比对 AI 模型登记台账、上线审批、API 网关调用与网信备案清单，识别应备案未备案服务',
        source: 'AI 模型登记台账、API 网关、OA 审批流、备案系统',
        hits: 4,
        amountWan: 0
      },
      {
        name: '训练数据违规风险识别模型',
        logic: '扫描训练数据集来源、授权标识、敏感信息与脱敏记录，识别无授权、含个人信息或涉密数据的语料',
        source: '数据集管理平台、DLP、数据资产目录、合同台账',
        hits: 7,
        amountWan: 1600
      },
      {
        name: 'AI 生成内容标识缺失模型',
        logic: '抽检 AI 生成文本、图片与音视频，检测显式标识与元数据隐式水印，识别未标识内容',
        source: '内容安全平台、AI 应用、标识检测工具',
        hits: 18,
        amountWan: 0
      },
      {
        name: 'AI 决策公平性异常模型',
        logic: '按性别、年龄、地域等维度分组比较招聘、授信模型通过率与人工复核率，识别显著差异',
        source: '招聘系统、风控模型平台、业务决策日志',
        hits: 5,
        amountWan: 2400
      }
    ],
    templates: [
      { name: 'AI 治理审计方案与风险清单', phase: '计划', required: true },
      { name: 'AI 备案准入与模型登记核查底稿', phase: '现场', required: true },
      { name: '训练数据与内容安全测试底稿', phase: '现场', required: true },
      { name: '高风险决策与供应商审查底稿', phase: '现场', required: true },
      { name: 'AI 治理审计报告与定性表', phase: '报告', required: true },
      { name: 'AI 整改与复测验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 1, findings: 4, amountWan: 120 },
      { year: '2023', projects: 2, findings: 9, amountWan: 360 },
      { year: '2024', projects: 4, findings: 17, amountWan: 980 },
      { year: '2025', projects: 6, findings: 26, amountWan: 2100 },
      { year: '2026', projects: 7, findings: 30, amountWan: 2600 }
    ],
    projects: [
      {
        id: 'sp-ai-01',
        code: 'ZX-2026-701',
        name: '生成式 AI 应用合规与内容安全专项审计',
        org: '数字化部、法务合规部',
        leader: '林知远',
        period: '2026-03-16 至 2026-06-30',
        status: 'ONGOING',
        progress: 61,
        riskLevel: 'HIGH',
        findings: 11,
        amountWan: 1600,
        rectRate: 12,
        planEnd: '2027-03-31',
        teamSize: 7,
        scope: '8 个面向用户的生成式 AI 应用、备案、标识与内容安全'
      },
      {
        id: 'sp-ai-02',
        code: 'ZX-2026-702',
        name: 'AI 训练数据与模型供应商审计',
        org: '数据管理部、采购管理部',
        leader: '苏晴',
        period: '2026-05-11 至 2026-08-21',
        status: 'REPORTING',
        progress: 92,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 2500,
        rectRate: 35,
        planEnd: '2027-01-31',
        teamSize: 5,
        scope: '全部训练数据集、5 家外部模型供应商与 API 网关'
      },
      {
        id: 'sp-ai-03',
        code: 'ZX-2026-703',
        name: '高风险 AI 决策与伦理审查专项审计',
        org: '人力资源部、风控部、审计部',
        leader: '高岚',
        period: '2026-04-07 至 2026-07-18',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 2400,
        rectRate: 55,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: '招聘筛选、授信定价、智能风控 4 个决策模型'
      },
      {
        id: 'sp-ai-04',
        code: 'ZX-2026-704',
        name: 'AI 审计留痕与网关治理试点验收',
        org: '信息技术中心、审计部',
        leader: '罗一',
        period: '2026-01-12 至 2026-03-31',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 0,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 3,
        scope: 'AI 统一网关日志、模型版本与审计取证试点'
      },
      {
        id: 'sp-ai-05',
        code: 'ZX-2026-705',
        name: 'AI 治理成熟度评估与伦理体系建设审计',
        org: '法务合规部、数字化部',
        leader: '孟凡',
        period: '2027-03-01 至 2027-05-31',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-07-31',
        teamSize: 5,
        scope: 'AI 治理成熟度、伦理委员会运作与员工规范'
      }
    ],
    findings: [
      {
        id: 'sf-ai-01',
        code: 'WT-2026-701',
        projectId: 'sp-ai-01',
        projectName: '生成式 AI 应用合规与内容安全专项审计',
        title: '智能客服与营销生成 2 个面向公众服务未完成算法备案及安全评估即上线',
        basis: '《生成式人工智能服务管理暂行办法》第十七条',
        amountWan: 0,
        severity: 'HIGH',
        owner: '数字化部 AI 平台组',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-ai-02',
        code: 'WT-2026-702',
        projectId: 'sp-ai-02',
        projectName: 'AI 训练数据与模型供应商审计',
        title: '客服大模型微调语料含 12 万条客户个人信息且无授权与脱敏记录',
        basis: '《生成式人工智能服务管理暂行办法》第七条；《个人信息保护法》',
        amountWan: 1600,
        severity: 'HIGH',
        owner: '数据管理部、客户体验中心',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ai-03',
        code: 'WT-2026-703',
        projectId: 'sp-ai-03',
        projectName: '高风险 AI 决策与伦理审查专项审计',
        title: '招聘筛选模型对 35 岁以上候选人通过率显著偏低，且无人工复核与申诉入口',
        basis: '《个人信息保护法》第二十四条；科技伦理治理意见',
        amountWan: 2400,
        severity: 'HIGH',
        owner: '人力资源部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-ai-04',
        code: 'WT-2026-704',
        projectId: 'sp-ai-01',
        projectName: '生成式 AI 应用合规与内容安全专项审计',
        title: 'AI 生成营销图文 18 类场景未添加显式与隐式标识，存在误导消费者风险',
        basis: '《人工智能生成合成内容标识办法》（2025）',
        amountWan: 0,
        severity: 'HIGH',
        owner: '市场部、数字化部',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ai-05',
        code: 'WT-2026-705',
        projectId: 'sp-ai-02',
        projectName: 'AI 训练数据与模型供应商审计',
        title: '核心大模型供应商合同未约定数据不用于训练，且无替代模型与降级方案',
        basis: '《数据安全法》；供应商安全管理办法',
        amountWan: 900,
        severity: 'MID',
        owner: '采购管理部、数字化部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ai-06',
        code: 'WT-2026-706',
        projectId: 'sp-ai-04',
        projectName: 'AI 审计留痕与网关治理试点验收',
        title: 'AI 调用日志仅保留 30 天，模型版本与人工干预记录不完整',
        basis: '《生成式人工智能服务管理暂行办法》日志留存要求',
        amountWan: 0,
        severity: 'MID',
        owner: '信息技术中心',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-ai-07',
        code: 'WT-2026-707',
        projectId: 'sp-ai-04',
        projectName: 'AI 审计留痕与网关治理试点验收',
        title: 'AI 应用使用手册与提示词模板未统一归档，部分试点缺少模型卡',
        basis: '《生成式人工智能服务安全基本要求》（TC260-003）',
        amountWan: 0,
        severity: 'LOW',
        owner: '数字化部 AI 平台组',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'governance/emerging',
    category: 'digital',
    name: '新兴风险审计',
    code: 'ZX-DIG-08',
    priority: 'EMERGING',
    tagline: '前沿技术与新型经营风险审计',
    summary:
      '围绕人工智能、量子计算、云原生、供应链网络安全、深度伪造、数据跨境与气候变化相关数字化风险开展前瞻性审计，评价新兴风险识别、情景分析、预警与应对机制。重点揭示风险清单滞后、监测预警缺失与应对资源不足等问题。',
    objectives: [
      '评价新兴风险识别、评估、预警与报告机制的前瞻性和完整性',
      '审计前沿技术应用（AI、云原生、区块链、量子安全等）风险管控',
      '评估供应链网络安全、深度伪造与勒索软件等新型威胁应对能力',
      '核查气候变化、地缘合规与数据跨境等跨领域新兴风险传导',
      '推动新兴风险纳入全面风险管理与董事会风险偏好'
    ],
    scope:
      '覆盖集团风险库中 12 项新兴风险、6 个前沿技术试点项目、关键供应链与境外业务，延伸至行业监管动态、威胁情报与外部专家意见；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: '《中央企业全面风险管理指引》（国资发改革〔2006〕108号）',
        clause: '风险识别、风险评估、风险管理策略、解决方案与监督改进相关要求',
        usage: '用于新兴风险纳入全面风险管理体系评价'
      },
      {
        name: '《中央企业合规管理办法》（国资委令第42号）',
        clause: '合规风险识别预警、合规审查、问题整改与合规报告相关条款',
        usage: '用于新兴合规风险审计'
      },
      {
        name: '《中华人民共和国网络安全法》《中华人民共和国数据安全法》',
        clause: '网络安全、数据安全风险监测、应急处置与重要数据保护义务',
        usage: '用于网络与数据类新兴风险检查'
      },
      {
        name: '《生成式人工智能服务管理暂行办法》《人工智能生成合成内容标识办法》',
        clause: 'AI 服务合规、内容标识与安全评估要求',
        usage: '用于 AI 与深度伪造风险审计'
      },
      {
        name: 'COSO《企业风险管理——融入战略与绩效》（2017）',
        clause: '风险治理与文化、战略与目标设定、绩效、审查修订与信息沟通五要素',
        usage: '用于新兴风险治理框架对标'
      },
      {
        name: 'ISO 31000:2018 风险管理指南',
        clause: '风险识别、分析、评价、处理、监测与沟通的原则和流程',
        usage: '用于风险评估方法与情景分析评价'
      }
    ],
    risks: [
      {
        area: 'AI 与深度伪造',
        risk: '深度伪造诈骗、AI 生成虚假内容与算法误用导致资金损失和声誉事件',
        level: 'HIGH',
        signal: '出现仿冒领导音视频诈骗、AI 内容未标识、员工缺乏识别培训',
        programCode: 'P-03',
        alert: true,
        hits: 7,
        amountWan: 1350
      },
      {
        area: '供应链网络安全',
        risk: '第三方软件与硬件供应链投毒、开源组件漏洞沿供应链传导至核心系统',
        level: 'HIGH',
        signal: '关键供应商无安全评估、SBOM 缺失、高危组件暴露',
        programCode: 'P-04',
        alert: true,
        hits: 16,
        amountWan: 800
      },
      {
        area: '勒索软件与云风险',
        risk: '勒索软件攻击导致生产中断与数据加密，云配置错误引发大规模泄露',
        level: 'HIGH',
        signal: '终端 EDR 覆盖不足、备份不可恢复、云存储公开',
        programCode: 'P-05',
        alert: true,
        hits: 11,
        amountWan: 2600
      },
      {
        area: '数据跨境与地缘合规',
        risk: '数据跨境、出口管制与制裁合规变化影响境外业务和系统选型',
        level: 'MID',
        signal: '境外数据链路未评估、供应商受制裁名单未筛查',
        programCode: 'P-06',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '量子计算安全',
        risk: '量子计算威胁现有非对称加密，长期敏感数据面临“先窃取后解密”风险',
        level: 'MID',
        signal: '核心系统未开展密码敏捷性评估、无后量子迁移计划',
        programCode: 'P-07',
        alert: false,
        hits: 3,
        amountWan: 0
      },
      {
        area: '气候变化与数字化',
        risk: '极端天气导致数据中心与供应链中断，碳合规要求增加数字化投入',
        level: 'MID',
        signal: '数据中心未做气候情景分析、无双碳数据采集能力',
        programCode: 'P-08',
        alert: false,
        hits: 5,
        amountWan: 420
      },
      {
        area: '新兴风险治理',
        risk: '新兴风险未纳入风险偏好与压力测试，预警指标与责任部门缺失',
        level: 'HIGH',
        signal: '风险库无新兴风险条目、无情景演练、预警无阈值',
        programCode: 'P-01',
        alert: true,
        hits: 9,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '新兴风险治理体系评价',
        method: '审阅新兴风险清单、治理职责、风险偏好、董事会报告与跨部门联动机制',
        dataSource: '全面风险管理系统、董事会材料、OA 会议纪要',
        sample: '近 2 年风险评估报告',
        risk: '治理与责任缺位'
      },
      {
        code: 'P-02',
        name: '风险识别与情景分析复核',
        method: '复核外部监管、威胁情报、行业案例与专家研判，测试情景分析和压力测试合理性',
        dataSource: '风险库、威胁情报平台、监管文件、咨询报告',
        sample: '12 项新兴风险评估底稿',
        risk: '识别滞后、评估失真'
      },
      {
        code: 'P-03',
        name: 'AI 与深度伪造风险审计',
        method: '检查 AI 应用风险控制、内容标识、仿冒诈骗防范、员工培训与应急处置',
        dataSource: 'AI 模型登记台账、SOC、客服与反诈台账、培训平台',
        sample: '6 个 AI 试点与近 12 个月诈骗事件',
        risk: 'AI 滥用与诈骗损失'
      },
      {
        code: 'P-04',
        name: '供应链网络安全审计',
        method: '审查关键供应商安全评估、SBOM、开源治理、合同安全条款与退出机制',
        dataSource: 'SRM、SCA 平台、SBOM 库、供应商评估报告',
        sample: '前 20 大 IT 与软硬件供应商',
        risk: '供应链攻击'
      },
      {
        code: 'P-05',
        name: '勒索软件与云原生风险检查',
        method: '测试终端防护、备份恢复、云配置基线、容器与镜像安全及应急演练',
        dataSource: 'EDR、备份系统、CSPM、容器平台、SOC',
        sample: '核心系统与全部云账号',
        risk: '勒索与云泄露'
      },
      {
        code: 'P-06',
        name: '数据跨境与地缘合规审查',
        method: '梳理境外业务数据链路、出口管制与制裁筛查，核查合规评估与合同条款',
        dataSource: '数据出境台账、法务合同、制裁筛查系统、境外机构清单',
        sample: '全部境外机构与跨境系统',
        risk: '地缘合规处罚'
      },
      {
        code: 'P-07',
        name: '量子安全与密码敏捷性评估',
        method: '盘点非对称加密应用、密钥生命周期与后量子密码迁移准备度',
        dataSource: 'KMS、证书管理系统、架构资产、密评报告',
        sample: '核心系统 15 套',
        risk: '加密体系失效'
      },
      {
        code: 'P-08',
        name: '气候与双碳数字化风险评价',
        method: '检查数据中心能耗、气候物理风险、碳数据采集与供应链碳管理能力',
        dataSource: 'DCIM、能耗平台、ESG 报告、供应商台账',
        sample: '4 个数据中心与重点供应商',
        risk: '气候中断与碳合规'
      },
      {
        code: 'P-09',
        name: '新兴风险预警指标测试',
        method: '核查预警 KRI 阈值、数据来源、告警闭环与报告路径，验证预警有效性',
        dataSource: '风险预警平台、BI、SOC、业务指标系统',
        sample: '12 项风险对应 30 个 KRI',
        risk: '预警失灵'
      },
      {
        code: 'P-10',
        name: '应急预案与演练评估',
        method: '评估新兴风险应急预案、桌面推演、实战演练与外部协同机制',
        dataSource: 'BCP/应急预案库、演练记录、SOC 事件复盘',
        sample: '近 2 年 8 次演练',
        risk: '响应能力不足'
      },
      {
        code: 'P-11',
        name: '新兴风险培训与文化评价',
        method: '抽查员工对深度伪造、钓鱼、数据合规等新型风险的认知与培训覆盖',
        dataSource: '学习平台、钓鱼演练、调查问卷',
        sample: '总部及 3 家单位',
        risk: '意识薄弱'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '新兴风险入库率',
        formula: '已纳入风险库的新兴风险数 / 识别新兴风险总数 ×100%',
        target: '100%',
        actual: '75.0%',
        unit: '%',
        weight: 12,
        score: 77.0,
        level: specialScoreGrade(77.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '新兴风险 KRI 覆盖率',
        formula: '已配置预警指标的风险数 / 新兴风险总数 ×100%',
        target: '≥90%',
        actual: '66.7%',
        unit: '%',
        weight: 12,
        score: 70.5,
        level: specialScoreGrade(70.5),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '关键供应商安全评估率',
        formula: '完成安全评估关键供应商数 / 关键供应商总数 ×100%',
        target: '100%',
        actual: '70.0%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: specialScoreGrade(72.0),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '勒索软件恢复演练完成率',
        formula: '完成恢复演练核心系统数 / 应演练系统数 ×100%',
        target: '100%',
        actual: '60.0%',
        unit: '%',
        weight: 11,
        score: 66.5,
        level: specialScoreGrade(66.5),
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '深度伪造反诈培训覆盖率',
        formula: '完成培训员工数 / 应培训员工数 ×100%',
        target: '≥95%',
        actual: '88.0%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: specialScoreGrade(86.0),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '数据跨境合规评估率',
        formula: '完成评估出境场景数 / 出境场景总数 ×100%',
        target: '100%',
        actual: '75.0%',
        unit: '%',
        weight: 11,
        score: 74.0,
        level: specialScoreGrade(74.0),
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: 'SBOM 覆盖系统率',
        formula: '已建立 SBOM 的核心系统数 / 核心系统总数 ×100%',
        target: '≥80%',
        actual: '45.0%',
        unit: '%',
        weight: 11,
        score: 62.0,
        level: specialScoreGrade(62.0),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '新兴风险演练完成率',
        formula: '实际完成演练次数 / 计划次数 ×100%',
        target: '100%',
        actual: '83.3%',
        unit: '%',
        weight: 11,
        score: 81.0,
        level: specialScoreGrade(81.0),
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '新兴风险报告及时率',
        formula: '按季及时报告次数 / 应报告次数 ×100%',
        target: '100%',
        actual: '91.7%',
        unit: '%',
        weight: 10,
        score: 90.0,
        level: specialScoreGrade(90.0),
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '风险治理',
        symptom: '新兴风险未纳入全面风险库与董事会风险偏好，无责任部门和预警阈值',
        basis: '《中央企业全面风险管理指引》；COSO ERM 2017',
        handling: '建立新兴风险清单、KRI 与季度报告，明确责任与应对预案',
        severity: 'HIGH'
      },
      {
        type: '深度伪造诈骗',
        symptom: '发生仿冒高管音视频诈骗未遂事件，财务付款无双人复核与视频核验',
        basis: '《网络安全法》安全保护义务；企业资金内控要求',
        handling: '建立反诈核验流程、AI 内容标识与全员培训',
        severity: 'HIGH'
      },
      {
        type: '供应链安全',
        symptom: '关键软件供应商无安全评估，核心系统无 SBOM，高危开源组件超期未修',
        basis: '《网络安全法》供应链安全相关要求；GB/T 22239-2019',
        handling: '建立供应商安全准入、SBOM 与组件治理机制',
        severity: 'HIGH'
      },
      {
        type: '勒索软件',
        symptom: '终端 EDR 覆盖不全，备份未隔离且未做恢复演练，存在被加密风险',
        basis: '《网络安全法》第二十一条；数据备份与灾难恢复要求',
        handling: '补齐 EDR 与不可变备份，开展勒索恢复演练',
        severity: 'HIGH'
      },
      {
        type: '数据跨境',
        symptom: '境外分支机构数据回传未做合规评估，供应商未做制裁名单筛查',
        basis: '《数据出境安全评估办法》；出口管制与制裁合规要求',
        handling: '完成出境评估与供应商筛查，完善跨境数据合同',
        severity: 'MID'
      },
      {
        type: '量子安全',
        symptom: '核心系统仍大量使用 RSA-2048 等传统算法，无密码敏捷性评估',
        basis: '《密码法》及商用密码应用安全性评估要求',
        handling: '开展密码盘点与后量子迁移规划，推进国密改造',
        severity: 'MID'
      },
      {
        type: '气候韧性',
        symptom: '数据中心未开展极端天气情景分析，碳数据依赖手工填报',
        basis: 'ESG 与气候相关财务信息披露要求；集团双碳方案',
        handling: '开展物理风险评估，建设 DCIM 与碳数据采集能力',
        severity: 'LOW'
      },
      {
        type: '预警失效',
        symptom: '风险预警指标无数据来源与阈值，告警无人处置，报告滞后',
        basis: '《中央企业全面风险管理指引》风险预警要求',
        handling: '重建 KRI 看板与闭环机制，纳入风控考核',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '深度伪造诈骗交易识别模型',
        logic: '对大额付款申请比对付款人身份核验方式、通话/视频记录、收款账户变更与历史行为，识别仿冒诈骗特征',
        source: '资金系统、OA 审批流、客服工单、反欺诈平台',
        hits: 7,
        amountWan: 1350
      },
      {
        name: '供应链高危组件传导模型',
        logic: '基于 SBOM 与漏洞库，分析核心系统依赖树中高危开源组件及可利用路径，评估传导影响',
        source: 'SCA 平台、SBOM 库、CMDB、漏洞平台',
        hits: 16,
        amountWan: 800
      },
      {
        name: '勒索软件暴露面模型',
        logic: '关联 EDR 覆盖、RDP/ SMB 暴露、备份不可变与补丁状态，识别高风险失陷路径',
        source: 'EDR、SOC、漏洞平台、备份系统、资产测绘',
        hits: 11,
        amountWan: 2600
      },
      {
        name: '新兴风险 KRI 阈值偏离模型',
        logic: '持续监测供应商集中度、出境链路、安全告警、云配置与训练数据等 KRI，超阈值自动预警',
        source: '风险预警平台、各业务系统、SOC、SRM',
        hits: 9,
        amountWan: 0
      }
    ],
    templates: [
      { name: '新兴风险审计方案与风险清单', phase: '计划', required: true },
      { name: '新兴风险识别与情景分析底稿', phase: '现场', required: true },
      { name: '前沿技术与供应链风险核查表', phase: '现场', required: true },
      { name: '预警指标与应急演练评估底稿', phase: '现场', required: true },
      { name: '新兴风险审计报告与定性表', phase: '报告', required: true },
      { name: '风险整改与预警验收表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 1, findings: 5, amountWan: 300 },
      { year: '2023', projects: 2, findings: 10, amountWan: 680 },
      { year: '2024', projects: 4, findings: 18, amountWan: 1200 },
      { year: '2025', projects: 6, findings: 25, amountWan: 2100 },
      { year: '2026', projects: 7, findings: 28, amountWan: 2800 }
    ],
    projects: [
      {
        id: 'sp-emerg-01',
        code: 'ZX-2026-801',
        name: '集团新兴风险治理与预警体系审计',
        org: '风控合规部、审计部',
        leader: '侯明远',
        period: '2026-02-16 至 2026-05-31',
        status: 'ONGOING',
        progress: 69,
        riskLevel: 'HIGH',
        findings: 10,
        amountWan: 0,
        rectRate: 16,
        planEnd: '2027-03-31',
        teamSize: 6,
        scope: '12 项新兴风险、30 个 KRI、情景分析与董事会报告'
      },
      {
        id: 'sp-emerg-02',
        code: 'ZX-2026-802',
        name: '深度伪造与勒索软件新型威胁应对审计',
        org: '安全运营中心、资金结算部',
        leader: '雷峥',
        period: '2026-05-06 至 2026-08-28',
        status: 'REPORTING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 3950,
        rectRate: 33,
        planEnd: '2027-01-25',
        teamSize: 6,
        scope: '反诈核验、EDR/备份恢复、云原生安全与应急演练'
      },
      {
        id: 'sp-emerg-03',
        code: 'ZX-2026-803',
        name: '供应链网络安全与 SBOM 建设审计',
        org: '采购管理部、信息技术中心',
        leader: '白若彤',
        period: '2026-04-13 至 2026-07-24',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 800,
        rectRate: 58,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: '前 20 大供应商、SBOM、开源组件与合同安全条款'
      },
      {
        id: 'sp-emerg-04',
        code: 'ZX-2026-804',
        name: '数据跨境与地缘合规风险专项审计',
        org: '法务合规部、国际业务部',
        leader: '顾承泽',
        period: '2026-01-19 至 2026-04-30',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 0,
        rectRate: 100,
        planEnd: '2026-10-31',
        teamSize: 4,
        scope: '境外机构数据链路、出口管制与制裁筛查'
      },
      {
        id: 'sp-emerg-05',
        code: 'ZX-2026-805',
        name: '量子安全与气候韧性前瞻性评估',
        org: '信息技术中心、行政后勤部',
        leader: '秦朗',
        period: '2027-03-01 至 2027-05-20',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-07-31',
        teamSize: 3,
        scope: '密码敏捷性、数据中心气候风险与碳数据能力'
      }
    ],
    findings: [
      {
        id: 'sf-emerg-01',
        code: 'WT-2026-801',
        projectId: 'sp-emerg-01',
        projectName: '集团新兴风险治理与预警体系审计',
        title: '12 项新兴风险中 3 项未入库，30 个 KRI 中 10 个无数据来源与阈值',
        basis: '《中央企业全面风险管理指引》；COSO ERM 2017',
        amountWan: 0,
        severity: 'HIGH',
        owner: '风控合规部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-emerg-02',
        code: 'WT-2026-802',
        projectId: 'sp-emerg-02',
        projectName: '深度伪造与勒索软件新型威胁应对审计',
        title: '发生仿冒领导视频诈骗未遂 7 起，大额付款未执行双人视频核验，涉及 1350 万元',
        basis: '《网络安全法》；资金活动内部控制要求',
        amountWan: 1350,
        severity: 'HIGH',
        owner: '资金结算部、安全运营中心',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-emerg-03',
        code: 'WT-2026-803',
        projectId: 'sp-emerg-03',
        projectName: '供应链网络安全与 SBOM 建设审计',
        title: '核心系统无 SBOM，16 个高危开源组件存在可利用漏洞，2 家关键供应商无安全评估',
        basis: '《网络安全法》；GB/T 22239-2019',
        amountWan: 800,
        severity: 'HIGH',
        owner: '信息技术中心、采购管理部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-emerg-04',
        code: 'WT-2026-804',
        projectId: 'sp-emerg-02',
        projectName: '深度伪造与勒索软件新型威胁应对审计',
        title: '6 套核心系统备份未隔离且 2 年未做恢复演练，EDR 终端覆盖率 81%',
        basis: '《网络安全法》第二十一条数据备份要求',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '信息技术中心灾备组',
        dueDate: '2027-01-15',
        status: 'OPEN'
      },
      {
        id: 'sf-emerg-05',
        code: 'WT-2026-805',
        projectId: 'sp-emerg-04',
        projectName: '数据跨境与地缘合规风险专项审计',
        title: '3 条境外数据回传链路未完成出境评估，供应商制裁筛查未覆盖新增合作方',
        basis: '《数据出境安全评估办法》；出口管制合规要求',
        amountWan: 0,
        severity: 'MID',
        owner: '法务合规部、国际业务部',
        dueDate: '2026-12-20',
        status: 'CLOSED'
      },
      {
        id: 'sf-emerg-06',
        code: 'WT-2026-806',
        projectId: 'sp-emerg-01',
        projectName: '集团新兴风险治理与预警体系审计',
        title: '新兴风险应急预案未覆盖深度伪造与勒索软件，年度桌面演练仅 1 次',
        basis: '《中央企业全面风险管理指引》应急管理要求',
        amountWan: 0,
        severity: 'MID',
        owner: '风控合规部、安全运营中心',
        dueDate: '2027-04-30',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-emerg-07',
        code: 'WT-2026-807',
        projectId: 'sp-emerg-04',
        projectName: '数据跨境与地缘合规风险专项审计',
        title: '新兴风险培训材料更新不及时，3 家单位未完成深度伪造专题培训',
        basis: '《中央企业全面风险管理指引》风险文化建设要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '风控合规部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/fraud',
    category: 'integrity',
    name: '反舞弊专项审计',
    code: 'ZX-INT-01',
    priority: 'CORE',
    tagline: '舞弊风险识别、调查与移送审计',
    summary:
      '围绕舞弊三角与重点领域，对举报线索、采购招投标、费用报销、资金支付、供应商与员工关联关系开展数据分析和专项核查，评价反舞弊控制与调查处置机制。重点揭示职务侵占、挪用资金、商业贿赂、围标串标与利益输送等问题。',
    objectives: [
      '评价反舞弊治理、举报保护、调查程序与问责机制有效性',
      '识别采购、销售、资金、费用、工程等领域舞弊风险点与控制缺陷',
      '运用数据模型发现异常交易、关联关系与围标串标线索',
      '核查举报线索受理、初核、调查、移送与整改闭环',
      '推动舞弊案件警示教育、制度修补与责任追究'
    ],
    scope:
      '覆盖集团总部及二级单位采购招标、销售回款、资金支付、费用报销、工程建设、人事任用等领域，审计期间为 2024 年度至现场审计日，重大线索可延伸至以前年度及外部关联方。',
    basis: [
      {
        name: '《中华人民共和国刑法》相关条款',
        clause:
          '第二百七十一条职务侵占罪、第二百七十二条挪用资金罪、第一百六十三条非国家工作人员受贿罪、第三百八十五条至第三百八十八条受贿罪、第二百二十三条串通投标罪、第二百六十六条诈骗罪相关规定',
        usage: '用于舞弊行为定性与移送司法参考'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '购销管理、工程承包、资金管理、转让产权、风险管理等领域违规经营投资责任追究情形',
        usage: '用于违规经营投资责任认定'
      },
      {
        name: '《国有企业管理人员处分条例》（2024年9月1日施行）',
        clause: '违反廉洁要求、利用职权谋取私利、违规经商办企业、串通投标、收受礼品礼金等处分情形',
        usage: '用于内部问责与处分建议'
      },
      {
        name: '《中华人民共和国招标投标法》及其实施条例',
        clause: '串通投标、弄虚作假骗取中标、行贿谋取中标等禁止性规定与法律责任',
        usage: '用于招投标舞弊定性'
      },
      {
        name: '《中华人民共和国反不正当竞争法》',
        clause: '商业贿赂、虚假宣传、侵犯商业秘密等不正当竞争行为相关条款',
        usage: '用于商业贿赂与利益输送检查'
      },
      {
        name: '集团《反舞弊管理办法》《举报投诉管理办法》《员工利益冲突申报制度》',
        clause: '舞弊调查权限、回避、保密、举报保护、利益冲突申报与问责条款',
        usage: '用于内部程序合规与整改'
      }
    ],
    risks: [
      {
        area: '采购招投标',
        risk: '围标串标、泄露标底、定向招标，供应商与员工存在关联关系，收受回扣',
        level: 'HIGH',
        signal: '报价呈规律性差异、中标率异常、供应商地址/电话/IP 雷同、员工亲属持股',
        programCode: 'P-03',
        alert: true,
        hits: 18,
        amountWan: 3600
      },
      {
        area: '资金支付',
        risk: '虚构交易、违规借款、挪用资金、公款私存与大额现金支付',
        level: 'HIGH',
        signal: '收款账户与供应商不一致、整数大额付款、月末突击付款、对私支付异常',
        programCode: 'P-04',
        alert: true,
        hits: 12,
        amountWan: 5200
      },
      {
        area: '费用报销',
        risk: '虚假发票、虚列费用、重复报销、差旅与业务招待费套现',
        level: 'HIGH',
        signal: '连号发票、节假日集中报销、发票抬头与业务不符、同一商户高频报销',
        programCode: 'P-05',
        alert: true,
        hits: 31,
        amountWan: 860
      },
      {
        area: '销售回款',
        risk: '虚报折扣、截留货款、坏账核销舞弊、客户与销售人员关联',
        level: 'MID',
        signal: '折扣审批异常、回款进入个人账户、坏账核销后仍有回款',
        programCode: 'P-06',
        alert: false,
        hits: 9,
        amountWan: 1450
      },
      {
        area: '工程建设',
        risk: '虚假工程量、变更签证利益输送、转包违法分包',
        level: 'HIGH',
        signal: '签证集中在隐蔽工程、施工单位与监理关联、结算超合同',
        programCode: 'P-07',
        alert: true,
        hits: 8,
        amountWan: 4800
      },
      {
        area: '举报与调查',
        risk: '举报渠道不畅通、线索处置不及时、调查程序不规范、举报人保护不足',
        level: 'MID',
        signal: '举报超期未结、调查无笔录与证据清单、打击报复投诉',
        programCode: 'P-01',
        alert: false,
        hits: 7,
        amountWan: 0
      },
      {
        area: '利益冲突',
        risk: '员工违规经商办企业、兼职取酬、亲属承揽业务未申报',
        level: 'MID',
        signal: '利益冲突申报率低、工商穿透发现关联企业、离职员工入职供应商',
        programCode: 'P-02',
        alert: false,
        hits: 14,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '反舞弊治理与举报机制评价',
        method: '审阅反舞弊制度、举报渠道、线索台账、调查程序、举报人保护与问责记录，访谈纪检审计',
        dataSource: 'OA 举报台账、纪检案卷、制度库、热线记录',
        sample: '近 3 年举报线索与办结案卷',
        risk: '机制失灵、线索流失'
      },
      {
        code: 'P-02',
        name: '利益冲突与关联关系穿透',
        method: '将员工及近亲属名单与供应商、客户、投标人工商股权、任职、联系方式比对，核查申报',
        dataSource: 'HR 花名册、工商股权穿透、SRM、CRM、利益冲突申报库',
        sample: '采购与销售关键岗位全量',
        risk: '隐蔽关联交易与利益输送'
      },
      {
        code: 'P-03',
        name: '招投标舞弊数据分析',
        method: '分析投标报价规律、文件雷同、MAC/IP/作者信息、保证金账户、中标率与评标异常',
        dataSource: '招投标平台、SRM、评标专家库、工商数据',
        sample: '近 2 年 500 万元以上招标项目',
        risk: '围标串标与定向中标'
      },
      {
        code: 'P-04',
        name: '资金支付与银行流水核查',
        method: '抽查大额、异常、对私与整数付款，核对合同发票验收与收款账户，必要时按程序延伸银行流水',
        dataSource: '资金系统、ERP、银企直连、OA 审批流',
        sample: '100 万元以上付款全量 + 异常抽样',
        risk: '挪用、侵占与虚假交易'
      },
      {
        code: 'P-05',
        name: '费用报销与发票审计',
        method: '运用发票查重验真、连号与商户分析、报销时序与标准核查，抽查业务真实性证据',
        dataSource: '费控系统、发票池、OA、差旅平台',
        sample: '近 2 年招待差旅与办公费抽样',
        risk: '虚假报销与套现'
      },
      {
        code: 'P-06',
        name: '销售与回款舞弊检查',
        method: '分析客户信用、折扣、退货、坏账核销与回款账户，核查销售人员与客户关联',
        dataSource: 'CRM、ERP、资金系统、坏账台账',
        sample: '前 50 大客户与异常折扣单',
        risk: '截留货款与利益输送'
      },
      {
        code: 'P-07',
        name: '工程建设舞弊专项核查',
        method: '比对招投标、合同、工程量、变更签证、结算与付款，现场踏勘隐蔽工程',
        dataSource: '工程管理系统、造价软件、合同、监理资料',
        sample: '10 个重大工程项目',
        risk: '虚增工程量与转包'
      },
      {
        code: 'P-08',
        name: '舞弊调查程序与证据合规检查',
        method: '复核调查立案、回避、谈话笔录、电子取证、证据链、移送与处理决定合规性',
        dataSource: '调查案卷、法务意见、移送函、处分决定',
        sample: '近 2 年已结案件',
        risk: '证据瑕疵与程序违法'
      },
      {
        code: 'P-09',
        name: '舞弊风险评估与控制测试',
        method: '按舞弊三角评估重点流程风险，测试授权审批、职责分离、轮岗与强制休假',
        dataSource: '内控矩阵、OA 权限、HR 轮岗记录',
        sample: '资金、采购、工程关键岗位',
        risk: '控制缺陷被利用'
      },
      {
        code: 'P-10',
        name: '供应商与客户背景核查',
        method: '对新增大额供应商客户开展工商、涉诉、失信、关联与经营异常核查',
        dataSource: '工商数据、裁判文书、失信被执行人、SRM/CRM',
        sample: '前 100 大供应商与客户',
        risk: '空壳公司与围标团伙'
      },
      {
        code: 'P-11',
        name: '警示教育与整改回头看',
        method: '检查案件通报、警示教育、制度修订、追赃挽损与整改验收',
        dataSource: '纪检通报、培训记录、整改台账、财务追回凭证',
        sample: '近 3 年案件整改项',
        risk: '同类问题反复'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '举报渠道知晓率',
        formula: '员工问卷知晓举报渠道人数 / 调查人数 ×100%',
        target: '≥90%',
        actual: '84.0%',
        unit: '%',
        weight: 12,
        score: 85.0,
        level: specialScoreGrade(85.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '举报线索按期办结率',
        formula: '按期办结线索数 / 受理线索总数 ×100%',
        target: '≥90%',
        actual: '76.5%',
        unit: '%',
        weight: 12,
        score: 78.0,
        level: specialScoreGrade(78.0),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '关键岗位利益冲突申报率',
        formula: '已申报关键岗位人数 / 应申报人数 ×100%',
        target: '100%',
        actual: '88.0%',
        unit: '%',
        weight: 11,
        score: 87.0,
        level: specialScoreGrade(87.0),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '招标项目围标模型命中率',
        formula: '模型命中后查实问题项目数 / 模型预警项目数 ×100%',
        target: '≥60%',
        actual: '64.0%',
        unit: '%',
        weight: 11,
        score: 88.5,
        level: specialScoreGrade(88.5),
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '异常付款核查覆盖率',
        formula: '已核查异常付款笔数 / 模型预警笔数 ×100%',
        target: '100%',
        actual: '82.0%',
        unit: '%',
        weight: 11,
        score: 83.0,
        level: specialScoreGrade(83.0),
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '发票验真查重覆盖率',
        formula: '已验真发票数 / 报销发票总数 ×100%',
        target: '100%',
        actual: '96.8%',
        unit: '%',
        weight: 11,
        score: 93.0,
        level: specialScoreGrade(93.0),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '舞弊案件追赃挽损率',
        formula: '已追回金额 / 涉案金额 ×100%',
        target: '≥80%',
        actual: '71.0%',
        unit: '%',
        weight: 11,
        score: 76.0,
        level: specialScoreGrade(76.0),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '关键岗位轮岗休假率',
        formula: '按规定轮岗/强制休假人数 / 应执行人数 ×100%',
        target: '≥95%',
        actual: '68.0%',
        unit: '%',
        weight: 11,
        score: 70.0,
        level: specialScoreGrade(70.0),
        trend: 'DOWN'
      },
      {
        code: 'I-09',
        name: '舞弊整改闭环率',
        formula: '闭环整改问题数 / 应整改问题数 ×100%',
        target: '≥90%',
        actual: '81.5%',
        unit: '%',
        weight: 10,
        score: 82.0,
        level: specialScoreGrade(82.0),
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '围标串标',
        symptom: '多家投标人报价呈固定差值、投标文件机器码与 IP 相同、保证金来自同一账户',
        basis: '《招标投标法》第三十二条、第五十三条；《刑法》第二百二十三条串通投标罪',
        handling: '废标并移送纪检/公安，追查评标与采购人员责任，完善标书雷同检测',
        severity: 'HIGH'
      },
      {
        type: '利益输送',
        symptom: '采购岗位员工近亲属持有中标供应商股权，未申报利益冲突',
        basis: '《国有企业管理人员处分条例》廉洁从业相关条款；集团利益冲突制度',
        handling: '回避、调整岗位、追缴不当利益，按规定追责',
        severity: 'HIGH'
      },
      {
        type: '挪用资金',
        symptom: '通过虚构供应商交易将资金转入关联账户，长期挂账其他应收款',
        basis: '《刑法》第二百七十二条挪用资金罪；国资委令第37号资金管理责任',
        handling: '立即追回资金、固定证据并移送司法，完善付款审核',
        severity: 'HIGH'
      },
      {
        type: '虚假报销',
        symptom: '连号发票、虚开发票与业务招待费套取现金，报销附件不全',
        basis: '《发票管理办法》；《刑法》第二百七十一条职务侵占罪相关规定',
        handling: '追回款项、纪律处分，涉嫌犯罪移送，强化发票与业务真实性审核',
        severity: 'HIGH'
      },
      {
        type: '商业贿赂',
        symptom: '供应商以咨询费、服务费名义向员工或亲属公司支付回扣',
        basis: '《反不正当竞争法》商业贿赂条款；《刑法》第一百六十三条、第三百八十五条',
        handling: '调查资金流向，移送纪检监察或司法，列入供应商黑名单',
        severity: 'HIGH'
      },
      {
        type: '销售舞弊',
        symptom: '销售人员虚构客户折扣、截留回款至个人账户，坏账核销后仍收款',
        basis: '《刑法》第二百七十一条职务侵占罪；企业销售与收款内控',
        handling: '追赃并追责，重建客户对账与回款账户管理',
        severity: 'MID'
      },
      {
        type: '工程舞弊',
        symptom: '隐蔽工程虚假签证、变更率异常，施工单位与监理存在关联',
        basis: '《招标投标法》《建筑法》及国资委令第37号工程承包责任情形',
        handling: '现场核验、造价复核，追究签证与监理责任',
        severity: 'HIGH'
      },
      {
        type: '举报处置',
        symptom: '举报线索无登记、超期未结，调查未执行回避与保密，举报人遭打击报复',
        basis: '集团举报投诉与反舞弊管理办法；纪检监察信访工作规则',
        handling: '重新核查线索，保护举报人，追究违规处置责任',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '围标串标报价规律模型',
        logic: '分析投标报价差值、报价中位数偏离、文件元数据（MAC/IP/作者）、保证金账户与中标率，识别围标团伙',
        source: '招投标平台、SRM、工商数据、电子招投标文件',
        hits: 18,
        amountWan: 3600
      },
      {
        name: '供应商与员工关联关系穿透模型',
        logic: '将员工及近亲属身份信息与供应商、客户、投标人股东、高管、电话、地址、银行账户比对穿透',
        source: 'HR 花名册、工商股权穿透、SRM、CRM、银行账户',
        hits: 14,
        amountWan: 0
      },
      {
        name: '异常资金支付模型',
        logic: '识别收款账户与供应商不一致、整数大额、对私支付、月末突击付款、拆分审批等异常付款',
        source: '资金系统、ERP、银企直连、OA 审批流',
        hits: 12,
        amountWan: 5200
      },
      {
        name: '虚假报销与连号发票模型',
        logic: '按商户、发票代码号码、金额、时间、报销人聚合，识别连号、重复、节假日集中与高频报销',
        source: '费控系统、发票池、OA、差旅平台',
        hits: 31,
        amountWan: 860
      }
    ],
    templates: [
      { name: '反舞弊审计方案与线索清单', phase: '计划', required: true },
      { name: '舞弊风险评估与控制测试底稿', phase: '现场', required: true },
      { name: '招投标与关联关系数据分析底稿', phase: '现场', required: true },
      { name: '资金费用专项核查与证据底稿', phase: '现场', required: true },
      { name: '舞弊问题定性与移送建议报告', phase: '报告', required: true },
      { name: '案件整改追赃与警示验收表', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 16, amountWan: 2200 },
      { year: '2023', projects: 4, findings: 23, amountWan: 3400 },
      { year: '2024', projects: 6, findings: 34, amountWan: 5800 },
      { year: '2025', projects: 7, findings: 41, amountWan: 7600 },
      { year: '2026', projects: 6, findings: 33, amountWan: 6200 }
    ],
    projects: [
      {
        id: 'sp-fraud-01',
        code: 'ZX-2026-901',
        name: '采购招投标领域反舞弊专项审计',
        org: '审计部、纪检监察部、采购管理部',
        leader: '铁振华',
        period: '2026-02-02 至 2026-05-31',
        status: 'ONGOING',
        progress: 73,
        riskLevel: 'HIGH',
        findings: 15,
        amountWan: 3600,
        rectRate: 10,
        planEnd: '2027-03-31',
        teamSize: 9,
        scope: '近 2 年 500 万元以上招标项目、供应商关联与评标异常'
      },
      {
        id: 'sp-fraud-02',
        code: 'ZX-2026-902',
        name: '资金支付与费用报销舞弊专项审计',
        org: '审计部、财务部、纪检监察部',
        leader: '钱守正',
        period: '2026-04-06 至 2026-07-31',
        status: 'REPORTING',
        progress: 93,
        riskLevel: 'HIGH',
        findings: 13,
        amountWan: 6060,
        rectRate: 30,
        planEnd: '2027-01-20',
        teamSize: 7,
        scope: '100 万元以上付款、对私支付、差旅招待费与发票'
      },
      {
        id: 'sp-fraud-03',
        code: 'ZX-2026-903',
        name: '工程建设领域利益输送专项审计',
        org: '审计部、工程管理部',
        leader: '巩立业',
        period: '2026-03-16 至 2026-06-30',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 4800,
        rectRate: 52,
        planEnd: '2027-02-28',
        teamSize: 6,
        scope: '10 个重大工程的招投标、变更签证、结算与监理关联'
      },
      {
        id: 'sp-fraud-04',
        code: 'ZX-2026-904',
        name: '举报线索处置与反舞弊机制回头看',
        org: '纪检监察部、审计部',
        leader: '明洁',
        period: '2026-01-05 至 2026-03-20',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 0,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 4,
        scope: '近 3 年 68 件举报线索办结、保护与整改'
      },
      {
        id: 'sp-fraud-05',
        code: 'ZX-2026-905',
        name: '销售回款与坏账核销舞弊专项审计',
        org: '审计部、营销中心',
        leader: '霍然',
        period: '2027-02-15 至 2027-05-15',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-06-30',
        teamSize: 5,
        scope: '前 50 大客户折扣、回款账户、坏账核销与销售人员关联'
      }
    ],
    findings: [
      {
        id: 'sf-fraud-01',
        code: 'WT-2026-901',
        projectId: 'sp-fraud-01',
        projectName: '采购招投标领域反舞弊专项审计',
        title: '3 个招标项目 6 家投标人报价呈固定差值且投标文件 MAC 地址相同，涉及 3600 万元',
        basis: '《招标投标法》第三十二条、第五十三条；《刑法》第二百二十三条',
        amountWan: 3600,
        severity: 'HIGH',
        owner: '采购管理部、纪检监察部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-fraud-02',
        code: 'WT-2026-902',
        projectId: 'sp-fraud-02',
        projectName: '资金支付与费用报销舞弊专项审计',
        title: '通过 4 家虚构供应商付款 5200 万元，资金最终流入员工关联账户',
        basis: '《刑法》第二百七十一条、第二百七十二条；国资委令第37号',
        amountWan: 5200,
        severity: 'HIGH',
        owner: '财务部、纪检监察部',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-fraud-03',
        code: 'WT-2026-903',
        projectId: 'sp-fraud-03',
        projectName: '工程建设领域利益输送专项审计',
        title: '某工程隐蔽签证 23 份涉及 4800 万元，施工单位与监理公司存在共同股东',
        basis: '《招标投标法》《建筑法》；国资委令第37号',
        amountWan: 4800,
        severity: 'HIGH',
        owner: '工程管理部、纪检监察部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-fraud-04',
        code: 'WT-2026-904',
        projectId: 'sp-fraud-01',
        projectName: '采购招投标领域反舞弊专项审计',
        title: '采购部 2 名关键岗位员工亲属持有中标供应商股权未申报利益冲突',
        basis: '《国有企业管理人员处分条例》廉洁从业条款；利益冲突申报制度',
        amountWan: 0,
        severity: 'HIGH',
        owner: '人力资源部、纪检监察部',
        dueDate: '2027-01-20',
        status: 'OPEN'
      },
      {
        id: 'sf-fraud-05',
        code: 'WT-2026-905',
        projectId: 'sp-fraud-02',
        projectName: '资金支付与费用报销舞弊专项审计',
        title: '查实虚假发票与连号报销 31 笔，涉及业务招待费 860 万元',
        basis: '《发票管理办法》；《刑法》第二百七十一条相关规定',
        amountWan: 860,
        severity: 'MID',
        owner: '财务部、各费用发生部门',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-fraud-06',
        code: 'WT-2026-906',
        projectId: 'sp-fraud-04',
        projectName: '举报线索处置与反舞弊机制回头看',
        title: '12 件举报线索超期未结，3 件调查未执行回避，举报人保护措施不到位',
        basis: '集团举报投诉与反舞弊管理办法',
        amountWan: 0,
        severity: 'MID',
        owner: '纪检监察部',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-fraud-07',
        code: 'WT-2026-907',
        projectId: 'sp-fraud-04',
        projectName: '举报线索处置与反舞弊机制回头看',
        title: '反舞弊宣传海报与举报二维码更新不及时，部分新员工未签署廉洁承诺书',
        basis: '集团反舞弊管理办法与廉洁从业制度',
        amountWan: 0,
        severity: 'LOW',
        owner: '纪检监察部、人力资源部',
        dueDate: '2026-12-15',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/compliance',
    category: 'integrity',
    name: '合规管理专项审计',
    code: 'ZX-INT-02',
    priority: 'CORE',
    tagline: '合规管理体系与境外合规审计',
    summary:
      '围绕合规管理体系、合规风险识别预警、合规审查、违规问责、合规培训与境外经营合规开展审计，评价“三道防线”协同与合规义务落地。重点揭示制度缺失、审查走过场、重大合规风险未预警及境外监管违规等问题。',
    objectives: [
      '评价合规管理组织、职责、制度与“三道防线”协同机制',
      '审查合规风险识别评估、合规义务清单与预警机制运行',
      '测试重大决策、合同、规章制度合规审查的有效性',
      '评价违规问题整改、问责、合规培训与合规文化建设',
      '审计境外经营、数据跨境、出口管制与制裁等专项合规管理'
    ],
    scope:
      '覆盖集团合规管理委员会、首席合规官、总部各部门及 8 家二级单位，延伸至 3 家境外分支机构与主要境外项目；审计期间为 2025 年度至现场审计日。',
    basis: [
      {
        name: '《中央企业合规管理办法》（国资委令第42号）',
        clause: '合规管理组织职责、制度建设、合规风险识别预警、合规审查、合规检查、违规问责与合规报告相关条款',
        usage: '用于合规管理体系审计主依据'
      },
      {
        name: '《中央企业合规管理指引（试行）》（国资发法规〔2018〕106号）',
        clause: '合规管理重点领域、运行机制、组织保障与合规文化建设要求',
        usage: '用于合规管理运行评价'
      },
      {
        name: '《企业境外经营合规管理指引》（发改外资〔2018〕1916号）',
        clause: '境外经营合规管理、合规风险评估、尽职调查、合同与争议解决、合规培训要求',
        usage: '用于境外机构与项目合规审计'
      },
      {
        name: '《中华人民共和国公司法》',
        clause: '公司治理、董事监事高级管理人员忠实勤勉义务、关联交易与对外担保相关条款',
        usage: '用于治理与决策合规检查'
      },
      {
        name: '《中华人民共和国反洗钱法》《中华人民共和国出口管制法》',
        clause: '反洗钱义务、出口管制合规与最终用户管理相关规定',
        usage: '用于资金与境外业务合规检查'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '违规经营投资责任追究情形、责任认定与处理方式',
        usage: '用于违规问责与损失认定'
      }
    ],
    risks: [
      {
        area: '合规治理',
        risk: '首席合规官与合规部门职责虚化，业务部门合规第一道防线缺位，三道防线协同不足',
        level: 'HIGH',
        signal: '合规审查无否决记录、合规人员配备不足、重大事项未上合规委员会',
        programCode: 'P-01',
        alert: true,
        hits: 8,
        amountWan: 0
      },
      {
        area: '合规审查',
        risk: '重大决策、合同与制度合规审查流于形式，审查意见未被采纳且无复核',
        level: 'HIGH',
        signal: '先执行后审查、审查意见无闭环、合同模板外条款未审',
        programCode: 'P-03',
        alert: true,
        hits: 17,
        amountWan: 2300
      },
      {
        area: '风险识别预警',
        risk: '合规义务清单更新滞后，重点领域风险评估与预警缺失，监管处罚风险传导不足',
        level: 'MID',
        signal: '法规更新未映射制度、无合规风险库、监管处罚案例未通报',
        programCode: 'P-02',
        alert: false,
        hits: 12,
        amountWan: 0
      },
      {
        area: '境外合规',
        risk: '境外机构在反商业贿赂、出口管制、制裁、数据跨境与劳工环保方面合规薄弱',
        level: 'HIGH',
        signal: '境外项目无合规尽调、代理佣金异常、制裁名单未筛查、本地法律顾问缺失',
        programCode: 'P-06',
        alert: true,
        hits: 9,
        amountWan: 3600
      },
      {
        area: '违规问责',
        risk: '违规问题整改与问责不到位，以整改代替追责，同类问题反复发生',
        level: 'MID',
        signal: '整改报告无问责、重复违规、处分未执行',
        programCode: 'P-05',
        alert: false,
        hits: 11,
        amountWan: 800
      },
      {
        area: '合规培训文化',
        risk: '合规培训覆盖不足、效果无评估，员工对红线要求认知模糊',
        level: 'LOW',
        signal: '培训完成率低、考试通过率低、新员工未训上岗',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '反垄断与竞争',
        risk: '经营者集中未申报、垄断协议与不公平竞争行为风险',
        level: 'MID',
        signal: '并购项目未做反垄断评估、行业协会会议涉及价格协调',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '合规管理体系与组织评价',
        method: '审阅合规管理办法、委员会运作、首席合规官职责、合规岗位编制与考核，访谈三道防线',
        dataSource: 'OA 制度库、会议纪要、HR 编制、合规报告',
        sample: '总部及 8 家二级单位',
        risk: '治理体系不健全'
      },
      {
        code: 'P-02',
        name: '合规义务与风险库审查',
        method: '检查法律法规清单、合规义务映射、风险评估、预警指标与更新机制',
        dataSource: '合规管理系统、法规库、风险库、监管通报',
        sample: '12 个重点领域义务清单',
        risk: '义务识别不全、预警缺失'
      },
      {
        code: 'P-03',
        name: '合规审查有效性测试',
        method: '抽查重大决策、合同、制度与招标合规审查记录，复核审查意见采纳与闭环',
        dataSource: 'OA 合规审查流、合同系统、决策档案',
        sample: '近 2 年重大合同与决策 100 份',
        risk: '审查走过场'
      },
      {
        code: 'P-04',
        name: '合规检查与专项整治审计',
        method: '复核合规检查计划、检查报告、问题台账与整改，验证重点领域专项整治成效',
        dataSource: '合规检查台账、整改系统、监管检查报告',
        sample: '近 2 年 15 次合规检查',
        risk: '检查整改失效'
      },
      {
        code: 'P-05',
        name: '违规问责与案件管理审计',
        method: '检查违规线索受理、调查、问责、处分执行与追损，核对与纪检审计衔接',
        dataSource: '案件台账、处分决定、财务追回凭证、纪检案卷',
        sample: '近 3 年 30 起违规案件',
        risk: '问责宽松软'
      },
      {
        code: 'P-06',
        name: '境外经营合规审计',
        method: '审查境外机构合规体系、尽职调查、代理与佣金、制裁筛查、数据跨境、劳工环保与争议解决',
        dataSource: '境外机构台账、合同、尽调报告、制裁筛查系统、当地律师意见',
        sample: '3 家境外机构与 12 个境外项目',
        risk: '境外监管处罚'
      },
      {
        code: 'P-07',
        name: '合规培训与文化评价',
        method: '统计培训计划、覆盖、考试与效果评估，开展员工合规认知问卷与访谈',
        dataSource: '学习平台、培训档案、问卷、合规热线',
        sample: '总部及 3 家单位',
        risk: '合规文化薄弱'
      },
      {
        code: 'P-08',
        name: '反垄断与市场竞争合规检查',
        method: '检查经营者集中申报、垄断协议风险、经销商管理与行业协会活动合规',
        dataSource: '投资并购档案、销售政策、行业协会记录、法务意见',
        sample: '近 3 年并购与销售政策',
        risk: '反垄断处罚'
      },
      {
        code: 'P-09',
        name: '反商业贿赂与礼品招待审查',
        method: '抽查礼品礼金、招待费、咨询费、捐赠赞助与第三方代理，核查审批与台账',
        dataSource: '费控系统、合同、礼品台账、SRM',
        sample: '前 50 大代理与大额招待',
        risk: '商业贿赂'
      },
      {
        code: 'P-10',
        name: '合规数字化与举报热线评价',
        method: '评价合规管理系统、合规举报热线、案件库与数据分析能力',
        dataSource: '合规系统、举报台账、热线记录',
        sample: '系统功能与近 12 个月举报',
        risk: '数字化支撑不足'
      },
      {
        code: 'P-11',
        name: '合规报告与董事会监督评价',
        method: '审阅年度合规报告、董事会合规议题与重大合规风险报告机制',
        dataSource: '董事会材料、合规报告、会议纪要',
        sample: '近 2 年合规报告',
        risk: '监督报告缺位'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '合规审查覆盖率',
        formula: '完成合规审查的重大决策/合同数 / 应审查总数 ×100%',
        target: '100%',
        actual: '92.0%',
        unit: '%',
        weight: 12,
        score: 90.0,
        level: specialScoreGrade(90.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '审查意见采纳闭环率',
        formula: '采纳并闭环意见数 / 合规审查意见总数 ×100%',
        target: '≥95%',
        actual: '83.5%',
        unit: '%',
        weight: 12,
        score: 84.0,
        level: specialScoreGrade(84.0),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '合规义务清单更新及时率',
        formula: '法规生效后 30 日内更新义务数 / 应更新数 ×100%',
        target: '100%',
        actual: '78.0%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: specialScoreGrade(79.0),
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '合规风险评估覆盖率',
        formula: '完成年度评估的重点领域数 / 重点领域总数 ×100%',
        target: '100%',
        actual: '85.0%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: specialScoreGrade(86.0),
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '境外机构合规尽调覆盖率',
        formula: '完成合规尽调境外机构/项目数 / 总数 ×100%',
        target: '100%',
        actual: '66.7%',
        unit: '%',
        weight: 11,
        score: 70.0,
        level: specialScoreGrade(70.0),
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '违规问题问责执行率',
        formula: '已执行问责案件数 / 应问责案件数 ×100%',
        target: '100%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 81.0,
        level: specialScoreGrade(81.0),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '合规培训覆盖率',
        formula: '完成合规培训员工数 / 应培训员工数 ×100%',
        target: '≥95%',
        actual: '93.2%',
        unit: '%',
        weight: 11,
        score: 91.0,
        level: specialScoreGrade(91.0),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '合规问题整改闭环率',
        formula: '闭环合规问题数 / 应整改问题数 ×100%',
        target: '≥90%',
        actual: '82.4%',
        unit: '%',
        weight: 11,
        score: 83.0,
        level: specialScoreGrade(83.0),
        trend: 'FLAT'
      },
      {
        code: 'I-09',
        name: '重大合规风险事件数（逆向）',
        formula: '年度重大监管处罚与合规事件数量',
        target: '0 起',
        actual: '3 起',
        unit: '起',
        weight: 10,
        score: 68.0,
        level: specialScoreGrade(68.0),
        trend: 'DOWN'
      }
    ],
    questions: [
      {
        type: '合规治理',
        symptom: '合规委员会年度议题不足，首席合规官未列席重大决策会议，业务部门无合规联络员',
        basis: '《中央企业合规管理办法》第十一条至第十四条',
        handling: '完善组织与议事规则，明确首席合规官履职保障',
        severity: 'HIGH'
      },
      {
        type: '合规审查',
        symptom: '17 份重大合同先签署后补合规审查，审查意见未闭环即付款',
        basis: '《中央企业合规管理办法》合规审查条款',
        handling: '严格先审后签，建立意见采纳与复核机制',
        severity: 'HIGH'
      },
      {
        type: '境外合规',
        symptom: '境外项目未做反商业贿赂尽调，代理佣金率异常且无服务成果，制裁名单未筛查',
        basis: '《企业境外经营合规管理指引》；反商业贿赂与出口管制法规',
        handling: '暂停异常代理付款，补做尽调与筛查，完善境外合规体系',
        severity: 'HIGH'
      },
      {
        type: '风险预警',
        symptom: '新颁布法规未及时转化为合规义务，重点领域风险库一年未更新',
        basis: '《中央企业合规管理办法》合规风险识别预警条款',
        handling: '建立法规跟踪与义务映射机制，按季更新风险库',
        severity: 'MID'
      },
      {
        type: '违规问责',
        symptom: '监管处罚问题仅整改未问责，3 起同类问题重复发生',
        basis: '国资委令第42号违规问责条款；国资委令第37号',
        handling: '依规追责并通报，完善重复违规从重处理机制',
        severity: 'MID'
      },
      {
        type: '商业贿赂',
        symptom: '以咨询费、捐赠名义向境外客户关联方支付款项，礼品招待无审批台账',
        basis: '《反不正当竞争法》商业贿赂条款；《刑法》行贿受贿相关规定',
        handling: '核查资金真实性，追回款项并移送线索，规范礼品招待',
        severity: 'HIGH'
      },
      {
        type: '反垄断',
        symptom: '并购项目未评估经营者集中申报，经销商协议含固定转售价格条款',
        basis: '《反垄断法》经营者集中与垄断协议相关规定',
        handling: '补做申报评估，修订经销商合同并开展合规培训',
        severity: 'MID'
      },
      {
        type: '合规文化',
        symptom: '新员工未完成合规培训即上岗，培训考试存在代考，问卷认知得分低',
        basis: '《中央企业合规管理办法》合规文化建设要求',
        handling: '落实岗前培训与考试，强化培训效果评估',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '合同先签后审识别模型',
        logic: '比对合同签署时间、合规审查流程发起时间与用印记录，识别未审先签、审查未通过即用印',
        source: '合同系统、OA 合规审查流、用印台账',
        hits: 17,
        amountWan: 2300
      },
      {
        name: '境外代理佣金异常模型',
        logic: '分析境外代理佣金比例、服务成果、收款账户、制裁名单与代理尽调状态，识别异常支付',
        source: '资金系统、SRM、合同台账、制裁筛查系统',
        hits: 9,
        amountWan: 3600
      },
      {
        name: '合规义务更新滞后模型',
        logic: '比对最新法规库、合规义务清单与制度修订记录，识别已生效未映射义务和未修订制度',
        source: '法规库、合规管理系统、OA 制度库',
        hits: 12,
        amountWan: 0
      },
      {
        name: '违规重复发生模型',
        logic: '按问题类型、责任单位与整改记录聚类，识别同类违规在整改后重复发生及问责缺失',
        source: '合规检查台账、整改系统、案件库',
        hits: 11,
        amountWan: 800
      }
    ],
    templates: [
      { name: '合规管理审计方案与义务清单', phase: '计划', required: true },
      { name: '合规体系与审查有效性底稿', phase: '现场', required: true },
      { name: '境外合规与反贿赂核查底稿', phase: '现场', required: true },
      { name: '违规问责与整改复核底稿', phase: '现场', required: true },
      { name: '合规管理审计报告与定性表', phase: '报告', required: true },
      { name: '合规整改与问责验收表', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 14, amountWan: 1200 },
      { year: '2023', projects: 4, findings: 20, amountWan: 1900 },
      { year: '2024', projects: 5, findings: 27, amountWan: 2800 },
      { year: '2025', projects: 6, findings: 32, amountWan: 3900 },
      { year: '2026', projects: 6, findings: 26, amountWan: 3100 }
    ],
    projects: [
      {
        id: 'sp-cpl-01',
        code: 'ZX-2026-1001',
        name: '集团合规管理体系运行有效性审计',
        org: '法务合规部、审计部',
        leader: '程合规',
        period: '2026-02-09 至 2026-05-29',
        status: 'ONGOING',
        progress: 67,
        riskLevel: 'MID',
        findings: 11,
        amountWan: 2300,
        rectRate: 14,
        planEnd: '2027-03-31',
        teamSize: 7,
        scope: '组织职责、合规审查、风险预警、问责与培训，覆盖 8 家二级单位'
      },
      {
        id: 'sp-cpl-02',
        code: 'ZX-2026-1002',
        name: '境外经营合规与反商业贿赂专项审计',
        org: '国际业务部、法务合规部、审计部',
        leader: '万邦',
        period: '2026-04-13 至 2026-08-21',
        status: 'REPORTING',
        progress: 92,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 3600,
        rectRate: 36,
        planEnd: '2027-01-31',
        teamSize: 6,
        scope: '3 家境外机构、12 个境外项目、代理佣金与制裁合规'
      },
      {
        id: 'sp-cpl-03',
        code: 'ZX-2026-1003',
        name: '重大决策与合同合规审查专项审计',
        org: '法务合规部、办公室',
        leader: '审言',
        period: '2026-05-11 至 2026-08-28',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 2300,
        rectRate: 61,
        planEnd: '2027-02-28',
        teamSize: 5,
        scope: '近 2 年 100 份重大合同与决策合规审查闭环'
      },
      {
        id: 'sp-cpl-04',
        code: 'ZX-2026-1004',
        name: '合规培训与举报热线运行回头看',
        org: '人力资源部、法务合规部',
        leader: '明礼',
        period: '2026-01-12 至 2026-03-31',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 5,
        amountWan: 0,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 3,
        scope: '培训覆盖效果、合规热线与举报处置'
      },
      {
        id: 'sp-cpl-05',
        code: 'ZX-2026-1005',
        name: '反垄断与市场竞争合规专项审计',
        org: '法务合规部、市场部',
        leader: '竞争',
        period: '2027-03-01 至 2027-05-31',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-07-31',
        teamSize: 4,
        scope: '经营者集中、经销商政策与行业协会活动合规'
      }
    ],
    findings: [
      {
        id: 'sf-cpl-01',
        code: 'WT-2026-101',
        projectId: 'sp-cpl-03',
        projectName: '重大决策与合同合规审查专项审计',
        title: '17 份重大合同先签署后补合规审查，其中 6 份审查意见未闭环即付款',
        basis: '《中央企业合规管理办法》合规审查条款',
        amountWan: 2300,
        severity: 'HIGH',
        owner: '法务合规部、相关业务部门',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-cpl-02',
        code: 'WT-2026-102',
        projectId: 'sp-cpl-02',
        projectName: '境外经营合规与反商业贿赂专项审计',
        title: '境外项目 4 家代理佣金率达 18% 且无服务成果，未做制裁与反贿赂尽调',
        basis: '《企业境外经营合规管理指引》；反不正当竞争法',
        amountWan: 3600,
        severity: 'HIGH',
        owner: '国际业务部、法务合规部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-cpl-03',
        code: 'WT-2026-103',
        projectId: 'sp-cpl-01',
        projectName: '集团合规管理体系运行有效性审计',
        title: '合规委员会年度仅召开 2 次，首席合规官未列席 6 次重大经营决策会议',
        basis: '《中央企业合规管理办法》第十一条至第十四条',
        amountWan: 0,
        severity: 'MID',
        owner: '法务合规部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-cpl-04',
        code: 'WT-2026-104',
        projectId: 'sp-cpl-01',
        projectName: '集团合规管理体系运行有效性审计',
        title: '12 个重点领域合规义务清单中 4 个未随新法规更新，风险库一年未评估',
        basis: '《中央企业合规管理办法》风险识别预警条款',
        amountWan: 0,
        severity: 'MID',
        owner: '法务合规部合规管理处',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-cpl-05',
        code: 'WT-2026-105',
        projectId: 'sp-cpl-04',
        projectName: '合规培训与举报热线运行回头看',
        title: '新员工合规培训完成率 72%，3 个单位培训考试存在代考，热线举报闭环率 78%',
        basis: '《中央企业合规管理办法》合规文化建设要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '人力资源部、法务合规部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-cpl-06',
        code: 'WT-2026-106',
        projectId: 'sp-cpl-02',
        projectName: '境外经营合规与反商业贿赂专项审计',
        title: '3 个境外机构数据回传未完成合规评估，本地法律顾问与合规岗位缺失',
        basis: '《企业境外经营合规管理指引》；数据出境相关规定',
        amountWan: 0,
        severity: 'HIGH',
        owner: '国际业务部、法务合规部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'governance/related',
    category: 'integrity',
    name: '关联交易审计',
    code: 'ZX-INT-03',
    priority: 'COMMON',
    tagline: '关联方识别、交易定价与披露审计',
    summary:
      '围绕关联方清单、关联交易决策回避、定价公允性、资金占用、违规担保与信息披露开展审计，防范利益输送和大股东侵害。重点揭示关联方识别不全、未履行审批披露、价格不公允及关联方资金占用等问题。',
    objectives: [
      '评价关联方识别、清单维护与动态更新机制完整性',
      '审查关联交易审批权限、回避表决与独立董事/董事会决策程序',
      '测试关联交易定价公允性、合同执行与结算情况',
      '核查关联方资金占用、违规担保、代偿与共同投资风险',
      '评价关联交易会计处理、附注披露与上市公司信息披露合规性'
    ],
    scope:
      '覆盖集团及合并范围内企业与控股股东、实际控制人、董监高及其近亲属控制企业之间的购销、资金、担保、租赁、投资、服务等交易；审计期间为 2025 年度至现场审计日，重大事项追溯以前年度。',
    basis: [
      {
        name: '《中华人民共和国公司法》',
        clause: '关联关系报告、董事高管忠实勤勉义务、关联交易回避表决、禁止利用关联关系损害公司利益相关条款',
        usage: '用于关联交易决策程序与责任定性'
      },
      {
        name: '《企业会计准则第36号——关联方披露》',
        clause: '关联方关系界定、关联交易类型、披露内容与例外豁免相关规定',
        usage: '用于关联方识别、会计处理与附注披露审计'
      },
      {
        name: '《上市公司信息披露管理办法》（证监会令第182号）',
        clause: '关联交易临时报告、定期报告、审议程序与信息披露真实准确完整要求',
        usage: '用于上市公司关联交易披露合规检查'
      },
      {
        name: '《企业国有资产交易监督管理办法》（国资委、财政部令第32号）',
        clause: '企业产权转让、增资、资产转让的进场交易、评估定价与审批程序',
        usage: '用于国有资产关联交易进场与定价检查'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '关联交易、资金管理、担保、产权转让等领域违规经营投资责任情形',
        usage: '用于违规关联交易责任认定'
      },
      {
        name: '《上市公司监管指引第8号——上市公司资金往来、对外担保的监管要求》',
        clause: '控股股东及关联方资金占用、违规担保的禁止性规定与整改要求',
        usage: '用于资金占用与违规担保专项核查'
      }
    ],
    risks: [
      {
        area: '关联方识别',
        risk: '关联方清单不全、动态更新滞后，隐性关联方通过代持、亲属与员工持股规避识别',
        level: 'HIGH',
        signal: '供应商/客户工商穿透命中董监高亲属、关联方清单与工商数据不一致',
        programCode: 'P-01',
        alert: true,
        hits: 16,
        amountWan: 0
      },
      {
        area: '决策程序',
        risk: '关联交易未履行董事会/股东会审批与回避表决，重大交易未评估或未进场',
        level: 'HIGH',
        signal: '关联交易无决议、关联董事参与表决、资产转让未进场交易',
        programCode: 'P-03',
        alert: true,
        hits: 11,
        amountWan: 4200
      },
      {
        area: '定价公允',
        risk: '关联购销、租赁、服务与资金拆借价格偏离市场，存在利益输送或利润调节',
        level: 'HIGH',
        signal: '关联毛利率显著偏离非关联、资金拆借利率低于市场、租赁价格异常',
        programCode: 'P-04',
        alert: true,
        hits: 14,
        amountWan: 6800
      },
      {
        area: '资金占用',
        risk: '控股股东及关联方通过预付款、其他应收款、无交易背景付款占用上市公司资金',
        level: 'HIGH',
        signal: '大额预付长期未到货、其他应收款对象为关联方、年末归还年初借出',
        programCode: 'P-05',
        alert: true,
        hits: 8,
        amountWan: 9500
      },
      {
        area: '违规担保',
        risk: '为关联方提供担保未审批、未披露，互保链与代偿风险集中',
        level: 'MID',
        signal: '担保台账与征信不一致、担保无反担保、担保余额超净资产比例',
        programCode: 'P-06',
        alert: false,
        hits: 6,
        amountWan: 3200
      },
      {
        area: '信息披露',
        risk: '关联交易未按规定临时公告或在定期报告中遗漏，披露口径与账面不一致',
        level: 'MID',
        signal: '公告金额与明细账差异、关联交易分类错误、承诺未履行',
        programCode: 'P-07',
        alert: false,
        hits: 9,
        amountWan: 0
      },
      {
        area: '共同投资与并购',
        risk: '与关联方共同投资、并购标的作价不公允，存在输送或内幕交易风险',
        level: 'MID',
        signal: '关联方先入股后由上市公司收购、评估增值率异常、业绩承诺落空',
        programCode: 'P-08',
        alert: false,
        hits: 5,
        amountWan: 5400
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '关联方清单与工商穿透核查',
        method: '取得关联方清单，与工商股权、董监高及近亲属、供应商客户、银行账户交叉穿透，动态更新',
        dataSource: '关联方台账、工商股权穿透、HR、SRM、CRM',
        sample: '全部关联方 + 前 100 大交易对手',
        risk: '隐性关联方未识别'
      },
      {
        code: 'P-02',
        name: '关联交易制度与授权审阅',
        method: '审阅关联交易管理办法、授权矩阵、回避制度与决策流程，检查制度与监管要求一致性',
        dataSource: 'OA 制度库、授权文件、公司章程',
        sample: '总部及上市公司制度',
        risk: '制度缺陷与授权不清'
      },
      {
        code: 'P-03',
        name: '决策审批与回避表决测试',
        method: '抽取关联交易合同与决议，检查董事会/股东会审批、关联方回避、独董意见与进场交易',
        dataSource: '三会决议、OA 审批流、产权交易所记录、合同系统',
        sample: '近 2 年全部重大关联交易',
        risk: '程序违规'
      },
      {
        code: 'P-04',
        name: '关联交易定价公允性测试',
        method: '将关联购销、租赁、服务、拆借价格与非关联交易、市场价格、评估值比较，分析毛利率',
        dataSource: 'ERP、SRM、CRM、评估报告、市场价格库',
        sample: '金额前 30 大关联交易',
        risk: '利益输送与利润调节'
      },
      {
        code: 'P-05',
        name: '关联方资金占用专项核查',
        method: '分析预付款、其他应收/应付、资金拆借、票据与银行流水，识别无交易背景资金往来及年末时点调节',
        dataSource: '财务总账、资金系统、银企直连、合同',
        sample: '关联方往来全量 + 大额异常凭证',
        risk: '资金占用与挪用'
      },
      {
        code: 'P-06',
        name: '关联担保与或有负债检查',
        method: '核对担保台账、征信报告、董事会决议、反担保与代偿记录，评估互保链风险',
        dataSource: '担保系统、人行征信、合同、决议',
        sample: '全部对外担保',
        risk: '违规担保与代偿'
      },
      {
        code: 'P-07',
        name: '会计处理与信息披露审计',
        method: '复核关联交易识别、计量、抵销与附注披露，核对临时公告与定期报告一致性',
        dataSource: '财务报表、附注、公告、关联交易明细账',
        sample: '年报与半年报关联交易披露',
        risk: '披露违规'
      },
      {
        code: 'P-08',
        name: '关联共同投资与并购审计',
        method: '检查共同投资、关联并购的立项、评估、定价、决策、业绩承诺与商誉减值',
        dataSource: '投资系统、评估报告、并购协议、业绩承诺台账',
        sample: '近 3 年关联投资项目',
        risk: '高价收购与输送'
      },
      {
        code: 'P-09',
        name: '关联交易合同执行与结算检查',
        method: '核对合同、订单、发货验收、发票与收付款，检查长期挂账与违约条款执行',
        dataSource: 'ERP、合同系统、资金系统、发票池',
        sample: '关联交易前 50 笔',
        risk: '虚假交易与拖欠'
      },
      {
        code: 'P-10',
        name: '关联交易预警模型验证',
        method: '验证关联方识别、价格偏离、资金占用与披露差异模型的命中率和预警闭环',
        dataSource: '审计数据平台、模型库、整改台账',
        sample: '模型全部预警',
        risk: '预警失效'
      },
      {
        code: 'P-11',
        name: '整改与责任追究回头看',
        method: '检查监管问询、审计发现关联交易问题整改、问责与制度修订',
        dataSource: '整改台账、监管函件、处分决定',
        sample: '近 3 年问题',
        risk: '同类问题反复'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '关联方清单完整率',
        formula: '经穿透核实关联方数 / 应识别关联方数 ×100%',
        target: '100%',
        actual: '88.0%',
        unit: '%',
        weight: 12,
        score: 87.0,
        level: specialScoreGrade(87.0),
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '关联交易审批合规率',
        formula: '程序合规关联交易数 / 关联交易总数 ×100%',
        target: '100%',
        actual: '86.5%',
        unit: '%',
        weight: 12,
        score: 85.0,
        level: specialScoreGrade(85.0),
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '关联交易定价公允测试覆盖率',
        formula: '完成公允性测试重大交易数 / 重大关联交易总数 ×100%',
        target: '100%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 81.5,
        level: specialScoreGrade(81.5),
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '关联方资金占用余额（逆向）',
        formula: '期末非经营性关联方资金占用余额',
        target: '0 万元',
        actual: '9500 万元',
        unit: '万元',
        weight: 11,
        score: 64.0,
        level: specialScoreGrade(64.0),
        trend: 'DOWN'
      },
      {
        code: 'I-05',
        name: '关联担保审批披露率',
        formula: '合规审批并披露担保数 / 关联担保总数 ×100%',
        target: '100%',
        actual: '83.3%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: specialScoreGrade(82.0),
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '关联交易披露一致率',
        formula: '公告与账面一致交易数 / 披露交易总数 ×100%',
        target: '100%',
        actual: '91.0%',
        unit: '%',
        weight: 11,
        score: 90.0,
        level: specialScoreGrade(90.0),
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '关联交易进场交易率',
        formula: '按规定进场交易资产/产权数 / 应进场总数 ×100%',
        target: '100%',
        actual: '75.0%',
        unit: '%',
        weight: 11,
        score: 76.0,
        level: specialScoreGrade(76.0),
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '关联往来对账完成率',
        formula: '完成书面对账关联方数 / 应对账关联方数 ×100%',
        target: '100%',
        actual: '78.0%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: specialScoreGrade(79.0),
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '关联交易问题整改闭环率',
        formula: '闭环问题数 / 应整改问题数 ×100%',
        target: '≥90%',
        actual: '80.5%',
        unit: '%',
        weight: 10,
        score: 81.0,
        level: specialScoreGrade(81.0),
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '隐性关联方',
        symptom: '主要供应商股东为公司董事近亲属，通过员工代持未纳入关联方清单',
        basis: '《公司法》关联关系条款；《企业会计准则第36号——关联方披露》',
        handling: '补充识别并披露，终止或规范交易，追究瞒报责任',
        severity: 'HIGH'
      },
      {
        type: '决策程序',
        symptom: '重大关联采购未提交董事会审议，关联董事未回避，资产转让未进场交易',
        basis: '《公司法》回避表决条款；国资委、财政部令第32号',
        handling: '补正程序、必要时撤销交易，完善授权与进场控制',
        severity: 'HIGH'
      },
      {
        type: '定价不公允',
        symptom: '向关联方销售毛利率较非关联低 18 个百分点，资金拆借利率低于市场',
        basis: '《企业会计准则第36号》公允披露；《公司法》禁止利益输送条款',
        handling: '重新定价并追溯调整，计提损失，追责',
        severity: 'HIGH'
      },
      {
        type: '资金占用',
        symptom: '以预付货款名义向关联方付款 9500 万元长期无货，年末归还次年再借出',
        basis: '上市公司监管指引第8号；《公司法》禁止资金占用条款',
        handling: '限期收回资金并计息，披露整改，移送监管线索',
        severity: 'HIGH'
      },
      {
        type: '违规担保',
        symptom: '为控股股东关联企业担保 3200 万元未履行审批和披露，无反担保',
        basis: '《公司法》对外担保条款；上市公司监管指引第8号',
        handling: '解除或补审批，落实反担保，追究担保责任',
        severity: 'HIGH'
      },
      {
        type: '信息披露',
        symptom: '关联交易公告金额与明细账差异 1200 万元，定期报告遗漏关联租赁',
        basis: '《上市公司信息披露管理办法》；企业会计准则第36号',
        handling: '更正公告与财报附注，评估信息披露违规责任',
        severity: 'MID'
      },
      {
        type: '关联并购',
        symptom: '关联方先低价入股标的，上市公司随后高溢价收购，业绩承诺未达标',
        basis: '《公司法》忠实义务；国资委令第37号投资责任情形',
        handling: '复核评估与商誉减值，追责并启动补偿',
        severity: 'HIGH'
      },
      {
        type: '合同执行',
        symptom: '关联交易无合同或合同条款与非关联差异大，长期挂账不结算',
        basis: '《民法典》合同编；企业内部控制应用指引',
        handling: '补签合同、清理往来，建立关联交易台账与对账',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '关联方资金占用识别模型',
        logic: '筛查预付款、其他应收款、拆借与票据中对手方为关联方且无真实交易背景、长期挂账或年末时点进出的资金',
        source: '财务总账、资金系统、合同、关联方台账',
        hits: 8,
        amountWan: 9500
      },
      {
        name: '供应商与员工关联关系穿透模型',
        logic: '将供应商、客户、投标人股东高管与员工、董监高及近亲属身份、电话、地址、账户进行工商与内部数据穿透',
        source: '工商股权穿透、HR、SRM、CRM、银行账户',
        hits: 16,
        amountWan: 0
      },
      {
        name: '关联交易价格偏离模型',
        logic: '比较关联与非关联交易单价、毛利率、资金利率、租赁价格与市场参考价，识别显著偏离',
        source: 'ERP、SRM、CRM、评估报告、市场价格库',
        hits: 14,
        amountWan: 6800
      },
      {
        name: '关联交易披露差异模型',
        logic: '比对关联交易明细账、三会决议、临时公告与定期报告附注金额和分类，识别漏披错披',
        source: '财务系统、公告库、三会决议、关联方台账',
        hits: 9,
        amountWan: 0
      }
    ],
    templates: [
      { name: '关联交易审计方案与关联方清单', phase: '计划', required: true },
      { name: '关联方穿透与决策程序底稿', phase: '现场', required: true },
      { name: '定价公允性与资金占用核查底稿', phase: '现场', required: true },
      { name: '担保、披露与并购核查底稿', phase: '现场', required: true },
      { name: '关联交易审计报告与定性表', phase: '报告', required: true },
      { name: '关联交易整改与披露验收表', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 12, amountWan: 3200 },
      { year: '2023', projects: 4, findings: 18, amountWan: 5600 },
      { year: '2024', projects: 5, findings: 24, amountWan: 8900 },
      { year: '2025', projects: 6, findings: 29, amountWan: 12600 },
      { year: '2026', projects: 5, findings: 22, amountWan: 9800 }
    ],
    projects: [
      {
        id: 'sp-rel-01',
        code: 'ZX-2026-1101',
        name: '集团关联方识别与关联交易决策程序审计',
        org: '审计部、董事会办公室、法务合规部',
        leader: '连清',
        period: '2026-02-23 至 2026-05-31',
        status: 'ONGOING',
        progress: 65,
        riskLevel: 'HIGH',
        findings: 12,
        amountWan: 6800,
        rectRate: 12,
        planEnd: '2027-03-31',
        teamSize: 7,
        scope: '关联方清单、审批回避、进场交易与制度授权'
      },
      {
        id: 'sp-rel-02',
        code: 'ZX-2026-1102',
        name: '关联方资金占用与违规担保专项审计',
        org: '审计部、财务部、资金中心',
        leader: '占明',
        period: '2026-04-06 至 2026-07-31',
        status: 'REPORTING',
        progress: 94,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 12700,
        rectRate: 28,
        planEnd: '2027-01-25',
        teamSize: 6,
        scope: '预付及其他应收款、资金拆借、对外担保与代偿'
      },
      {
        id: 'sp-rel-03',
        code: 'ZX-2026-1103',
        name: '上市公司关联交易披露与定价公允性审计',
        org: '审计部、董事会办公室、财务部',
        leader: '闻笛',
        period: '2026-05-11 至 2026-08-28',
        status: 'RECTIFYING',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 6800,
        rectRate: 57,
        planEnd: '2027-02-28',
        teamSize: 5,
        scope: '年报半年报披露、关联购销租赁定价与公告一致性'
      },
      {
        id: 'sp-rel-04',
        code: 'ZX-2026-1104',
        name: '关联共同投资与并购专项审计',
        org: '投资发展部、审计部',
        leader: '侯彦',
        period: '2026-01-12 至 2026-03-31',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 5400,
        rectRate: 100,
        planEnd: '2026-09-30',
        teamSize: 4,
        scope: '近 3 年关联共同投资、并购评估与业绩承诺'
      },
      {
        id: 'sp-rel-05',
        code: 'ZX-2026-1105',
        name: '二级单位关联交易与往来对账专项检查',
        org: '审计部、各二级单位财务',
        leader: '常安',
        period: '2027-03-01 至 2027-05-20',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-07-31',
        teamSize: 5,
        scope: '6 家二级单位关联往来、合同执行与对账函证'
      }
    ],
    findings: [
      {
        id: 'sf-rel-01',
        code: 'WT-2026-111',
        projectId: 'sp-rel-02',
        projectName: '关联方资金占用与违规担保专项审计',
        title: '以预付货款名义向控股股东关联方付款 9500 万元长期无货，存在年末归还次年再借出',
        basis: '上市公司监管指引第8号；《公司法》禁止资金占用条款',
        amountWan: 9500,
        severity: 'HIGH',
        owner: '财务部、资金中心',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-rel-02',
        code: 'WT-2026-112',
        projectId: 'sp-rel-03',
        projectName: '上市公司关联交易披露与定价公允性审计',
        title: '向关联方销售毛利率较非关联低 18 个百分点，涉及 6800 万元，定价依据不充分',
        basis: '《企业会计准则第36号——关联方披露》；《公司法》',
        amountWan: 6800,
        severity: 'HIGH',
        owner: '财务部、销售中心',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-rel-03',
        code: 'WT-2026-113',
        projectId: 'sp-rel-01',
        projectName: '集团关联方识别与关联交易决策程序审计',
        title: '前 100 大供应商中 16 家经穿透为员工及董监高亲属控制企业，未纳入关联方清单',
        basis: '《公司法》关联关系条款；企业会计准则第36号',
        amountWan: 0,
        severity: 'HIGH',
        owner: '董事会办公室、采购管理部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-rel-04',
        code: 'WT-2026-114',
        projectId: 'sp-rel-02',
        projectName: '关联方资金占用与违规担保专项审计',
        title: '为关联企业提供担保 3200 万元未履行董事会审批和披露，无反担保措施',
        basis: '《公司法》对外担保条款；上市公司监管指引第8号',
        amountWan: 3200,
        severity: 'HIGH',
        owner: '财务部、董事会办公室',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-rel-05',
        code: 'WT-2026-115',
        projectId: 'sp-rel-03',
        projectName: '上市公司关联交易披露与定价公允性审计',
        title: '关联交易公告金额与明细账差异 1200 万元，定期报告遗漏 3 笔关联租赁',
        basis: '《上市公司信息披露管理办法》；企业会计准则第36号',
        amountWan: 1200,
        severity: 'MID',
        owner: '董事会办公室、财务部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-rel-06',
        code: 'WT-2026-116',
        projectId: 'sp-rel-04',
        projectName: '关联共同投资与并购专项审计',
        title: '关联方先入股标的后由上市公司高溢价收购，评估增值率 286%，业绩承诺未达标',
        basis: '《公司法》忠实义务；国资委令第37号',
        amountWan: 5400,
        severity: 'HIGH',
        owner: '投资发展部、审计部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-rel-07',
        code: 'WT-2026-117',
        projectId: 'sp-rel-04',
        projectName: '关联共同投资与并购专项审计',
        title: '关联交易台账季度更新不及时，2 家二级单位关联方对账函证归档不完整',
        basis: '《企业会计准则第36号——关联方披露》；集团关联交易管理办法',
        amountWan: 0,
        severity: 'LOW',
        owner: '财务部、董事会办公室',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      }
    ]
  }
];
