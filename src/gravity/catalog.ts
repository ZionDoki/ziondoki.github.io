import type { CollectionEntry } from 'astro:content';

export const prints = [
  ['orbit', '#00b3ff'],
  ['links', '#5af2b9'],
  ['slices', '#ff8743'],
  ['bore', '#ff628f'],
  ['gear', '#e8eb4d'],
  ['blocks', '#8daaff'],
  ['iris', '#54edf2'],
  ['waves', '#ff8650'],
] as const;
export type Translation = {
  form: number;
  zh: string;
  abstract: string;
  sections: [string, string][];
  featuredName?: string;
  project?: string;
};
export const papers: Record<string, Translation> = {
  'license-framework': {
    form: 2,
    zh: '面向开源软件许可证兼容性验证的综合框架',
    abstract:
      '我们把许可证兼容性验证扩展到不同编程语言和使用场景，研究如何在真实软件项目中判断多份许可条款能否同时满足。',
    sections: [
      [
        '研究方法',
        '这项研究从单个检测工具出发，提出一套更系统的兼容性验证方法。它把不同编程语言、使用场景和项目环境纳入同一分析框架。',
      ],
      ['相关工作', '这篇论文延续了 LiScopeLens 的研究方向，从检测具体的许可证冲突推进到更通用的验证方法。'],
    ],
    project: 'huawei-license-compatibility',
  },
  isgraphvd: {
    form: 1,
    featuredName: 'ISGraphVD',
    zh: '基于标识符敏感图的物联网供应链精准漏洞检测',
    abstract:
      'ISGraphVD 通过标识符敏感图描述物联网软件组件之间的关系，研究如何更精确地识别漏洞及其传播路径。',
    sections: [
      [
        '研究方法',
        '在构建程序图时保留标识符携带的语义信息，以区分软件组件之间的关系，减少检测时丢失的上下文。',
      ],
      [
        '研究方向',
        '这项工作将物联网安全、程序分析和软件供应链研究联系起来，与开源合规研究从不同角度分析组件依赖。',
      ],
    ],
  },
  'license-compatibility-patent': {
    form: 3,
    zh: '一种跨语言多场景的开源许可证兼容性检测系统',
    abstract:
      '这项已授权的中国发明专利将细粒度许可特征提取、许可推理、交互分析和基于图的传播分析用于复杂软件项目。',
    sections: [
      [
        '系统设计',
        '系统支持跨语言、多场景的许可证兼容性检测。组件如何交互、许可义务如何在依赖关系中传递，都会影响最终判断。',
      ],
      [
        '研究与应用',
        '该专利与 LiScopeLens、许可证兼容性验证框架以及华为合作项目共同构成开源合规研究的应用部分。',
      ],
    ],
    project: 'huawei-license-compatibility',
  },
  'liscope-lens': {
    form: 0,
    featuredName: 'LiScopeLens',
    zh: '基于许可条款作用域表示的开源许可证冲突分析工具',
    abstract:
      'LiScopeLens 对许可条款的适用范围进行建模，帮助开发者在大型开源代码库中发现彼此冲突的许可要求。',
    sections: [
      [
        '工具设计',
        '不同条款可能约束不同文件或组件。LiScopeLens 将这些作用范围纳入表示和推理过程，帮助开发者检查实际代码库。',
      ],
      [
        '开源应用',
        '该系统已用于 OpenHarmony 主分支的许可证合规分析。团队识别并验证了多处冲突，推动了上游修复。',
      ],
      ['研究成果', '论文获得 ISSRE 2024 最佳论文亚军，相关开源成果应用于 OpenHarmony 的合规工作。'],
    ],
    project: 'liscope-lens',
  },
  'tcn-malicious-traffic': {
    form: 7,
    zh: '利用时间卷积网络增强物联网设备的新型恶意流量检测',
    abstract:
      '研究以时间卷积网络为核心，结合应用层协议识别、特征提取与流量分类，识别物联网设备中的新型恶意流量。',
    sections: [
      [
        '研究方法',
        '检测流程把协议特征与时间序列分析结合起来，关注实际物联网流量环境中的分类效率与准确率。',
      ],
      ['研究方向', '这是早期网络安全研究的一部分，后续工作进一步关注软件供应链安全。'],
    ],
  },
  'solidity-vulnerability-survey': {
    form: 4,
    zh: '以太坊 Solidity 智能合约漏洞检测方法综述',
    abstract:
      '本文梳理以太坊 Solidity 智能合约的代表性漏洞，以及符号执行、模糊测试、形式化验证、污点分析与机器学习等检测方法。',
    sections: [
      ['综述范围', '论文按漏洞类别和检测技术整理相关研究，比较不同分析方法的关注点。'],
      ['研究方向', '本文属于区块链安全和程序漏洞分析方向的综述工作。'],
    ],
  },
  iotguardeye: {
    form: 6,
    featuredName: 'IoTGuardEye',
    zh: '一种面向物联网服务的 Web 攻击检测方法',
    abstract:
      'IoTGuardEye 研究物联网服务所面临的 Web 攻击，关注传统 Web 安全分析难以充分覆盖的物联网部署特点。',
    sections: [
      ['研究方法', '这项工作聚焦联网设备的服务层威胁，研究在物联网服务环境中识别 Web 攻击的方法。'],
      ['文献信息', '题名与作者顺序采用个人简历中的记录。完整出版信息以期刊原文为准。'],
    ],
  },
  'blockchain-medical-data-abuse': {
    form: 5,
    zh: '基于区块链的医疗数据滥用监控平台设计与实现',
    abstract:
      '论文设计了基于区块链的医疗数据滥用监控平台，研究如何追踪敏感医疗数据的使用过程并支持事后审计。',
    sections: [
      ['系统设计', '平台利用区块链的可追溯特性保留数据使用证据，支持医疗数据治理中的审计和滥用监控。'],
      ['研究方向', '这项研究连接了数据安全、区块链系统和之后的可信软件工程工作。'],
    ],
  },
};
export type ProjectNote = Translation & {
  partner: string;
  partnerZh: string;
  short: string;
  shortZh: string;
  related: string[];
  period: string;
};
export const projects: Record<string, ProjectNote> = {
  'liscope-lens': {
    form: 0,
    partner: 'OpenHarmony',
    partnerZh: 'OpenHarmony',
    short: 'LiScopeLens',
    shortZh: 'LiScopeLens',
    zh: 'LiScopeLens',
    period: 'Open source',
    abstract: '通过表示许可证条款的作用域，对大型开源生态中的许可冲突进行分析。',
    sections: [
      [
        '工具设计',
        'LiScopeLens 支持在真实代码库中检查许可证。它将许可条款的适用范围纳入分析，帮助识别许可要求之间的冲突。',
      ],
      ['开源应用', '工具在 OpenHarmony 主分支中发现并验证了多处许可冲突，支持了上游修复。'],
    ],
    related: ['liscope-lens', 'license-framework'],
  },
  'huawei-license-compatibility': {
    form: 3,
    partner: 'Huawei',
    partnerZh: '华为',
    short: 'License compatibility',
    shortZh: '开源许可证兼容性',
    zh: '开源许可证兼容性检测技术',
    period: '2024–2025',
    abstract: '与华为合作研究跨语言、多场景的开源许可证兼容性检测技术，并将成果转化为可部署的工业系统。',
    sections: [
      ['我的角色', '2024 年 12 月至 2025 年 12 月，担任项目学生负责人。'],
      ['成果转化', '项目完成了技术转移，将许可证兼容性的学术研究应用到工业环境。'],
      [
        '相关成果',
        '相关工作包括许可证兼容性验证框架的期刊论文，以及一项已获授权的跨语言多场景检测系统发明专利。',
      ],
    ],
    related: ['license-framework', 'license-compatibility-patent'],
  },
  'trustworthy-mixed-source-analysis': {
    form: 5,
    partner: 'National Key R&D Program',
    partnerZh: '国家重点研发计划',
    short: 'Mixed-source analysis',
    shortZh: '混源软件分析',
    zh: '可信混源软件组件分析',
    period: '2024–2027',
    abstract: '参与国家重点研发计划，合作研究可信混源软件组件分析的关键技术。',
    sections: [
      ['项目背景', '项目周期为 2024 年至 2027 年，属于国家重点研发计划，项目编号为 2024YFE0203800。'],
      [
        '研究方向',
        '项目面向不同来源的软件组件，研究可信分析方法，将开源合规与软件供应链研究拓展到更广泛的可信保障问题。',
      ],
    ],
    related: [],
  },
};
export type Work = CollectionEntry<'publications'> | CollectionEntry<'projects'>;
export function order(entries: Work[]) {
  const all = entries[0]?.collection === 'projects' ? projects : papers;
  const keys = Object.keys(all);
  return [...entries].sort((a, b) => {
    if ('year' in a.data && 'year' in b.data && Number(a.data.year) !== Number(b.data.year))
      return (Number(b.data.year) || 0) - (Number(a.data.year) || 0);
    return (keys.indexOf(a.id) + 1 || 999) - (keys.indexOf(b.id) + 1 || 999);
  });
}
export function info(work: Work): Translation {
  const table = work.collection === 'projects' ? projects : papers;
  return (
    table[work.id] ?? {
      form: 0,
      zh: 'name' in work.data ? work.data.name : work.data.title,
      abstract: 'summary' in work.data ? work.data.summary : work.data.abstract,
      sections: [],
    }
  );
}
export function url(work: Work) {
  return '/' + work.collection + '/' + work.id + '/';
}
export function titleOf(work: Work) {
  return 'name' in work.data ? work.data.name : work.data.title;
}
export const two = (i: number) => String(i).padStart(2, '0');

// Use phrase boundaries for large Chinese titles. Matching against the title
// keeps a changed translation readable even before the break hints are updated.
export const phrases = [
  ['面向开源软件', '许可证', '兼容性验证的', '综合框架'],
  ['基于', '标识符敏感图的', '物联网供应链', '精准漏洞检测'],
  ['一种', '跨语言', '多场景的', '开源许可证', '兼容性', '检测系统'],
  ['基于', '许可条款', '作用域表示的', '开源许可证', '冲突分析工具'],
  ['利用', '时间卷积网络', '增强', '物联网设备的', '新型', '恶意流量检测'],
  ['以太坊 ', 'Solidity ', '智能合约', '漏洞检测', '方法综述'],
  ['一种面向', '物联网服务的 ', 'Web ', '攻击检测方法'],
  ['基于区块链的', '医疗数据', '滥用监控平台', '设计与实现'],
  ['开源许可证', '兼容性', '检测技术'],
  ['可信', '混源软件', '组件分析'],
];
