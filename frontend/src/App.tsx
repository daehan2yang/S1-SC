import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  ClipboardCheck,
  Cpu,
  Database,
  Gauge,
  LayoutDashboard,
  Mail,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Save,
  SearchCheck,
  Server,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FormEvent, KeyboardEvent, MouseEvent } from "react";
import { useEffect, useMemo, useState } from "react";

import { fetchModules } from "./api";
import type { PortalModule } from "./types";

type LoadState = "loading" | "ready" | "error";
type ThemeMode = "light" | "dark";
type KpiItem = {
  label: string;
  value: string;
  helper: string;
  trend: string;
};
type PlannedFeature = {
  label: string;
  description: string;
  status: string;
  icon: LucideIcon;
  slug: string;
};
type MonitoringItem = {
  id: number;
  moduleId: string;
  name: string;
  kind: string;
  status: string;
  lastSignal: string;
  monitoringOptions: MonitoringOptions;
  settings: MonitoringSettingsRow[];
};
type MonitoringOptions = {
  cycle: string;
  mode: string;
  alertRule: string;
  mailingEnabled: boolean;
  mailingRecipients: string;
};
type MonitoringSettingsRow = {
  id: number;
  model: string;
  eqp: string;
  parameter: string;
  period: string;
  legend: string;
};
type MonitoringSettingsField = Exclude<keyof MonitoringSettingsRow, "id">;
type AnalysisItem = {
  label: string;
  description: string;
  icon: LucideIcon;
};

const HOME_PATH = "/";
const APP_TITLE = "S1-SC";
const APP_SUBTITLE = "Lithography Operations System";
const KPI_MODULE_IDS = new Set(["fdc", "lafael"]);
const WAFER_DIES = Array.from({ length: 49 }, (_, index) => {
  const row = Math.floor(index / 7);
  const col = index % 7;
  const distanceFromCenter = Math.hypot(row - 3, col - 3);

  return {
    delay: `${index * 0.055}s`,
    isVisible: distanceFromCenter <= 3.25,
  };
});

const ICONS: Record<string, LucideIcon> = {
  activity: Activity,
  "clipboard-check": ClipboardCheck,
  gauge: Gauge,
  "layout-dashboard": LayoutDashboard,
};

function getIcon(icon: string): LucideIcon {
  return ICONS[icon] ?? LayoutDashboard;
}

const SETTINGS_COLUMNS: Array<{ field: MonitoringSettingsField; label: string; placeholder: string }> = [
  { field: "model", label: "MODEL", placeholder: "MODEL-A" },
  { field: "eqp", label: "EQP", placeholder: "EQP-01" },
  { field: "parameter", label: "PARAMETER", placeholder: "Overlay" },
  { field: "period", label: "PERIOD", placeholder: "Daily" },
  { field: "legend", label: "LEGEND", placeholder: "Mean" },
];
const MONITORING_CYCLES = ["5 min", "15 min", "30 min", "1 hour", "Shift", "Daily"];
const MONITORING_MODES = ["Realtime Trend", "SPC Rule", "Threshold Watch", "Focus Drift", "Manual Review"];
const ALERT_RULES = ["Warning + Critical", "Critical Only", "Trend Deviation", "No Alert"];

function createSettingsRow(
  id: number,
  values: Partial<Record<MonitoringSettingsField, string>> = {},
): MonitoringSettingsRow {
  return {
    id,
    model: values.model ?? "",
    eqp: values.eqp ?? "",
    parameter: values.parameter ?? "",
    period: values.period ?? "",
    legend: values.legend ?? "",
  };
}

function createMonitoringOptions(values: Partial<MonitoringOptions> = {}): MonitoringOptions {
  return {
    cycle: values.cycle ?? "15 min",
    mode: values.mode ?? "Realtime Trend",
    alertRule: values.alertRule ?? "Warning + Critical",
    mailingEnabled: values.mailingEnabled ?? false,
    mailingRecipients: values.mailingRecipients ?? "",
  };
}

