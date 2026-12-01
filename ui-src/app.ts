import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

type Lang = "zh" | "en";

type DailyItem = {
  date: string;
  total: number;
  input: number;
  cache: number;
  output: number;
  net: number;
  calls: number;
  convs: number;
};

type MonthlyItem = {
  month: string;
  total: number;
  input: number;
  cache: number;
  output: number;
  net: number;
  calls: number;
  convs: number;
  activeDays: number;
};

type ModelItem = {
  name: string;
  total: number;
  input: number;
  cache: number;
  output: number;
  net: number;
  calls: number;
  pct: number;
};

type ConvItem = {
  id: string;
  shortId: string;
  title: string;
  isSubagent: boolean;
  archived?: boolean;
  source: string;
  model: string;
  currentCtx: number;
  refLimit: number;
  lastInput: number;
  lastCache: number;
  lastOutput: number;
  peakCtx: number;
  compacted: boolean;
  totalTokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  netTokens: number;
  stepCount: number;
  lastTs: string;
  lastDate: string;
  lastMonth: string;
  activeDates: string[];
  activeMonths: string[];
};

type DashboardPayload = {
  generatedAt: string;
  today: string;
  currentYear: number;
  availableYears: number[];
  summary: {
    totalTokens: number;
    inputTokens: number;
    cacheReadTokens: number;
    outputTokens: number;
    netTokens: number;
    conversationCount: number;
    mainConversationCount: number;
    archivedCount?: number;
    callCount: number;
    peakDay: DailyItem | null;
    peakContext: { tokens: number; convId: string; title: string } | null;
    todayTokens: number;
    todayNet: number;
    todayCalls: number;
    thisMonth: string;
    thisMonthTokens: number;
    thisMonthNet: number;
  };
  currentConv: ConvItem | null;
  daily: DailyItem[];
  monthly: MonthlyItem[];
  models: ModelItem[];
  conversations: ConvItem[];
  diagnostics?: {
    rootsFound: number;
    transcriptFilesFound: number;
    parsedLiveCount: number;
    schemaWarning: boolean;
  };
};

type ConvDetail = {
  id: string;
  shortId: string;
  title: string;
  archived?: boolean;
  model?: string;
  source?: string;
  stepCount?: number;
  currentCtx?: number;
  peakCtx?: number;
  compacted?: boolean;
  totalTokens?: number;
  inputTokens?: number;
  cacheReadTokens?: number;
  outputTokens?: number;
  netTokens?: number;
  topJumps: Array<{
    stepIndex: number;
    delta: number;
    ctxAfter: number;
    reasonTags?: string[];
    reason?: string;
  }>;
  ctxSeries: Array<{ step: number; ctx: number }>;
  daily?: Array<{ date: string; total: number }>;
  error?: string;
};

type HourlyBin = {
  hour: number;
  total: number;
  input: number;
  cache: number;
  output: number;
  net: number;
  calls: number;
  convs: number;
};

type DayDetail = {
  date: string;
  total: number;
  input: number;
  cache: number;
  output: number;
  net: number;
  calls: number;
  convs: number;
  activeHours: number;
  peakHour: HourlyBin | null;
  hourly: HourlyBin[];
};

type DropdownKind = "conv" | "year" | "month" | null;

const MODEL_COLORS = [
  "#2563EB",
  "#7C3AED",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#6366F1",
];