function summarizeSettingsRows(rows: MonitoringSettingsRow[]) {
  const representativeRow = rows.find((row) => row.model || row.eqp || row.parameter);

  if (!representativeRow) {
    return "";
  }

  return [representativeRow.model, representativeRow.eqp, representativeRow.parameter].filter(Boolean).join(" / ");
}

function summarizeMonitoringOptions(options: MonitoringOptions) {
  return [options.cycle, options.mode, options.mailingEnabled ? "Mailing" : ""].filter(Boolean).join(" / ");
}

const KPI_ITEMS: KpiItem[] = [
  {
    label: "Scan Success",
    value: "98.6%",
    helper: "금일 스캔 성공률",
    trend: "+1.2%",
  },
  {
    label: "Pending Queue",
    value: "12",
    helper: "대기 중인 처리 건",
    trend: "-4",
  },
  {
    label: "Daily Volume",
    value: "1,248",
    helper: "오늘 처리된 이미지",
    trend: "+86",
  },
  {
    label: "Open Issues",
    value: "3",
    helper: "확인 필요한 항목",
    trend: "0",
  },
];

const PLANNED_FEATURES: PlannedFeature[] = [
  {
    label: "Monitoring",
    description: "스캔 상태, 처리 현황, 이상 신호를 실시간으로 확인하는 화면입니다.",
    status: "Planned",
    icon: BarChart3,
    slug: "monitoring",
  },
  {
    label: "Maling",
    description: "업무 알림과 결과 공유를 발송하고 이력을 확인하는 기능입니다.",
    status: "Planned",
    icon: Mail,
    slug: "maling",
  },
  {
    label: "Analize",
    description: "스캔 결과와 KPI 흐름을 분석해 개선 포인트를 확인하는 기능입니다.",
    status: "Planned",
    icon: SearchCheck,
    slug: "analize",
  },
];
const VISIBLE_FEATURES = PLANNED_FEATURES.filter((feature) => feature.slug !== "maling");

const INITIAL_MONITORING_ITEMS: MonitoringItem[] = [
  {
    id: 1,
    moduleId: "fdc",
    name: "Scanner Line A",
    kind: "Equipment",
    status: "Normal",
    lastSignal: "2 min ago",
    monitoringOptions: createMonitoringOptions({
      cycle: "15 min",
      mode: "SPC Rule",
      alertRule: "Warning + Critical",
      mailingEnabled: true,
      mailingRecipients: "fdc-team@s1.local",
    }),
    settings: [
      createSettingsRow(101, {
        model: "S1-PHOTO",
        eqp: "Scanner Line A",
        parameter: "Overlay",
        period: "Daily",
        legend: "Baseline",
      }),
    ],
  },
  {
    id: 2,
    moduleId: "fdc",
    name: "Photo Queue 01",
    kind: "Item",
    status: "Watch",
    lastSignal: "8 min ago",
    monitoringOptions: createMonitoringOptions({
      cycle: "30 min",
      mode: "Threshold Watch",
      alertRule: "Critical Only",
    }),
    settings: [createSettingsRow(201)],
  },
  {
    id: 3,
    moduleId: "lafael",
    name: "Focus Spot Tool",
    kind: "Equipment",
    status: "Normal",
    lastSignal: "5 min ago",
    monitoringOptions: createMonitoringOptions({
      cycle: "Shift",
      mode: "Focus Drift",
      alertRule: "Trend Deviation",
      mailingEnabled: true,
      mailingRecipients: "lafael-team@s1.local",
    }),
    settings: [
      createSettingsRow(301, {
        model: "LAFAEL",
        eqp: "Focus Spot Tool",
        parameter: "Focus Spot",
        period: "Shift",
        legend: "Focus",
      }),
    ],
  },
];

const FDC_ANALYSIS_ITEMS: AnalysisItem[] = [
  {
    label: "Statistical Analysis",
    description: "공정 분포, 이상치, 편차를 통계적으로 확인합니다.",
    icon: Database,
  },
  {
    label: "Trend Analysis",
    description: "시간 흐름에 따른 KPI 변화와 패턴을 추적합니다.",
    icon: TrendingUp,
  },
  {
    label: "Correlation",
    description: "설비, 조건, 결과 간 상관관계를 비교합니다.",
    icon: BarChart3,
  },
  {
    label: "Machine Learning",
    description: "예측 모델과 이상 탐지 모델을 적용할 수 있는 영역입니다.",
    icon: BrainCircuit,
  },
];