const WEEKDAYS: Record<Lang, string[]> = {
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

const MONTHS_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const I18N = {
  zh: {
    loading: "正在读取本地日志…",
    overview: "总览",
    details: "详情",
    refreshTitle: "刷新数据",
    langToggle: "EN",
    langTitle: "Switch to English",
    updatedPrefix: "上次统计时间",
    currentContext: "当前上下文",
    noSessions: "暂无会话",
    switchSessionTitle: "切换查看会话上下文",
    totalConsumed: "累计总消耗",
    today: "今日",
    thisMonth: "本月",
    peakDay: "单日消耗峰值",
    noRecord: "暂无记录",
    singleDaySuffix: "单日",
    tokenActivity: "Token 活动",
    modeDaily: "每天",
    modeMonthly: "按月",
    modeCumulative: "累计总量",
    heatmapFooter: "总消耗量（输入+缓存+输出）· 悬停看数值，点击看单日分时分布",
    activityScale: "活动强度",
    less: "少",
    more: "多",
    hourlyTitleSuffix: "分时消耗",
    hourlyTotal: "总计",
    hourlyPeak: "峰值",
    sessionsUnit: "会话",
    callsUnit: "次调用",
    barStyle: "柱状",
    lineStyle: "曲线",
    closeDayPanel: "收起单日统计",
    loadingHourly: "正在统计单日分时分布…",
    noHourlyData: "当日暂无分时记录",
    monthlyFooter: (y: number, tot: string) => `${y}年累计 ${tot} · 悬停各月查看拆分明细`,
    noDailyData: "暂无每日活动数据",
    cumFooter: (d: string, tot: string) => `截至 ${d} 累计 ${tot} · 悬停节点看明细`,
    modelShare: "模型使用占比",
    modelSub: (calls: string, mainCount: number) => `共 ${calls} 次调用 · ${mainCount} 个主会话`,
    noModelData: "暂无模型统计数据",
    activeSessions: "当前会话",
    allSessions: "全部会话",
    monthlySummary: "月度汇总",
    allMonths: "全部月份",
    archived: "已归档",
    subagents: "子代理",
    emptyFiltered: "当前筛选条件下没有会话记录",
    turns: "轮",
    peakHistory: "历史峰值",
    currentCtxCol: "当前上下文",
    totalCol: "总消耗量",
    peakCtx: "峰值上下文",
    compactedTag: " (曾压缩)",
    newInput: "新增输入",
    cacheRead: "缓存读取",
    output: "模型输出",
    archivedNotice: "原始对话日志已清理，已保留全部汇总与分时统计。",
    loadingDetail: "正在分析上下文变化…",
    ctxCurve: (peak: string) => `上下文增长曲线（峰值 ${peak}）`,
    topJumps: (n: number) => `上下文增幅 Top ${n}`,
    noMonthlyData: "暂无月度统计数据",
    colMonth: "月份",
    colTotal: "总消耗量",
    colNet: "净消耗(输入+输出)",
    colActiveDays: "活跃天数",
    colSessions: "会话数",
    colCalls: "调用次数",
    daysUnit: "天",
    ttCachedInput: (cache: string, inp: string) => `缓存上下文 ${cache} + 本轮输入 ${inp}`,
    ttSessionPeak: (peak: string, compacted: boolean, model: string) =>
      `本会话峰值 ${peak}${compacted ? " · 曾压缩" : ""} · ${model}`,
    ttAllTotalTitle: "本机全部累计总消耗",
    ttBreakdown: (inp: string, cache: string, out: string) =>
      `输入 ${inp} · 缓存 ${cache} · 输出 ${out}`,
    ttNetAndConvs: (net: string, convs: number) => `净消耗(输入+输出) ${net} · 共 ${convs} 个会话`,
    ttPeakDayTitle: (d: string) => `单日最高消耗 · ${d}`,
    ttPeakDayRow: (convs: number, calls: string, net: string) =>
      `当日 ${convs} 个会话 · ${calls} 次调用 · 净消耗 ${net}`,
    ttPeakCtxRow: (tok: string, title: string) => `历史单会话上下文峰值：${tok}（${title}）`,
    ttDayClickHint: (convs: number, calls: string) =>
      `${convs} 个会话 · ${calls} 次调用 · 点击看分时分布`,
    ttNoDayData: "无 Token 消耗记录",
    ttNoHourData: "该时段无消耗",
    ttMonthStats: (days: number, convs: number, calls: string) =>
      `活跃 ${days} 天 · ${convs} 个会话 · ${calls} 次调用`,
    ttNoMonthData: "本月无记录",
    ttCumTitle: (d: string) => `截至 ${d}`,
    ttCumVal: (v: string) => `累计 ${v}`,
    ttCumDayAdd: (v: string) => `当日新增 ${v}`,
    ttModelRow: (calls: string, net: string) => `${calls} 次调用 · 净消耗 ${net}`,
    reasonInit: "首轮系统提示+上下文初始化",
    reasonUser: "用户消息",
    reasonSystem: "系统通知",
    reasonTool: "工具: ",
    reasonOther: "对话/工具结果",
    schemaWarn: (n: number) =>
      `检测到 ${n} 个本地日志文件，但未解析到 Token 字段（Antigravity 日志格式可能已变更，欢迎提 Issue 反馈）。`,
  },
  en: {
    loading: "Reading local logs…",
    overview: "Overview",
    details: "Details",
    refreshTitle: "Refresh stats",
    langToggle: "中",
    langTitle: "切换到中文",
    updatedPrefix: "Updated at",
    currentContext: "Current Context",
    noSessions: "No sessions",
    switchSessionTitle: "Switch conversation context",
    totalConsumed: "Total Tokens",
    today: "Today",
    thisMonth: "Month",
    peakDay: "Peak Day",
    noRecord: "No records",
    singleDaySuffix: "",
    tokenActivity: "Token Activity",
    modeDaily: "Daily",
    modeMonthly: "Monthly",
    modeCumulative: "Cumulative",
    heatmapFooter: "Total tokens (input + cache + output) · Hover for values, click for hourly breakdown",
    activityScale: "Activity intensity",
    less: "Less",
    more: "More",
    hourlyTitleSuffix: "Hourly",
    hourlyTotal: "Total",
    hourlyPeak: "Peak",
    sessionsUnit: "sessions",
    callsUnit: "calls",
    barStyle: "Bar",
    lineStyle: "Line",
    closeDayPanel: "Close hourly breakdown",
    loadingHourly: "Loading hourly distribution…",
    noHourlyData: "No hourly data for this date",
    monthlyFooter: (y: number, tot: string) => `${y} total ${tot} · Hover each month for breakdown`,
    noDailyData: "No daily activity yet",
    cumFooter: (d: string, tot: string) => `Cumulative ${tot} through ${d} · Hover points for details`,
    modelShare: "Model Breakdown",
    modelSub: (calls: string, mainCount: number) => `${calls} calls · ${mainCount} main sessions`,
    noModelData: "No model statistics yet",
    activeSessions: "Active Sessions",
    allSessions: "All Sessions",
    monthlySummary: "Monthly",
    allMonths: "All Months",
    archived: "Archived",
    subagents: "Subagents",
    emptyFiltered: "No conversations match the current filter",
    turns: "turns",
    peakHistory: "Peak Ctx",
    currentCtxCol: "Context",
    totalCol: "Total",
    peakCtx: "Peak Context",
    compactedTag: " (compacted)",
    newInput: "New Input",
    cacheRead: "Cache Read",
    output: "Output",
    archivedNotice: "Original log was deleted; totals and hourly stats remain archived.",
    loadingDetail: "Analyzing context growth…",
    ctxCurve: (peak: string) => `Context Growth (Peak ${peak})`,
    topJumps: (n: number) => `Top ${n} Context Jumps`,
    noMonthlyData: "No monthly data yet",
    colMonth: "Month",
    colTotal: "Total Tokens",
    colNet: "Net (In+Out)",
    colActiveDays: "Active Days",
    colSessions: "Sessions",
    colCalls: "Calls",
    daysUnit: "d",
    ttCachedInput: (cache: string, inp: string) => `Cached ${cache} + New Input ${inp}`,
    ttSessionPeak: (peak: string, compacted: boolean, model: string) =>
      `Session peak ${peak}${compacted ? " · compacted" : ""} · ${model}`,
    ttAllTotalTitle: "All-Time Local Total",
    ttBreakdown: (inp: string, cache: string, out: string) =>
      `In ${inp} · Cache ${cache} · Out ${out}`,
    ttNetAndConvs: (net: string, convs: number) => `Net (In+Out) ${net} · ${convs} sessions`,
    ttPeakDayTitle: (d: string) => `Peak Day · ${d}`,
    ttPeakDayRow: (convs: number, calls: string, net: string) =>
      `${convs} sessions · ${calls} calls · Net ${net}`,
    ttPeakCtxRow: (tok: string, title: string) => `Highest session context: ${tok} (${title})`,
    ttDayClickHint: (convs: number, calls: string) =>
      `${convs} sessions · ${calls} calls · Click for hourly view`,
    ttNoDayData: "No token activity",
    ttNoHourData: "No activity in this hour",
    ttMonthStats: (days: number, convs: number, calls: string) =>
      `${days} active days · ${convs} sessions · ${calls} calls`,
    ttNoMonthData: "No activity this month",
    ttCumTitle: (d: string) => `Through ${d}`,
    ttCumVal: (v: string) => `Cumulative ${v}`,
    ttCumDayAdd: (v: string) => `Added that day: ${v}`,
    ttModelRow: (calls: string, net: string) => `${calls} calls · Net ${net}`,
    reasonInit: "Initial system prompt & context setup",
    reasonUser: "User message",
    reasonSystem: "System notification",
    reasonTool: "Tool: ",
    reasonOther: "Turn / tool output",
    schemaWarn: (n: number) =>
      `Found ${n} local transcript files, but no token fields matched (Antigravity's log format may have changed — please open an issue).`,
  },
} as const;

function detectInitialLang(locale?: string): Lang {
  const raw = (locale || navigator.language || "en").toLowerCase();
  return raw.startsWith("zh") ? "zh" : "en";
}

// Application state
const state = {
  lang: detectInitialLang() as Lang,
  langManual: false,
  data: null as DashboardPayload | null,
  tab: "overview" as "overview" | "details",
  activityMode: "daily" as "daily" | "monthly" | "cumulative",
  detailSubTab: "convs" as "convs" | "months",
  selectedYear: new Date().getFullYear(),
  selectedConvId: null as string | null,
  selectedDay: null as string | null,
  dayChartStyle: "bar" as "bar" | "line",
  dayDetails: new Map<string, DayDetail>(),
  loadingDay: null as string | null,
  filterMonth: "" as string,
  showArchived: false,
  showSubagents: false,
  expandedConvId: null as string | null,
  convDetails: new Map<string, ConvDetail>(),
  loadingDetailId: null as string | null,
  refreshing: false,
  hasScrolledHeatmap: false,
  openDropdown: null as DropdownKind,
};

function t() {
  return I18N[state.lang];
}

function stripZeros(s: string): string {
  return s.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
}

// Adaptive token formatting: 万/亿 in Chinese, K/M/B in English
function fmtTok(n: number): string {
  const sign = n < 0 ? "-" : "";
  const v = Math.abs(Math.round(n || 0));
  if (state.lang === "zh") {
    if (v >= 100_000_000) {
      const val = v / 100_000_000;
      const raw = val >= 10 ? val.toFixed(1) : val.toFixed(2);
      return `${sign}${stripZeros(raw)}亿`;
    }
    if (v >= 10_000) {
      const val = v / 10_000;
      if (val >= 1000) return `${sign}${Math.round(val).toLocaleString("zh-CN")}万`;
      if (val >= 100) return `${sign}${Math.round(val)}万`;
      return `${sign}${stripZeros(val.toFixed(1))}万`;
    }
    return `${sign}${v.toLocaleString("zh-CN")}`;
  } else {
    if (v >= 1_000_000_000) return `${sign}${stripZeros((v / 1_000_000_000).toFixed(2))}B`;
    if (v >= 1_000_000) {
      const val = v / 1_000_000;
      return `${sign}${stripZeros((val >= 100 ? val.toFixed(1) : val.toFixed(2)))}M`;
    }
    if (v >= 1_000) return `${sign}${stripZeros((v / 1_000).toFixed(1))}K`;
    return `${sign}${v.toLocaleString("en-US")}`;
  }
}

function fmtExact(n: number): string {
  return Math.round(n || 0).toLocaleString(state.lang === "zh" ? "zh-CN" : "en-US");
}

function fmtPct(num: number, den: number): string {
  if (!den || den <= 0) return "0.0%";
  return `${((num / den) * 100).toFixed(1)}%`;
}

function fmtYear(y: number): string {
  return state.lang === "zh" ? `${y}年` : String(y);
}

function fmtMonthLabel(mNum: number): string {
  return state.lang === "zh" ? `${mNum}月` : MONTHS_SHORT_EN[mNum - 1] || String(mNum);
}

function fmtDateFull(iso: string): string {
  if (!iso || iso.length < 10) return iso || "-";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const wd = WEEKDAYS[state.lang][dt.getDay()] || "";
  if (state.lang === "zh") return `${y}年${m}月${d}日 ${wd}`;
  return `${MONTHS_SHORT_EN[(m || 1) - 1]} ${d}, ${y} · ${wd}`;
}

function fmtDateShort(iso: string): string {
  if (!iso || iso.length < 10) return iso || "-";
  const [, m, d] = iso.split("-").map(Number);
  if (state.lang === "zh") return `${m}月${d}日`;
  return `${MONTHS_SHORT_EN[(m || 1) - 1]} ${d}`;
}

function fmtMonthFull(ym: string): string {
  if (!ym || ym.length < 7) return ym || "-";
  const [y, m] = ym.split("-").map(Number);
  if (state.lang === "zh") return `${y}年${m}月`;
  return `${MONTHS_SHORT_EN[(m || 1) - 1]} ${y}`;
}

function fmtHourTick(h: number): string {
  const hh = String(h).padStart(2, "0");
  return state.lang === "zh" ? `${hh}时` : `${hh}h`;
}

function formatJumpReason(j: { reasonTags?: string[]; reason?: string }): string {
  if (j.reasonTags && j.reasonTags.length) {
    const tr = t();
    return j.reasonTags
      .map((tag) => {
        if (tag === "init") return tr.reasonInit;
        if (tag === "user") return tr.reasonUser;
        if (tag === "system") return tr.reasonSystem;
        if (tag.startsWith("tool:")) return tr.reasonTool + tag.slice(5);
        return tr.reasonOther;
      })
      .join(" → ");
  }
  return j.reason || t().reasonOther;
}

function escapeHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getHealthLevel(ctx: number, limit: number): "good" | "warn" | "high" {
  const ratio = limit > 0 ? ctx / limit : 0;
  if (ratio >= 0.65 || ctx >= 550_000) return "high";
  if (ratio >= 0.35 || ctx >= 280_000) return "warn";
  return "good";
}

function caretSvg(): string {
  return `<svg class="dd-caret" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 6.2 8 10l3.8-3.8"/></svg>`;
}

// Tooltip helpers
const tooltipEl = document.getElementById("tooltip") as HTMLDivElement;
const ddPortalEl = document.getElementById("dd-portal") as HTMLDivElement;

function showTooltip(html: string, clientX: number, clientY: number) {
  if (state.openDropdown) return;
  tooltipEl.innerHTML = html;
  tooltipEl.classList.add("visible");
  positionTooltip(clientX, clientY);
}

function positionTooltip(clientX: number, clientY: number) {
  const pad = 12;
  const rect = tooltipEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = clientX + 14;
  let top = clientY - rect.height - 12;

  if (left + rect.width + pad > vw) left = clientX - rect.width - 14;
  if (left < pad) left = pad;
  if (top < pad) top = clientY + 16;
  if (top + rect.height + pad > vh) top = Math.max(pad, vh - rect.height - pad);
  tooltipEl.style.left = `${left}px`;
  tooltipEl.style.top = `${top}px`;
}

function hideTooltip() {
  tooltipEl.classList.remove("visible");
}

function closeDropdown() {
  if (state.openDropdown !== null) {
    state.openDropdown = null;
    ddPortalEl.innerHTML = "";
    document.querySelectorAll<HTMLButtonElement>(".dd-trigger").forEach((b) => {
      b.setAttribute("aria-expanded", "false");
    });
  }
}

function openCustomDropdown(
  kind: DropdownKind,
  anchorEl: HTMLElement,
  itemsHtml: string,
  compact: boolean,
  onSelect: (val: string) => void
) {
  hideTooltip();
  if (state.openDropdown === kind) {
    closeDropdown();
    return;
  }
  closeDropdown();
  state.openDropdown = kind;
  anchorEl.setAttribute("aria-expanded", "true");

  ddPortalEl.innerHTML = `<div class="dd-menu ${compact ? "compact" : ""}" id="active-dd-menu" role="listbox">${itemsHtml}</div>`;
  const menu = document.getElementById("active-dd-menu") as HTMLDivElement;
  const rect = anchorEl.getBoundingClientRect();
  const mRect = menu.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 10;

  let left = rect.right - mRect.width;
  if (left < pad) left = rect.left;
  if (left + mRect.width + pad > vw) left = Math.max(pad, vw - mRect.width - pad);

  let top = rect.bottom + 6;
  if (top + mRect.height + pad > vh && rect.top - mRect.height - 6 > pad) {
    top = rect.top - mRect.height - 6;
  }

  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  menu.querySelectorAll<HTMLButtonElement>(".dd-item").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const val = btn.dataset.val ?? "";
      closeDropdown();
      onSelect(val);
    };
  });
}