const LAFAEL_ANALYSIS_ITEMS: AnalysisItem[] = [
  {
    label: "Focus Spot Analysis",
    description: "이미지 내 focus spot 위치와 밀집도를 확인합니다.",
    icon: Target,
  },
  {
    label: "Defect Pattern",
    description: "반복되는 결함 패턴과 발생 조건을 분류합니다.",
    icon: SearchCheck,
  },
  {
    label: "Image Quality Trend",
    description: "촬영 품질과 판정 결과의 추세를 비교합니다.",
    icon: TrendingUp,
  },
];

export default function App() {
  const [modules, setModules] = useState<PortalModule[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    return window.localStorage.getItem("themeMode") === "dark" ? "dark" : "light";
  });

  const loadModules = async () => {
    setLoadState("loading");
    try {
      const loadedModules = await fetchModules();
      setModules(loadedModules);
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
  };

  useEffect(() => {
    void loadModules();
  }, []);

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    document.body.dataset.theme = themeMode;
    window.localStorage.setItem("themeMode", themeMode);
  }, [themeMode]);

  const activeModule = useMemo(() => {
    return modules.find((module) => currentPath === module.path || currentPath.startsWith(`${module.path}/`));
  }, [currentPath, modules]);

  const isHome = currentPath === HOME_PATH;
  const handleNavigate = (event: MouseEvent<HTMLAnchorElement>, path: string) => {
    event.preventDefault();
    window.history.pushState({}, "", path);
    setCurrentPath(path);
  };

  const showNotFound = loadState === "ready" && !isHome && !activeModule;
  const pageTitle = isHome ? APP_TITLE : activeModule?.label ?? "Not Found";
  const pageEyebrow = isHome ? "Home" : activeModule?.id ?? "Unknown";
  const isDarkMode = themeMode === "dark";
  const shellClassName = [
    "app-shell",
    isHome ? "app-shell--home" : "",
    !isHome && isSidebarCollapsed ? "app-shell--collapsed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClassName}>
      {!isHome && (
        <Sidebar
          activeModule={activeModule}
          isCollapsed={isSidebarCollapsed}
          loadState={loadState}
          modules={modules}
          onNavigate={handleNavigate}
          onToggle={() => setIsSidebarCollapsed((value) => !value)}
        />
      )}

      <main className="main-panel">
        <header className="topbar">
          <div>
            <p className="eyebrow">{pageEyebrow}</p>
            <h1>
              <a className="page-title-link" href={HOME_PATH} onClick={(event) => handleNavigate(event, HOME_PATH)}>
                {pageTitle}
              </a>
            </h1>
          </div>
          <div className="topbar-actions">
            <button
              aria-pressed={isDarkMode}
              className="theme-toggle"
              type="button"
              onClick={() => setThemeMode(isDarkMode ? "light" : "dark")}
            >
              {isDarkMode ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
              {isDarkMode ? "Light Mode" : "Dark Mode"}
            </button>
            <span className={`connection-pill connection-pill--${loadState}`}>
              <span aria-hidden="true" />
              {loadState === "ready" ? "Flask API" : loadState === "loading" ? "Loading" : "API Error"}
            </span>
          </div>
        </header>

        <section className="content-area">
          {loadState === "loading" && <LoadingState />}
          {loadState === "error" && <ErrorState onRetry={loadModules} />}
          {loadState === "ready" && isHome && <HomePage modules={modules} onNavigate={handleNavigate} />}
          {loadState === "ready" && activeModule && <ModulePage currentPath={currentPath} module={activeModule} />}
          {showNotFound && <NotFound modules={modules} onNavigate={handleNavigate} />}
        </section>
      </main>
    </div>
  );
}

function LoadingNav() {
  return (
    <>
      <span className="nav-skeleton" />
      <span className="nav-skeleton" />
      <span className="nav-skeleton" />
    </>
  );
}

function LogoMark({ className = "" }: { className?: string }) {
  const classNames = ["brand-mark", className].filter(Boolean).join(" ");

  return (
    <span className={classNames} aria-hidden="true">
      <svg viewBox="0 0 42 42" focusable="false">
        <rect className="logo-base" x="0" y="0" width="42" height="42" rx="8" />
        <circle className="logo-wafer" cx="21" cy="21" r="13" />
        <path className="logo-notch" d="M18 33h6l-3 4z" />
        <path className="logo-grid" d="M12 17h18M12 21h18M12 25h18M16 12v18M21 9v24M26 12v18" />
        <path className="logo-scan" d="M10 13h22" />
        <text className="logo-text" x="21" y="24" textAnchor="middle">
          SC
        </text>
      </svg>
    </span>
  );
}

function Sidebar({
  activeModule,
  isCollapsed,
  loadState,
  modules,
  onNavigate,
  onToggle,
}: {
  activeModule: PortalModule | undefined;
  isCollapsed: boolean;
  loadState: LoadState;
  modules: PortalModule[];
  onNavigate: (event: MouseEvent<HTMLAnchorElement>, path: string) => void;
  onToggle: () => void;
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <a className="brand" href={HOME_PATH} onClick={(event) => onNavigate(event, HOME_PATH)}>
          <LogoMark />
          <span className="brand-copy">
            <strong>{APP_TITLE}</strong>
            <small>{APP_SUBTITLE}</small>
          </span>
        </a>
        <button
          aria-label={isCollapsed ? "사이드바 펼치기" : "사이드바 접기"}
          className="sidebar-toggle"
          type="button"
          onClick={onToggle}
        >
          {isCollapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
        </button>
      </div>

      <nav className="module-nav" aria-label="업무 메뉴">
        {loadState === "loading" && <LoadingNav />}
        {loadState !== "loading" &&
          modules.map((module) => {
            const Icon = getIcon(module.icon);
            const isActive = activeModule?.id === module.id;

            return (
              <div className="module-group" key={module.id}>
                <a
                  aria-current={isActive ? "page" : undefined}
                  aria-label={isCollapsed ? module.label : undefined}
                  className="module-link"
                  href={module.path}
                  onClick={(event) => onNavigate(event, module.path)}
                >
                  <Icon aria-hidden="true" />
                  <span>{module.label}</span>
                </a>
                <div className="subfeature-list">
                  {VISIBLE_FEATURES.map((feature) => {
                    const FeatureIcon = feature.icon;
                    const path = `${module.path}/${feature.slug}`;

                    return (
                      <a
                        aria-label={`${module.label} ${feature.label}`}
                        className="subfeature-link"
                        href={path}
                        key={feature.slug}
                        onClick={(event) => onNavigate(event, path)}
                      >
                        <FeatureIcon aria-hidden="true" />
                        <span>{feature.label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            );
          })}
      </nav>

      <div className="sidebar-status">
        <Server aria-hidden="true" />
        <span>API</span>
        <strong>{loadState === "ready" ? "Connected" : loadState === "loading" ? "Loading" : "Offline"}</strong>
      </div>
    </aside>
  );
}

function LoadingState() {
  return (
    <div className="state-panel" role="status">
      <WaferExposureLoader />
      <h2>업무 탭을 불러오는 중입니다</h2>
      <p>현재 활성화된 메뉴를 확인하고 있습니다.</p>
    </div>
  );
}

function WaferExposureLoader() {
  return (
    <div className="wafer-loader" aria-hidden="true">
      <div className="wafer-die-grid">
        {WAFER_DIES.map((die, index) => (
          <span
            className={`wafer-die ${die.isVisible ? "" : "wafer-die--hidden"}`}
            key={index}
            style={{ animationDelay: die.delay }}
          />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="state-panel state-panel--error" role="alert">
      <AlertTriangle aria-hidden="true" />
      <h2>API 연결을 확인해주세요</h2>
      <p>백엔드 서버 상태 또는 접속 주소 확인이 필요합니다.</p>
      <button className="action-button" type="button" onClick={onRetry}>
        <RefreshCw aria-hidden="true" />
        다시 시도
      </button>
    </div>
  );
}

function HomePage({
  modules,
  onNavigate,
}: {
  modules: PortalModule[];
  onNavigate: (event: MouseEvent<HTMLAnchorElement>, path: string) => void;
}) {
  return (
    <div className="module-view">
      <section className="home-hero">
        <div className="home-title">
          <LogoMark className="home-logo" />
          <div className="home-title-copy">
            <p className="eyebrow">Dashboard</p>
            <h2>{APP_TITLE}</h2>
            <span>{APP_SUBTITLE}</span>
          </div>
        </div>
        <p>홈 화면 내용은 추후 구성 예정입니다.</p>
      </section>

      <section className="home-module-grid" aria-label="바로가기">
        {modules.map((module) => {
          const Icon = getIcon(module.icon);

          return (
            <article className="home-module-card" key={module.id}>
              <a className="home-module-main" href={module.path} onClick={(event) => onNavigate(event, module.path)}>
                <Icon aria-hidden="true" />
                <span className="panel-label">{module.id}</span>
                <h3>{module.label}</h3>
                <p>{module.description}</p>
              </a>
              <div className="home-feature-shortcuts" aria-label={`${module.label} 기능 바로가기`}>
                {VISIBLE_FEATURES.map((feature) => {
                  const FeatureIcon = feature.icon;
                  const path = `${module.path}/${feature.slug}`;

                  return (
                    <a
                      aria-label={`${module.label} ${feature.label}`}
                      className="home-feature-link"
                      href={path}
                      key={feature.slug}
                      onClick={(event) => onNavigate(event, path)}
                      title={feature.label}
                    >
                      <FeatureIcon aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function ModulePage({ currentPath, module }: { currentPath: string; module: PortalModule }) {
  const Icon = getIcon(module.icon);
  const hasKpiDashboard = KPI_MODULE_IDS.has(module.id);
  const activeFeature = getActiveFeature(currentPath, module);
  const isModuleMain = currentPath === module.path;

  return (
    <div className="module-view">
      <section className="module-intro">
        <div className="module-title">
          <span className="module-icon">
            <Icon aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow">{module.id}</p>
            <h2>{module.label}</h2>
          </div>
        </div>
        <p>{module.description}</p>
      </section>

      {activeFeature && activeFeature.slug !== "monitoring" && activeFeature.slug !== "analize" && (
        <section className="selected-feature" aria-label="선택된 기능">
          <span className="panel-label">Selected Function</span>
          <strong>{activeFeature.label}</strong>
          <p>{activeFeature.description}</p>
        </section>
      )}

      {isModuleMain && hasKpiDashboard && <KpiDashboard module={module} />}
      {isModuleMain && !hasKpiDashboard && <PlaceholderDashboard module={module} />}
      {activeFeature?.slug === "monitoring" && <MonitoringPage module={module} />}
      {activeFeature?.slug === "analize" && <AnalysisPage module={module} />}
      {activeFeature?.slug === "maling" && <MalingPage module={module} feature={activeFeature} />}
    </div>
  );
}

function getActiveFeature(pathname: string, module: PortalModule): PlannedFeature | undefined {
  const featurePath = pathname.replace(`${module.path}/`, "");
  return VISIBLE_FEATURES.find((feature) => feature.slug === featurePath);
}

function KpiDashboard({ module }: { module: PortalModule }) {
  return (
    <>
      <section className="section-block" aria-labelledby={`${module.id}-kpi-heading`}>
        <div className="section-heading">
          <p className="eyebrow">KPI</p>
          <h3 id={`${module.id}-kpi-heading`}>KPI 지수</h3>
        </div>
        <div className="kpi-grid">
          {KPI_ITEMS.map((item) => (
            <article className="kpi-card" key={item.label}>
              <span className="panel-label">{item.label}</span>
              <strong>{item.value}</strong>
              <p>{item.helper}</p>
              <span className="kpi-trend">{item.trend}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block" aria-labelledby={`${module.id}-feature-heading`}>
        <div className="section-heading">
          <p className="eyebrow">Functions</p>
          <h3 id={`${module.id}-feature-heading`}>예정 기능</h3>
        </div>
        <div className="feature-grid">
          {VISIBLE_FEATURES.map((feature) => {
            const FeatureIcon = feature.icon;

            return (
              <article className="feature-card" key={feature.label}>
                <span className="feature-icon">
                  <FeatureIcon aria-hidden="true" />
                </span>
                <div>
                  <span className="panel-label">{feature.status}</span>
                  <h4>{feature.label}</h4>
                  <p>{feature.description}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}

function MonitoringPage({ module }: { module: PortalModule }) {
  const [items, setItems] = useState(INITIAL_MONITORING_ITEMS);
  const [newItemName, setNewItemName] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [optionsDraft, setOptionsDraft] = useState<MonitoringOptions>(() => createMonitoringOptions());
  const [settingsDraft, setSettingsDraft] = useState<MonitoringSettingsRow[]>(() => [createSettingsRow(Date.now())]);
  const moduleItems = items.filter((item) => item.moduleId === module.id);
  const selectedItem = items.find((item) => item.id === selectedItemId);

  const handleCreateItem = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = newItemName.trim();

    if (!trimmedName) {
      return;
    }

    setItems((currentItems) => [
      ...currentItems,
      {
        id: Date.now(),
        moduleId: module.id,
        name: trimmedName,
        kind: "Item",
        status: "New",
        lastSignal: "Just now",
        monitoringOptions: createMonitoringOptions(),
        settings: [createSettingsRow(Date.now())],
      },
    ]);
    setNewItemName("");
  };

  const handleOpenSettings = (item: MonitoringItem) => {
    setSelectedItemId(item.id);
    setOptionsDraft({ ...item.monitoringOptions });
    setSettingsDraft(item.settings.length > 0 ? item.settings.map((row) => ({ ...row })) : [createSettingsRow(Date.now())]);
  };

  const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>, item: MonitoringItem) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    handleOpenSettings(item);
  };

  const handleDeleteItem = (itemId: number) => {
    setItems((currentItems) => currentItems.filter((item) => item.id !== itemId));
    if (selectedItemId === itemId) {
      setSelectedItemId(null);
    }
  };

  const handleSaveSettings = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedItem) {
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) =>
        item.id === selectedItem.id ? { ...item, monitoringOptions: optionsDraft, settings: settingsDraft } : item,
      ),
    );
    setSelectedItemId(null);
  };

  const updateOptionsDraft = <Field extends keyof MonitoringOptions>(field: Field, value: MonitoringOptions[Field]) => {
    setOptionsDraft((currentDraft) => ({ ...currentDraft, [field]: value }));
  };

  const handleAddSettingsRow = () => {
    setSettingsDraft((currentDraft) => {
      const nextId = Math.max(0, ...currentDraft.map((row) => row.id)) + 1;
      return [...currentDraft, createSettingsRow(nextId)];
    });
  };

  const handleDeleteSettingsRow = (rowId: number) => {
    setSettingsDraft((currentDraft) => {
      const nextDraft = currentDraft.filter((row) => row.id !== rowId);
      return nextDraft.length > 0 ? nextDraft : [createSettingsRow(Date.now())];
    });
  };

  const updateSettingsDraft = (rowId: number, field: MonitoringSettingsField, value: string) => {
    setSettingsDraft((currentDraft) =>
      currentDraft.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
    );
  };

  return (
    <section className="section-block" aria-labelledby={`${module.id}-monitoring-heading`}>
      <div className="section-heading">
        <p className="eyebrow">Monitoring</p>
        <h3 id={`${module.id}-monitoring-heading`}>관리 설비 및 Item</h3>
      </div>

      <div className="monitoring-grid">
        {moduleItems.map((item) => {
          const settingsSummary = summarizeSettingsRows(item.settings);
          const monitoringSummary = summarizeMonitoringOptions(item.monitoringOptions);

          return (
          <article className="monitoring-card-shell" key={item.id}>
            <button
              aria-label={`${item.name} 설정 열기`}
              className="monitoring-card monitoring-card--button"
              type="button"
              onClick={() => handleOpenSettings(item)}
              onKeyDown={(event) => handleCardKeyDown(event, item)}
            >
              <span className="feature-icon">
                <Cpu aria-hidden="true" />
              </span>
              <span>
                <span className="panel-label">{item.kind}</span>
                <strong>{item.name}</strong>
                <span className="monitoring-status">{item.status}</span>
                <span className="monitoring-meta">{item.lastSignal}</span>
                <span className="monitoring-config monitoring-config--option">{monitoringSummary}</span>
                {settingsSummary && <span className="monitoring-config">{settingsSummary}</span>}
              </span>
            </button>
            <button
              aria-label={`${item.name} 삭제`}
              className="delete-card-button"
              type="button"
              onClick={() => handleDeleteItem(item.id)}
            >
              <Trash2 aria-hidden="true" />
            </button>
          </article>
          );
        })}

        <form className="monitoring-card monitoring-card--new" onSubmit={handleCreateItem}>
          <span className="feature-icon">
            <Cpu aria-hidden="true" />
          </span>
          <div>
            <span className="panel-label">New</span>
            <h4>신규 생성</h4>
            <label className="field-label" htmlFor={`${module.id}-monitoring-name`}>
              설비 또는 Item 이름
            </label>
            <div className="create-row">
              <input
                id={`${module.id}-monitoring-name`}
                placeholder="예: Scanner Line B"
                value={newItemName}
                onChange={(event) => setNewItemName(event.target.value)}
              />
              <button className="icon-action" type="submit" aria-label="신규 생성">
                <Plus aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </div>

      {selectedItem && (
        <div className="modal-backdrop" role="presentation">
          <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="monitoring-settings-title">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Monitoring Config</p>
                <h3 id="monitoring-settings-title">{selectedItem.name}</h3>
              </div>
              <button
                aria-label="설정 닫기"
                className="modal-close-button"
                type="button"
                onClick={() => setSelectedItemId(null)}
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <form className="settings-form" onSubmit={handleSaveSettings}>
              <section className="monitoring-options-panel" aria-label="Monitoring options">
                <div className="monitoring-options-title">
                  <span className="feature-icon">
                    <Mail aria-hidden="true" />
                  </span>
                  <div>
                    <span className="panel-label">Monitoring Options</span>
                    <strong>Cycle, rule, and mailing</strong>
                  </div>
                </div>

                <div className="monitoring-options-grid">
                  <label className="option-field">
                    Monitoring Cycle
                    <select
                      aria-label="Monitoring Cycle"
                      value={optionsDraft.cycle}
                      onChange={(event) => updateOptionsDraft("cycle", event.target.value)}
                    >
                      {MONITORING_CYCLES.map((cycle) => (
                        <option key={cycle} value={cycle}>
                          {cycle}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="option-field">
                    Monitoring Option
                    <select
                      aria-label="Monitoring Option"
                      value={optionsDraft.mode}
                      onChange={(event) => updateOptionsDraft("mode", event.target.value)}
                    >
                      {MONITORING_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="option-field">
                    Alert Rule
                    <select
                      aria-label="Alert Rule"
                      value={optionsDraft.alertRule}
                      onChange={(event) => updateOptionsDraft("alertRule", event.target.value)}
                    >
                      {ALERT_RULES.map((rule) => (
                        <option key={rule} value={rule}>
                          {rule}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="option-toggle">
                    <input
                      aria-label="Mailing Alert"
                      checked={optionsDraft.mailingEnabled}
                      type="checkbox"
                      onChange={(event) => updateOptionsDraft("mailingEnabled", event.target.checked)}
                    />
                    <span>Mailing Alert</span>
                  </label>

                  <label className="option-field option-field--wide">
                    Mailing Recipients
                    <input
                      aria-label="Mailing Recipients"
                      disabled={!optionsDraft.mailingEnabled}
                      placeholder="fdc-team@s1.local"
                      value={optionsDraft.mailingRecipients}
                      onChange={(event) => updateOptionsDraft("mailingRecipients", event.target.value)}
                    />
                  </label>
                </div>
              </section>

              <div className="settings-toolbar">
                <span className="panel-label">Management List</span>
                <button className="add-row-button" type="button" onClick={handleAddSettingsRow}>
                  <Plus aria-hidden="true" />
                  Add Row
                </button>
              </div>

              <div className="settings-list" role="table" aria-label={`${selectedItem.name} management list`}>
                <div className="settings-row settings-row--head" role="row">
                  {SETTINGS_COLUMNS.map((column) => (
                    <span key={column.field} role="columnheader">
                      {column.label}
                    </span>
                  ))}
                  <span role="columnheader">Action</span>
                </div>

                {settingsDraft.map((row, rowIndex) => (
                  <div className="settings-row" key={row.id} role="row">
                    {SETTINGS_COLUMNS.map((column) => (
                      <div className="settings-cell" key={column.field} role="cell">
                        <input
                          aria-label={`${column.label} ${rowIndex + 1}`}
                          placeholder={column.placeholder}
                          value={row[column.field]}
                          onChange={(event) => updateSettingsDraft(row.id, column.field, event.target.value)}
                        />
                      </div>
                    ))}
                    <div className="settings-cell settings-cell--action" role="cell">
                      <button
                        aria-label={`Delete row ${rowIndex + 1}`}
                        className="row-action-button"
                        type="button"
                        onClick={() => handleDeleteSettingsRow(row.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="modal-actions">
                <button className="secondary-button" type="button" onClick={() => setSelectedItemId(null)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  <Save aria-hidden="true" />
                  SAVE
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

function AnalysisPage({ module }: { module: PortalModule }) {
  const analysisItems = module.id === "lafael" ? LAFAEL_ANALYSIS_ITEMS : FDC_ANALYSIS_ITEMS;

  return (
    <section className="section-block" aria-labelledby={`${module.id}-analysis-heading`}>
      <div className="section-heading">
        <p className="eyebrow">Analize</p>
        <h3 id={`${module.id}-analysis-heading`}>분석 기능</h3>
      </div>
      <div className="analysis-grid">
        {analysisItems.map((item) => {
          const AnalysisIcon = item.icon;

          return (
            <article className="analysis-card" key={item.label}>
              <span className="feature-icon">
                <AnalysisIcon aria-hidden="true" />
              </span>
              <div>
                <span className="panel-label">Analysis</span>
                <h4>{item.label}</h4>
                <p>{item.description}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function MalingPage({ feature, module }: { feature: PlannedFeature; module: PortalModule }) {
  return (
    <section className="selected-feature" aria-label="선택된 기능">
      <span className="panel-label">{module.label}</span>
      <strong>{feature.label}</strong>
      <p>{feature.description}</p>
    </section>
  );
}

function PlaceholderDashboard({ module }: { module: PortalModule }) {
  return (
    <section className="work-grid" aria-label={`${module.label} 업무 영역`}>
      <article className="work-panel">
        <span className="panel-label">Status</span>
        <h3>준비 중</h3>
        <p>{module.label} 업무 기능 준비 중입니다.</p>
      </article>
      <article className="work-panel">
        <span className="panel-label">Recent</span>
        <h3>최근 작업 없음</h3>
        <p>표시할 업무 기록이 아직 없습니다.</p>
      </article>
    </section>
  );
}

function NotFound({
  modules,
  onNavigate,
}: {
  modules: PortalModule[];
  onNavigate: (event: MouseEvent<HTMLAnchorElement>, path: string) => void;
}) {
  return (
    <div className="state-panel">
      <AlertTriangle aria-hidden="true" />
      <h2>페이지를 찾을 수 없습니다</h2>
      <p>현재 활성화된 업무 탭이 아니거나 등록되지 않은 경로입니다.</p>
      <div className="quick-links">
        {modules.map((module) => (
          <a href={module.path} key={module.id} onClick={(event) => onNavigate(event, module.path)}>
            {module.label}
          </a>
        ))}
      </div>
    </div>
  );
}