// Close open popover when clicking outside or pressing Escape
window.addEventListener("click", (e) => {
  if (!state.openDropdown) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest(".dd-trigger") || target?.closest("#active-dd-menu")) return;
  closeDropdown();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.openDropdown) {
    closeDropdown();
  }
});

window.addEventListener("resize", () => {
  if (state.openDropdown) closeDropdown();
});

function getHeatLevel(val: number, maxVal: number): number {
  if (!val || val <= 0 || maxVal <= 0) return 0;
  const ratio = Math.sqrt(val / maxVal);
  if (ratio <= 0.22) return 1;
  if (ratio <= 0.42) return 2;
  if (ratio <= 0.65) return 3;
  if (ratio <= 0.85) return 4;
  return 5;
}

function buildYearCalendar(year: number, dailyMap: Map<string, DailyItem>) {
  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);
  const start = new Date(jan1);
  start.setDate(jan1.getDate() - jan1.getDay());
  const end = new Date(dec31);
  end.setDate(dec31.getDate() + (6 - dec31.getDay()));

  type Cell = { date: string; inYear: boolean; item: DailyItem | null; month: number };
  const weeks: Cell[][] = [];
  const monthCols: Array<{ month: number; col: number }> = [];
  const seenMonths = new Set<number>();

  let cur = new Date(start);
  let colIdx = 0;
  while (cur <= end) {
    const week: Cell[] = [];
    for (let dow = 0; dow < 7; dow++) {
      const y = cur.getFullYear();
      const m = cur.getMonth() + 1;
      const d = cur.getDate();
      const inYear = y === year;
      const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      if (inYear && d <= 7 && !seenMonths.has(m)) {
        seenMonths.add(m);
        monthCols.push({ month: m, col: colIdx });
      }
      week.push({ date: iso, inYear, item: inYear ? dailyMap.get(iso) || null : null, month: m });
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(week);
    colIdx++;
  }
  return { weeks, monthCols };
}

function getSelectedConv(data: DashboardPayload): ConvItem | null {
  if (state.selectedConvId) {
    const found = data.conversations.find((c) => c.id === state.selectedConvId);
    if (found) return found;
  }
  return data.currentConv || data.conversations[0] || null;
}

function render() {
  closeDropdown();
  const prevScroller = document.getElementById("heatmap-scroll");
  const prevScrollLeft = prevScroller ? prevScroller.scrollLeft : null;
  const root = document.getElementById("app") as HTMLDivElement;
  const data = state.data;
  const tr = t();

  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";

  if (!data) {
    root.innerHTML = `
      <div class="loading-shell">
        <div class="spinner"></div>
        <span>${tr.loading}</span>
      </div>
    `;
    return;
  }

  const timeShort = data.generatedAt ? data.generatedAt.slice(11, 16) : "";
  const curConv = getSelectedConv(data);

  root.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="topbar-left">
          <div class="seg-tabs" role="tablist">
            <button class="seg-btn ${state.tab === "overview" ? "active" : ""}" data-tab="overview">${tr.overview}</button>
            <button class="seg-btn ${state.tab === "details" ? "active" : ""}" data-tab="details">${tr.details}</button>
          </div>
        </div>
        <div class="topbar-right">
          <span class="meta-time" title="${tr.updatedPrefix} ${escapeHtml(data.generatedAt)}">${escapeHtml(timeShort)}</span>
          <button class="lang-btn" id="btn-lang" title="${tr.langTitle}">${tr.langToggle}</button>
          <button class="icon-btn ${state.refreshing ? "spinning" : ""}" id="btn-refresh" title="${tr.refreshTitle}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
              <polyline points="21 3 21 9 15 9"/>
            </svg>
          </button>
        </div>
      </header>

      <main class="content">
        ${
          data.diagnostics?.schemaWarning
            ? `<div class="diag-banner">${tr.schemaWarn(data.diagnostics.transcriptFilesFound)}</div>`
            : ""
        }
        ${state.tab === "overview" ? renderOverview(data, curConv) : renderDetails(data)}
      </main>
    </div>
  `;

  bindEvents(data);

  if (state.tab === "overview" && state.activityMode === "daily") {
    const scroller = document.getElementById("heatmap-scroll");
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 4) {
      if (!state.hasScrolledHeatmap) {
        scroller.scrollLeft = scroller.scrollWidth;
        state.hasScrolledHeatmap = true;
      } else if (prevScrollLeft !== null) {
        scroller.scrollLeft = prevScrollLeft;
      }
    }
  }
}

function renderOverview(data: DashboardPayload, curConv: ConvItem | null): string {
  const tr = t();
  const s = data.summary;
  const ctxVal = curConv ? curConv.currentCtx : 0;
  const ctxLimit = curConv ? curConv.refLimit : 1_000_000;
  const ctxPct = ctxLimit > 0 ? Math.min(100, (ctxVal / ctxLimit) * 100) : 0;
  const health = getHealthLevel(ctxVal, ctxLimit);

  const liveMainConvs = data.conversations.filter((c) => !c.isSubagent && !c.archived);
  const mainConvs = liveMainConvs.length
    ? liveMainConvs
    : data.conversations.filter((c) => !c.isSubagent);
  const convOptions = (mainConvs.length ? mainConvs : data.conversations).slice(0, 15);

  const peakDay = s.peakDay;
  const peakDayText = peakDay ? fmtTok(peakDay.total) : "0";
  const peakDaySub = peakDay
    ? `${fmtDateShort(peakDay.date)}${tr.singleDaySuffix}`
    : tr.noRecord;

  return `
    <section class="kpi-strip">
      <div class="kpi-cell kpi-ctx" id="kpi-ctx-card">
        <div class="kpi-top-row">
          <div class="kpi-value-group">
            <span class="kpi-value">${fmtTok(ctxVal)}</span>
            <span class="kpi-unit">/ ${fmtTok(ctxLimit)}</span>
          </div>
          <span class="status-pill status-${health}">
            <span class="dot"></span>${ctxPct.toFixed(1)}%
          </span>
        </div>
        <div class="ctx-bar-track">
          <div class="ctx-bar-fill status-${health}" style="width: ${Math.max(ctxPct, ctxVal > 0 ? 1.5 : 0)}%"></div>
        </div>
        <div class="kpi-sub-row">
          <span class="kpi-label">${tr.currentContext}</span>
          ${
            convOptions.length > 0 && curConv
              ? `<div class="dropdown">
                  <button class="dd-trigger" id="conv-dd-trigger" type="button" aria-expanded="false" title="${tr.switchSessionTitle}">
                    <span class="dd-label">${escapeHtml(curConv.title)}</span>
                    ${caretSvg()}
                  </button>
                </div>`
              : `<span class="kpi-hint">${tr.noSessions}</span>`
          }
        </div>
      </div>

      <div class="kpi-divider"></div>

      <div class="kpi-cell kpi-center" id="kpi-total-card">
        <div class="kpi-value">${fmtTok(s.totalTokens)}</div>
        <div class="kpi-label">${tr.totalConsumed}</div>
        <div class="kpi-hint">${tr.today} ${fmtTok(s.todayTokens)} · ${tr.thisMonth} ${fmtTok(s.thisMonthTokens)}</div>
      </div>

      <div class="kpi-divider"></div>

      <div class="kpi-cell kpi-center" id="kpi-peak-card">
        <div class="kpi-value">${peakDayText}</div>
        <div class="kpi-label">${tr.peakDay}</div>
        <div class="kpi-hint">${escapeHtml(peakDaySub)}</div>
      </div>
    </section>

    <section class="card activity-card">
      <div class="card-header">
        <div class="card-title-group">
          <h2 class="card-title">${tr.tokenActivity}</h2>
          ${
            data.availableYears.length > 1
              ? `<div class="dropdown">
                  <button class="dd-trigger dd-bordered" id="year-dd-trigger" type="button" aria-expanded="false">
                    <span class="dd-label">${fmtYear(state.selectedYear)}</span>
                    ${caretSvg()}
                  </button>
                </div>`
              : `<span class="year-badge">${fmtYear(state.selectedYear)}</span>`
          }
        </div>
        <div class="mode-links" role="tablist">
          <button class="mode-link ${state.activityMode === "daily" ? "active" : ""}" data-mode="daily">${tr.modeDaily}</button>
          <button class="mode-link ${state.activityMode === "monthly" ? "active" : ""}" data-mode="monthly">${tr.modeMonthly}</button>
          <button class="mode-link ${state.activityMode === "cumulative" ? "active" : ""}" data-mode="cumulative">${tr.modeCumulative}</button>
        </div>
      </div>

      <div class="activity-body">
        ${
          state.activityMode === "daily"
            ? renderHeatmap(data)
            : state.activityMode === "monthly"
            ? renderMonthlyChart(data)
            : renderCumulativeChart(data)
        }
      </div>
    </section>

    <section class="card model-card">
      <div class="card-header compact">
        <h2 class="card-title">${tr.modelShare}</h2>
        <span class="card-sub">${tr.modelSub(fmtExact(s.callCount), s.mainConversationCount)}</span>
      </div>
      ${renderModels(data.models)}
    </section>
  `;
}

function renderHeatmap(data: DashboardPayload): string {
  const tr = t();
  const dailyMap = new Map<string, DailyItem>();
  let maxVal = 0;
  for (const d of data.daily) {
    dailyMap.set(d.date, d);
    if (d.date.startsWith(String(state.selectedYear)) && d.total > maxVal) {
      maxVal = d.total;
    }
  }
  if (maxVal === 0) {
    for (const d of data.daily) {
      if (d.total > maxVal) maxVal = d.total;
    }
  }

  const { weeks, monthCols } = buildYearCalendar(state.selectedYear, dailyMap);
  const cellSize = 11;
  const gap = 3.5;
  const step = cellSize + gap;
  const width = weeks.length * step - gap + 4;
  const gridHeight = 7 * step - gap + 4;
  const svgHeight = gridHeight + 22;

  const rects: string[] = [];
  weeks.forEach((week, col) => {
    week.forEach((cell, row) => {
      if (!cell.inYear) return;
      const x = 2 + col * step;
      const y = 2 + row * step;
      const val = cell.item ? cell.item.total : 0;
      const lv = getHeatLevel(val, maxVal);
      const isToday = cell.date === data.today;
      const isSelected = cell.date === state.selectedDay;
      rects.push(
        `<rect class="hm-cell lv-${lv}${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}${val > 0 ? " clickable" : ""}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellSize}" height="${cellSize}" rx="3.5" ry="3.5" data-date="${cell.date}" />`
      );
    });
  });

  const labels = monthCols
    .map(
      (mc) =>
        `<text class="hm-month-label" x="${(2 + mc.col * step).toFixed(1)}" y="${(gridHeight + 16).toFixed(1)}">${fmtMonthLabel(mc.month)}</text>`
    )
    .join("");

  return `
    <div class="heatmap-scroll" id="heatmap-scroll">
      <svg class="heatmap-svg" viewBox="0 0 ${width.toFixed(1)} ${svgHeight.toFixed(1)}" width="${width.toFixed(1)}" height="${svgHeight.toFixed(1)}">
        ${rects.join("")}
        ${labels}
      </svg>
    </div>
    <div class="heatmap-footer">
      <span class="footer-note">${tr.heatmapFooter}</span>
      <div class="heat-legend" title="${tr.activityScale}">
        <span>${tr.less}</span>
        <span class="lg-dot lv-0"></span>
        <span class="lg-dot lv-1"></span>
        <span class="lg-dot lv-2"></span>
        <span class="lg-dot lv-3"></span>
        <span class="lg-dot lv-4"></span>
        <span class="lg-dot lv-5"></span>
        <span>${tr.more}</span>
      </div>
    </div>
    ${state.selectedDay ? renderDayPanel(state.selectedDay, dailyMap.get(state.selectedDay) || null) : ""}
  `;
}

function renderDayPanel(dateStr: string, fallbackDay: DailyItem | null): string {
  const tr = t();
  const detail = state.dayDetails.get(dateStr);
  const loading = state.loadingDay === dateStr && !detail;
  const totalVal = detail ? detail.total : fallbackDay ? fallbackDay.total : 0;
  const peakText =
    detail && detail.peakHour
      ? `${tr.hourlyPeak} ${String(detail.peakHour.hour).padStart(2, "0")}:00 (${fmtTok(detail.peakHour.total)})`
      : "";
  const callsVal = detail ? detail.calls : fallbackDay ? fallbackDay.calls : 0;
  const convsVal = detail ? detail.convs : fallbackDay ? fallbackDay.convs : 0;

  let bodyHtml = "";
  if (loading) {
    bodyHtml = `<div class="day-loading">${tr.loadingHourly}</div>`;
  } else if (!detail || detail.total === 0) {
    bodyHtml = `<div class="day-loading">${tr.noHourlyData}</div>`;
  } else if (state.dayChartStyle === "bar") {
    bodyHtml = renderHourlyBars(detail);
  } else {
    bodyHtml = renderHourlyLine(detail);
  }

  return `
    <div class="day-panel">
      <div class="day-panel-head">
        <div class="day-panel-title-wrap">
          <span class="day-panel-title">${fmtDateFull(dateStr)} · ${tr.hourlyTitleSuffix}</span>
          <span class="day-panel-meta">${tr.hourlyTotal} <strong>${fmtTok(totalVal)}</strong>${peakText ? ` · ${peakText}` : ""} · ${convsVal} ${tr.sessionsUnit} · ${fmtExact(callsVal)} ${tr.callsUnit}</span>
        </div>
        <div class="day-panel-actions">
          <div class="mini-seg">
            <button class="mini-seg-btn ${state.dayChartStyle === "bar" ? "active" : ""}" data-day-style="bar">${tr.barStyle}</button>
            <button class="mini-seg-btn ${state.dayChartStyle === "line" ? "active" : ""}" data-day-style="line">${tr.lineStyle}</button>
          </div>
          <button class="day-close-btn" id="close-day-panel" title="${tr.closeDayPanel}">×</button>
        </div>
      </div>
      ${bodyHtml}
    </div>
  `;
}

function renderHourlyBars(detail: DayDetail): string {
  const maxVal = Math.max(...detail.hourly.map((h) => h.total), 1);
  const peakH = detail.peakHour ? detail.peakHour.hour : -1;
  const showTicks = new Set([0, 4, 8, 12, 16, 20, 23]);

  return `
    <div class="hourly-bars">
      ${detail.hourly
        .map((h) => {
          const pct = h.total > 0 ? Math.max(8, Math.round((h.total / maxVal) * 100)) : 0;
          const isPeak = h.hour === peakH && h.total > 0;
          const tick = showTicks.has(h.hour) ? fmtHourTick(h.hour) : "";
          return `
            <div class="hbar-col ${h.total > 0 ? "has-data" : ""}" data-hour="${h.hour}">
              <div class="hbar-track">
                <div class="hbar-fill ${isPeak ? "is-peak" : ""}" style="height: ${pct}%"></div>
              </div>
              <div class="hbar-label">${tick}</div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderHourlyLine(detail: DayDetail): string {
  const W = 680;
  const H = 112;
  const padL = 12;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(...detail.hourly.map((h) => h.total), 1);

  const pts = detail.hourly.map((h, i) => {
    const x = padL + (i / 23) * plotW;
    const y = padT + plotH - (h.total / maxVal) * plotH;
    return { ...h, x, y };
  });

  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${pts[23].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
  const ticks = [0, 4, 8, 12, 16, 20, 23];

  return `
    <div class="hourly-line-wrap">
      <svg class="hourly-line-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="dayLineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2563EB" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#2563EB" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" class="axis-line" />
        <path d="${areaPath}" fill="url(#dayLineGrad)" />
        <path d="${linePath}" fill="none" stroke="#2563EB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        ${pts
          .map(
            (p) => `
          ${p.total > 0 ? `<circle class="cum-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" />` : ""}
          <circle class="cum-hit hline-hit" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="12" data-hour="${p.hour}" />
        `
          )
          .join("")}
        ${ticks
          .map((tk) => {
            const p = pts[tk];
            const anchor = tk === 0 ? "start" : tk === 23 ? "end" : "middle";
            return `<text class="hm-month-label" x="${p.x.toFixed(1)}" y="${H - 4}" text-anchor="${anchor}">${fmtHourTick(tk)}</text>`;
          })
          .join("")}
      </svg>
    </div>
  `;
}

function renderMonthlyChart(data: DashboardPayload): string {
  const tr = t();
  const monthMap = new Map<string, MonthlyItem>();
  for (const m of data.monthly) monthMap.set(m.month, m);

  const months = Array.from({ length: 12 }, (_, idx) => {
    const mNum = idx + 1;
    const key = `${state.selectedYear}-${String(mNum).padStart(2, "0")}`;
    return { key, label: fmtMonthLabel(mNum), item: monthMap.get(key) || null };
  });

  const maxVal = Math.max(...months.map((m) => (m.item ? m.item.total : 0)), 1);
  const yearTotal = months.reduce((acc, m) => acc + (m.item ? m.item.total : 0), 0);

  return `
    <div class="monthly-bars">
      ${months
        .map((m) => {
          const val = m.item ? m.item.total : 0;
          const pct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 0;
          const isCurrent = m.key === data.summary.thisMonth;
          return `
            <div class="mbar-col ${val > 0 ? "has-data" : ""}" data-month="${m.key}">
              <div class="mbar-top-val">${val > 0 ? fmtTok(val) : ""}</div>
              <div class="mbar-track">
                <div class="mbar-fill ${isCurrent ? "is-current" : ""}" style="height: ${pct}%"></div>
              </div>
              <div class="mbar-label ${isCurrent ? "is-current" : ""}">${m.label}</div>
            </div>
          `;
        })
        .join("")}
    </div>
    <div class="heatmap-footer">
      <span class="footer-note">${tr.monthlyFooter(state.selectedYear, fmtTok(yearTotal))}</span>
    </div>
  `;
}

function renderCumulativeChart(data: DashboardPayload): string {
  const tr = t();
  const filtered = data.daily.filter((d) => d.date.startsWith(String(state.selectedYear)));
  const points = filtered.length ? filtered : data.daily;

  if (!points.length) {
    return `<div class="empty-box">${tr.noDailyData}</div>`;
  }

  let running = 0;
  const series = points.map((d) => {
    running += d.total;
    return { date: d.date, dayTotal: d.total, cum: running };
  });

  const W = 680;
  const H = 148;
  const padL = 10;
  const padR = 10;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxCum = series[series.length - 1].cum || 1;

  const coords = series.map((pt, i) => {
    const x =
      series.length === 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW;
    const y = padT + plotH - (pt.cum / maxCum) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const labelIndices =
    coords.length <= 5
      ? coords.map((_, i) => i)
      : [0, Math.floor((coords.length - 1) / 2), coords.length - 1];

  return `
    <div class="cum-wrap">
      <svg class="cum-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2563EB" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#2563EB" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" class="axis-line" />
        ${coords.length > 1 ? `<path d="${areaPath}" fill="url(#cumGrad)" />` : ""}
        ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />` : ""}
        ${coords
          .map(
            (c, i) => `
          <circle class="cum-dot" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" data-cum-idx="${i}" />
          <circle class="cum-hit" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="14" data-cum-idx="${i}" />
        `
          )
          .join("")}
        ${labelIndices
          .map((idx) => {
            const c = coords[idx];
            const anchor = idx === 0 ? "start" : idx === coords.length - 1 ? "end" : "middle";
            return `<text class="hm-month-label" x="${c.x.toFixed(1)}" y="${H - 6}" text-anchor="${anchor}">${fmtDateShort(c.date)}</text>`;
          })
          .join("")}
      </svg>
    </div>
    <div class="heatmap-footer">
      <span class="footer-note">${tr.cumFooter(fmtDateShort(series[series.length - 1].date), fmtTok(maxCum))}</span>
    </div>
  `;
}

function renderModels(models: ModelItem[]): string {
  const tr = t();
  if (!models.length) {
    return `<div class="empty-box">${tr.noModelData}</div>`;
  }
  return `
    <div class="model-bar">
      ${models
        .map((m, i) => {
          const color = MODEL_COLORS[i % MODEL_COLORS.length];
          const w = Math.max(m.pct, 0.8);
          return `<div class="model-seg" data-model-idx="${i}" style="width:${w}%; background:${color};"></div>`;
        })
        .join("")}
    </div>
    <div class="model-legend">
      ${models
        .map((m, i) => {
          const color = MODEL_COLORS[i % MODEL_COLORS.length];
          return `
            <div class="model-item" data-model-idx="${i}">
              <span class="model-dot" style="background:${color}"></span>
              <span class="model-name">${escapeHtml(m.name)}</span>
              <span class="model-pct">${m.pct.toFixed(1)}%</span>
              <span class="model-val">${fmtTok(m.total)}</span>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderDetails(data: DashboardPayload): string {
  const tr = t();
  const months = [...data.monthly].sort((a, b) => b.month.localeCompare(a.month));

  const archivedCount = data.conversations.filter(
    (c) => c.archived && (state.showSubagents || !c.isSubagent)
  ).length;

  let list = data.conversations;
  if (!state.showArchived) list = list.filter((c) => !c.archived);
  if (!state.showSubagents) list = list.filter((c) => !c.isSubagent);
  if (state.filterMonth) {
    list = list.filter(
      (c) =>
        c.lastMonth === state.filterMonth ||
        (c.activeMonths && c.activeMonths.includes(state.filterMonth))
    );
  }

  const convTabLabel = state.showArchived ? tr.allSessions : tr.activeSessions;
  const archivedLabel = archivedCount > 0 ? `${tr.archived} (${archivedCount})` : tr.archived;
  const monthLabel = state.filterMonth ? fmtMonthFull(state.filterMonth) : tr.allMonths;

  return `
    <section class="card details-card">
      <div class="details-toolbar">
        <div class="sub-tabs">
          <button class="sub-tab ${state.detailSubTab === "convs" ? "active" : ""}" data-subtab="convs">${convTabLabel} (${list.length})</button>
          <button class="sub-tab ${state.detailSubTab === "months" ? "active" : ""}" data-subtab="months">${tr.monthlySummary} (${months.length})</button>
        </div>

        ${
          state.detailSubTab === "convs"
            ? `
          <div class="filter-controls">
            <div class="dropdown">
              <button class="dd-trigger dd-bordered" id="month-dd-trigger" type="button" aria-expanded="false">
                <span class="dd-label">${escapeHtml(monthLabel)}</span>
                ${caretSvg()}
              </button>
            </div>
            <button class="pill-toggle ${state.showArchived ? "active" : ""}" id="toggle-archived" type="button">${archivedLabel}</button>
            <button class="pill-toggle ${state.showSubagents ? "active" : ""}" id="toggle-subagents" type="button">${tr.subagents}</button>
          </div>
        `
            : ""
        }
      </div>

      ${state.detailSubTab === "convs" ? renderConvList(list) : renderMonthlyTable(months)}
    </section>
  `;
}

function renderConvList(list: ConvItem[]): string {
  const tr = t();
  if (!list.length) {
    return `<div class="empty-box">${tr.emptyFiltered}</div>`;
  }
  return `
    <div class="conv-list">
      ${list
        .map((c) => {
          const isExpanded = state.expandedConvId === c.id;
          const pct = c.refLimit > 0 ? (c.currentCtx / c.refLimit) * 100 : 0;
          const health = getHealthLevel(c.currentCtx, c.refLimit);
          return `
            <div class="conv-row ${isExpanded ? "expanded" : ""} ${c.archived ? "is-archived" : ""}">
              <div class="conv-row-head" data-conv-id="${escapeHtml(c.id)}">
                <div class="conv-main">
                  <div class="conv-title-line">
                    <span class="conv-title">${escapeHtml(c.title)}</span>
                    ${c.isSubagent ? `<span class="tag tag-sub">Sub</span>` : ""}
                    ${c.archived ? `<span class="tag">${tr.archived}</span>` : ""}
                    <span class="tag">${escapeHtml(c.source)}</span>
                  </div>
                  <div class="conv-meta">
                    <span>${escapeHtml(c.lastTs.slice(5) || "-")}</span>
                    <span>·</span>
                    <span>${escapeHtml(c.model)}</span>
                    <span>·</span>
                    <span>${c.stepCount} ${tr.turns}</span>
                  </div>
                </div>
                <div class="conv-stats">
                  <div class="conv-stat-col">
                    ${
                      c.archived
                        ? `<span class="conv-stat-val muted-val">${fmtTok(c.peakCtx)}</span>
                           <span class="conv-stat-lbl">${tr.peakHistory}</span>`
                        : `<span class="conv-stat-val status-text-${health}">${fmtTok(c.currentCtx)}</span>
                           <span class="conv-stat-lbl">${tr.currentCtxCol} ${pct.toFixed(1)}%</span>`
                    }
                  </div>
                  <div class="conv-stat-col">
                    <span class="conv-stat-val">${fmtTok(c.totalTokens)}</span>
                    <span class="conv-stat-lbl">${tr.totalCol}</span>
                  </div>
                  <span class="chevron">${isExpanded ? "▾" : "▸"}</span>
                </div>
              </div>
              ${isExpanded ? renderConvDrawer(c) : ""}
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderConvDrawer(c: ConvItem): string {
  const tr = t();
  const detail = state.convDetails.get(c.id);
  const loading = state.loadingDetailId === c.id && !detail;
  const hitRate = fmtPct(c.cacheReadTokens, c.inputTokens + c.cacheReadTokens);

  let extraHtml = "";
  if (c.archived) {
    extraHtml = `<div class="drawer-loading">${tr.archivedNotice}</div>`;
  } else if (loading) {
    extraHtml = `<div class="drawer-loading">${tr.loadingDetail}</div>`;
  } else if (detail && !detail.error) {
    const spark = renderSparkline(detail.ctxSeries);
    const jumps = detail.topJumps.length
      ? `
        <div class="jumps-block">
          <div class="drawer-section-title">${tr.topJumps(Math.min(5, detail.topJumps.length))}</div>
          <div class="jumps-list">
            ${detail.topJumps
              .slice(0, 5)
              .map(
                (j) => `
              <div class="jump-row">
                <span class="jump-step">#${j.stepIndex}</span>
                <span class="jump-reason">${escapeHtml(formatJumpReason(j))}</span>
                <span class="jump-delta">+${fmtTok(j.delta)}</span>
                <span class="jump-after">${fmtTok(j.ctxAfter)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
      : "";
    extraHtml = `${spark}${jumps}`;
  }

  return `
    <div class="conv-drawer">
      <div class="drawer-kpis">
        <div class="dkpi">
          <span class="dkpi-lbl">${tr.peakCtx}</span>
          <span class="dkpi-val">${fmtTok(c.peakCtx)}${c.compacted ? tr.compactedTag : ""}</span>
        </div>
        <div class="dkpi">
          <span class="dkpi-lbl">${tr.newInput}</span>
          <span class="dkpi-val">${fmtTok(c.inputTokens)}</span>
        </div>
        <div class="dkpi">
          <span class="dkpi-lbl">${tr.cacheRead}</span>
          <span class="dkpi-val">${fmtTok(c.cacheReadTokens)} (${hitRate})</span>
        </div>
        <div class="dkpi">
          <span class="dkpi-lbl">${tr.output}</span>
          <span class="dkpi-val">${fmtTok(c.outputTokens)}</span>
        </div>
      </div>
      ${extraHtml}
    </div>
  `;
}

function renderSparkline(series: Array<{ step: number; ctx: number }>): string {
  if (!series || series.length < 2) return "";
  const W = 420;
  const H = 56;
  const pad = 6;
  const maxV = Math.max(...series.map((p) => p.ctx), 1);
  const pts = series.map((p, i) => {
    const x = pad + (i / (series.length - 1)) * (W - pad * 2);
    const y = pad + (1 - p.ctx / maxV) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `
    <div class="spark-block">
      <div class="drawer-section-title">${t().ctxCurve(fmtTok(maxV))}</div>
      <svg class="spark-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <polyline fill="none" stroke="#2563EB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(" ")}" />
      </svg>
    </div>
  `;
}

function renderMonthlyTable(months: MonthlyItem[]): string {
  const tr = t();
  if (!months.length) {
    return `<div class="empty-box">${tr.noMonthlyData}</div>`;
  }
  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>${tr.colMonth}</th>
            <th class="num">${tr.colTotal}</th>
            <th class="num">${tr.colNet}</th>
            <th class="num">${tr.colActiveDays}</th>
            <th class="num">${tr.colSessions}</th>
            <th class="num">${tr.colCalls}</th>
          </tr>
        </thead>
        <tbody>
          ${months
            .map(
              (m) => `
            <tr class="month-row-click" data-jump-month="${m.month}">
              <td><strong>${fmtMonthFull(m.month)}</strong></td>
              <td class="num"><strong>${fmtTok(m.total)}</strong></td>
              <td class="num">${fmtTok(m.net)}</td>
              <td class="num">${m.activeDays} ${tr.daysUnit}</td>
              <td class="num">${m.convs}</td>
              <td class="num">${fmtExact(m.calls)}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function bindEvents(data: DashboardPayload) {
  const tr = t();

  // Top tabs
  document.querySelectorAll<HTMLButtonElement>(".seg-btn").forEach((btn) => {
    btn.onclick = () => {
      const tb = btn.dataset.tab as "overview" | "details";
      if (tb && tb !== state.tab) {
        hideTooltip();
        state.tab = tb;
        render();
      }
    };
  });

  // Language switcher
  const langBtn = document.getElementById("btn-lang");
  if (langBtn) {
    langBtn.onclick = () => {
      hideTooltip();
      state.langManual = true;
      state.lang = state.lang === "zh" ? "en" : "zh";
      render();
    };
  }

  // Refresh button
  const refreshBtn = document.getElementById("btn-refresh");
  if (refreshBtn) refreshBtn.onclick = () => doRefresh();

  // Activity mode switcher
  document.querySelectorAll<HTMLButtonElement>(".mode-link").forEach((btn) => {
    btn.onclick = () => {
      const m = btn.dataset.mode as "daily" | "monthly" | "cumulative";
      if (m && m !== state.activityMode) {
        hideTooltip();
        state.activityMode = m;
        if (m === "daily") state.hasScrolledHeatmap = false;
        render();
      }
    };
  });

  // Custom conversation switcher dropdown
  const convBtn = document.getElementById("conv-dd-trigger");
  if (convBtn) {
    const liveMainConvs = data.conversations.filter((c) => !c.isSubagent && !c.archived);
    const mainConvs = liveMainConvs.length
      ? liveMainConvs
      : data.conversations.filter((c) => !c.isSubagent);
    const convOptions = (mainConvs.length ? mainConvs : data.conversations).slice(0, 15);
    const curConv = getSelectedConv(data);

    convBtn.onclick = (e) => {
      e.stopPropagation();
      const itemsHtml = convOptions
        .map((c) => {
          const isSel = curConv && c.id === curConv.id;
          const hl = getHealthLevel(c.currentCtx, c.refLimit);
          return `
            <button class="dd-item ${isSel ? "selected" : ""}" data-val="${escapeHtml(c.id)}" type="button">
              <span class="dd-item-main">
                <span class="dd-dot status-${hl}"></span>
                <span class="dd-item-title">${escapeHtml(c.title)}</span>
              </span>
              <span class="dd-item-meta">${fmtTok(c.currentCtx)}</span>
            </button>
          `;
        })
        .join("");

      openCustomDropdown("conv", convBtn, itemsHtml, false, (val) => {
        state.selectedConvId = val;
        render();
      });
    };
  }

  // Custom year dropdown
  const yearBtn = document.getElementById("year-dd-trigger");
  if (yearBtn) {
    yearBtn.onclick = (e) => {
      e.stopPropagation();
      const itemsHtml = data.availableYears
        .map(
          (y) => `
          <button class="dd-item ${y === state.selectedYear ? "selected" : ""}" data-val="${y}" type="button">
            <span class="dd-item-title">${fmtYear(y)}</span>
            ${y === state.selectedYear ? `<span class="dd-item-meta">✓</span>` : ""}
          </button>
        `
        )
        .join("");
      openCustomDropdown("year", yearBtn, itemsHtml, true, (val) => {
        state.selectedYear = Number(val);
        state.hasScrolledHeatmap = false;
        render();
      });
    };
  }

  // Custom month filter dropdown in Details
  const monthBtn = document.getElementById("month-dd-trigger");
  if (monthBtn) {
    const months = [...data.monthly].sort((a, b) => b.month.localeCompare(a.month));
    monthBtn.onclick = (e) => {
      e.stopPropagation();
      const itemsHtml = [
        `<button class="dd-item ${state.filterMonth === "" ? "selected" : ""}" data-val="" type="button">
          <span class="dd-item-title">${tr.allMonths}</span>
          ${state.filterMonth === "" ? `<span class="dd-item-meta">✓</span>` : ""}
        </button>`,
        ...months.map(
          (m) => `
          <button class="dd-item ${state.filterMonth === m.month ? "selected" : ""}" data-val="${m.month}" type="button">
            <span class="dd-item-title">${fmtMonthFull(m.month)}</span>
            <span class="dd-item-meta">${fmtTok(m.total)}</span>
          </button>
        `
        ),
      ].join("");
      openCustomDropdown("month", monthBtn, itemsHtml, false, (val) => {
        state.filterMonth = val;
        render();
      });
    };
  }

  // KPI hover tooltips
  const curConv = getSelectedConv(data);
  const kpiCtx = document.getElementById("kpi-ctx-card");
  if (kpiCtx && curConv) {
    kpiCtx.onmouseenter = (e) => {
      if ((e.target as HTMLElement)?.closest(".dd-trigger")) return;
      showTooltip(
        `<div class="tt-title">${escapeHtml(curConv.title)}</div>
         <div class="tt-val">${fmtTok(curConv.currentCtx)} <span class="tt-sub">(${fmtExact(curConv.currentCtx)})</span></div>
         <div class="tt-row">${tr.ttCachedInput(fmtTok(curConv.lastCache), fmtTok(curConv.lastInput))}</div>
         <div class="tt-row">${tr.ttSessionPeak(fmtTok(curConv.peakCtx), curConv.compacted, escapeHtml(curConv.model))}</div>`,
        e.clientX,
        e.clientY
      );
    };
    kpiCtx.onmousemove = (e) => {
      if ((e.target as HTMLElement)?.closest(".dd-trigger")) {
        hideTooltip();
        return;
      }
      positionTooltip(e.clientX, e.clientY);
    };
    kpiCtx.onmouseleave = hideTooltip;
  }

  const kpiTotal = document.getElementById("kpi-total-card");
  if (kpiTotal) {
    const s = data.summary;
    kpiTotal.onmouseenter = (e) =>
      showTooltip(
        `<div class="tt-title">${tr.ttAllTotalTitle}</div>
         <div class="tt-val">${fmtTok(s.totalTokens)} <span class="tt-sub">(${fmtExact(s.totalTokens)})</span></div>
         <div class="tt-row">${tr.ttBreakdown(fmtTok(s.inputTokens), fmtTok(s.cacheReadTokens), fmtTok(s.outputTokens))}</div>
         <div class="tt-row">${tr.ttNetAndConvs(fmtTok(s.netTokens), s.conversationCount)}</div>`,
        e.clientX,
        e.clientY
      );
    kpiTotal.onmousemove = (e) => positionTooltip(e.clientX, e.clientY);
    kpiTotal.onmouseleave = hideTooltip;
  }

  const kpiPeak = document.getElementById("kpi-peak-card");
  if (kpiPeak && data.summary.peakDay) {
    const pd = data.summary.peakDay;
    const pc = data.summary.peakContext;
    kpiPeak.onmouseenter = (e) =>
      showTooltip(
        `<div class="tt-title">${tr.ttPeakDayTitle(fmtDateFull(pd.date))}</div>
         <div class="tt-val">${fmtTok(pd.total)} <span class="tt-sub">(${fmtExact(pd.total)})</span></div>
         <div class="tt-row">${tr.ttPeakDayRow(pd.convs, fmtExact(pd.calls), fmtTok(pd.net))}</div>
         ${pc ? `<div class="tt-row">${tr.ttPeakCtxRow(fmtTok(pc.tokens), escapeHtml(pc.title))}</div>` : ""}`,
        e.clientX,
        e.clientY
      );
    kpiPeak.onmousemove = (e) => positionTooltip(e.clientX, e.clientY);
    kpiPeak.onmouseleave = hideTooltip;
  }

  // Heatmap cell interactions
  const dailyMap = new Map<string, DailyItem>();
  for (const d of data.daily) dailyMap.set(d.date, d);

  document.querySelectorAll<SVGRectElement>(".hm-cell").forEach((el) => {
    const date = el.dataset.date || "";
    const item = dailyMap.get(date);
    el.onmouseenter = (e) => {
      if (item && item.total > 0) {
        showTooltip(
          `<div class="tt-title">${fmtDateFull(date)}</div>
           <div class="tt-val">${fmtTok(item.total)} <span class="tt-sub">(${fmtExact(item.total)})</span></div>
           <div class="tt-row">${tr.ttBreakdown(fmtTok(item.input), fmtTok(item.cache), fmtTok(item.output))}</div>
           <div class="tt-row">${tr.ttDayClickHint(item.convs, fmtExact(item.calls))}</div>`,
          e.clientX,
          e.clientY
        );
      } else {
        showTooltip(
          `<div class="tt-title">${fmtDateFull(date)}</div><div class="tt-row">${tr.ttNoDayData}</div>`,
          e.clientX,
          e.clientY
        );
      }
    };
    el.onmousemove = (e) => positionTooltip(e.clientX, e.clientY);
    el.onmouseleave = hideTooltip;
    if (item && item.total > 0) {
      el.onclick = () => {
        hideTooltip();
        if (state.selectedDay === date) {
          state.selectedDay = null;
          render();
          return;
        }
        state.selectedDay = date;
        render();
        if (!state.dayDetails.has(date)) loadDayDetail(date);
      };
    }
  });

  // Inline single-day hourly panel controls & tooltips
  const closeDayBtn = document.getElementById("close-day-panel");
  if (closeDayBtn) {
    closeDayBtn.onclick = () => {
      hideTooltip();
      state.selectedDay = null;
      render();
    };
  }

  document.querySelectorAll<HTMLButtonElement>("[data-day-style]").forEach((btn) => {
    btn.onclick = () => {
      const style = btn.dataset.dayStyle as "bar" | "line";
      if (style && style !== state.dayChartStyle) {
        hideTooltip();
        state.dayChartStyle = style;
        render();
      }
    };
  });

  if (state.selectedDay) {
    const dayDetail = state.dayDetails.get(state.selectedDay);
    if (dayDetail) {
      const bindHourHover = (el: Element) => {
        const hIdx = Number((el as HTMLElement).dataset.hour);
        const bin = dayDetail.hourly[hIdx];
        if (!bin) return;
        const nextH = (bin.hour + 1) % 24;
        const rangeStr = `${String(bin.hour).padStart(2, "0")}:00 – ${String(nextH).padStart(2, "0")}:00`;
        (el as HTMLElement).onmouseenter = (e: MouseEvent) => {
          if (bin.total > 0) {
            showTooltip(
              `<div class="tt-title">${fmtDateShort(dayDetail.date)} ${rangeStr}</div>
               <div class="tt-val">${fmtTok(bin.total)} <span class="tt-sub">(${fmtExact(bin.total)})</span></div>
               <div class="tt-row">${tr.ttBreakdown(fmtTok(bin.input), fmtTok(bin.cache), fmtTok(bin.output))}</div>
               <div class="tt-row">${bin.convs} ${tr.sessionsUnit} · ${fmtExact(bin.calls)} ${tr.callsUnit}</div>`,
              e.clientX,
              e.clientY
            );
          } else {
            showTooltip(
              `<div class="tt-title">${fmtDateShort(dayDetail.date)} ${rangeStr}</div><div class="tt-row">${tr.ttNoHourData}</div>`,
              e.clientX,
              e.clientY
            );
          }
        };
        (el as HTMLElement).onmousemove = (e: MouseEvent) => positionTooltip(e.clientX, e.clientY);
        (el as HTMLElement).onmouseleave = hideTooltip;
      };
      document.querySelectorAll(".hbar-col").forEach(bindHourHover);
      document.querySelectorAll(".hline-hit").forEach(bindHourHover);
    }
  }

  // Monthly bar tooltips
  const monthMap = new Map<string, MonthlyItem>();
  for (const m of data.monthly) monthMap.set(m.month, m);

  document.querySelectorAll<HTMLElement>(".mbar-col").forEach((col) => {
    const ym = col.dataset.month || "";
    const item = monthMap.get(ym);
    col.onmouseenter = (e) => {
      if (item && item.total > 0) {
        showTooltip(
          `<div class="tt-title">${fmtMonthFull(ym)}</div>
           <div class="tt-val">${fmtTok(item.total)} <span class="tt-sub">(${fmtExact(item.total)})</span></div>
           <div class="tt-row">${tr.ttBreakdown(fmtTok(item.input), fmtTok(item.cache), fmtTok(item.output))}</div>
           <div class="tt-row">${tr.ttMonthStats(item.activeDays, item.convs, fmtExact(item.calls))}</div>`,
          e.clientX,
          e.clientY
        );
      } else {
        showTooltip(
          `<div class="tt-title">${fmtMonthFull(ym)}</div><div class="tt-row">${tr.ttNoMonthData}</div>`,
          e.clientX,
          e.clientY
        );
      }
    };
    col.onmousemove = (e) => positionTooltip(e.clientX, e.clientY);
    col.onmouseleave = hideTooltip;
  });

  // Cumulative chart tooltips
  const cumPoints = data.daily.filter((d) => d.date.startsWith(String(state.selectedYear)));
  const cumBase = cumPoints.length ? cumPoints : data.daily;
  let running = 0;
  const cumSeries = cumBase.map((d) => {
    running += d.total;
    return { date: d.date, dayTotal: d.total, cum: running };
  });

  document.querySelectorAll<SVGCircleElement>(".cum-hit").forEach((el) => {
    const idx = Number(el.dataset.cumIdx);
    const pt = cumSeries[idx];
    if (!pt) return;
    el.onmouseenter = (e) =>
      showTooltip(
        `<div class="tt-title">${tr.ttCumTitle(fmtDateFull(pt.date))}</div>
         <div class="tt-val">${tr.ttCumVal(fmtTok(pt.cum))} <span class="tt-sub">(${fmtExact(pt.cum)})</span></div>
         <div class="tt-row">${tr.ttCumDayAdd(fmtTok(pt.dayTotal))}</div>`,
        e.clientX,
        e.clientY
      );
    el.onmousemove = (e) => positionTooltip(e.clientX, e.clientY);
    el.onmouseleave = hideTooltip;
  });

  // Model bar & legend tooltips
  document.querySelectorAll<HTMLElement>("[data-model-idx]").forEach((el) => {
    const idx = Number(el.dataset.modelIdx);
    const m = data.models[idx];
    if (!m) return;
    el.onmouseenter = (e) =>
      showTooltip(
        `<div class="tt-title">${escapeHtml(m.name)}</div>
         <div class="tt-val">${fmtTok(m.total)} · ${m.pct.toFixed(1)}%</div>
         <div class="tt-row">${tr.ttBreakdown(fmtTok(m.input), fmtTok(m.cache), fmtTok(m.output))}</div>
         <div class="tt-row">${tr.ttModelRow(fmtExact(m.calls), fmtTok(m.net))}</div>`,
        e.clientX,
        e.clientY
      );
    el.onmousemove = (e) => positionTooltip(e.clientX, e.clientY);
    el.onmouseleave = hideTooltip;
  });

  // Details sub-tabs & pill toggles
  document.querySelectorAll<HTMLButtonElement>(".sub-tab").forEach((btn) => {
    btn.onclick = () => {
      state.detailSubTab = btn.dataset.subtab as "convs" | "months";
      render();
    };
  });

  const toggleArchived = document.getElementById("toggle-archived");
  if (toggleArchived) {
    toggleArchived.onclick = () => {
      state.showArchived = !state.showArchived;
      render();
    };
  }

  const toggleSub = document.getElementById("toggle-subagents");
  if (toggleSub) {
    toggleSub.onclick = () => {
      state.showSubagents = !state.showSubagents;
      render();
    };
  }

  document.querySelectorAll<HTMLElement>(".month-row-click").forEach((row) => {
    row.onclick = () => {
      state.filterMonth = row.dataset.jumpMonth || "";
      state.detailSubTab = "convs";
      render();
    };
  });

  document.querySelectorAll<HTMLElement>(".conv-row-head").forEach((head) => {
    head.onclick = () => {
      const cid = head.dataset.convId || "";
      if (!cid) return;
      if (state.expandedConvId === cid) {
        state.expandedConvId = null;
        render();
        return;
      }
      state.expandedConvId = cid;
      render();
      const targetConv = data.conversations.find((x) => x.id === cid);
      if (!targetConv?.archived && !state.convDetails.has(cid)) {
        loadConvDetail(cid);
      }
    };
  });
}

// MCP App SDK setup
const app = new App({ name: "antigravity-token-stats", version: "1.0.0" }, {});
const AUTO_REFRESH_MS = 15_000;
let fallbackTimer: number | null = null;
let autoRefreshTimer: number | null = null;
let silentInFlight = false;
let lastPollAt = 0;

function payloadSignature(p: DashboardPayload): string {
  const s = p.summary;
  const cur = p.currentConv;
  return [
    s.totalTokens,
    s.callCount,
    s.conversationCount,
    s.archivedCount ?? 0,
    s.todayTokens,
    cur?.id ?? "",
    cur?.currentCtx ?? 0,
    cur?.stepCount ?? 0,
  ].join("|");
}

function applyThemeContext(ctx: any) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.setAttribute("data-theme", ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  if (!state.langManual && ctx.locale) {
    const detected = detectInitialLang(ctx.locale);
    if (detected !== state.lang) {
      state.lang = detected;
      render();
    }
  }
}

function ingestResult(result: any) {
  const payload = result?.structuredContent as DashboardPayload | undefined;
  if (!payload || !payload.summary) return;
  if (fallbackTimer !== null) {
    window.clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
  const firstLoad = state.data === null;
  state.data = payload;
  lastPollAt = Date.now();
  if (firstLoad) {
    state.selectedYear = payload.currentYear || new Date().getFullYear();
  }
  state.refreshing = false;
  render();
}

async function doRefresh(silent = false) {
  if (state.refreshing || silentInFlight) return;
  if (silent) {
    if (document.hidden || state.openDropdown !== null || !state.data) return;
    silentInFlight = true;
    try {
      const res = await app.callServerTool({
        name: "refresh_dashboard",
        arguments: state.selectedConvId ? { conv_id: state.selectedConvId } : {},
      });
      const payload = res?.structuredContent as DashboardPayload | undefined;
      lastPollAt = Date.now();
      if (!payload || !payload.summary) return;
      // Skip DOM re-render completely when nothing changed (zero flicker / zero tooltip disruption)
      if (state.data && payloadSignature(payload) === payloadSignature(state.data)) {
        const timeEl = document.querySelector(".meta-time") as HTMLElement | null;
        if (timeEl && payload.generatedAt) {
          timeEl.textContent = payload.generatedAt.slice(11, 16);
          timeEl.title = `${t().updatedPrefix} ${payload.generatedAt}`;
        }
        return;
      }
      state.convDetails.clear();
      state.dayDetails.clear();
      ingestResult(res);
      if (state.selectedDay) loadDayDetail(state.selectedDay);
    } catch {
      // ignore transient poll errors silently
    } finally {
      silentInFlight = false;
    }
    return;
  }

  state.refreshing = true;
  render();
  try {
    const res = await app.callServerTool({
      name: "refresh_dashboard",
      arguments: state.selectedConvId ? { conv_id: state.selectedConvId } : {},
    });
    state.convDetails.clear();
    state.dayDetails.clear();
    ingestResult(res);
    if (state.selectedDay) loadDayDetail(state.selectedDay);
  } catch {
    state.refreshing = false;
    render();
  }
}

function startAutoRefresh() {
  if (autoRefreshTimer !== null) return;
  autoRefreshTimer = window.setInterval(() => {
    doRefresh(true);
  }, AUTO_REFRESH_MS);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - lastPollAt > 5_000) {
      doRefresh(true);
    }
  });
}

async function loadDayDetail(dateStr: string) {
  state.loadingDay = dateStr;
  render();
  try {
    const res = await app.callServerTool({
      name: "get_day_detail",
      arguments: { date: dateStr },
    });
    const detail = res?.structuredContent as DayDetail | undefined;
    if (detail) state.dayDetails.set(dateStr, detail);
  } catch {
    // ignore transient error
  } finally {
    if (state.loadingDay === dateStr) state.loadingDay = null;
    render();
  }
}

async function loadConvDetail(convId: string) {
  state.loadingDetailId = convId;
  render();
  try {
    const res = await app.callServerTool({
      name: "get_conversation_detail",
      arguments: { conv_id: convId },
    });
    const detail = res?.structuredContent as ConvDetail | undefined;
    if (detail) state.convDetails.set(convId, detail);
  } catch {
    // ignore transient error
  } finally {
    if (state.loadingDetailId === convId) state.loadingDetailId = null;
    render();
  }
}

// Register handlers BEFORE connect() per MCP App lifecycle spec
app.ontoolinput = () => {
  if (!state.data) render();
};
app.ontoolresult = (result: any) => {
  ingestResult(result);
};
app.onhostcontextchanged = (ctx: any) => {
  applyThemeContext(ctx);
};

render();

(async () => {
  try {
    await app.connect();
    applyThemeContext(app.getHostContext());
    startAutoRefresh();
    fallbackTimer = window.setTimeout(() => {
      if (!state.data) doRefresh();
    }, 550);
  } catch {
    const mock = (window as any).__MOCK_DATA__;
    if (mock) {
      state.data = mock;
      render();
    }
  }
})();
