import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";

const modulesPayload = {
  modules: [
    {
      id: "fdc",
      label: "FDC",
      path: "/fdc",
      icon: "gauge",
      description: "FDC module",
    },
    {
      id: "lafael",
      label: "Lafael",
      path: "/lafael",
      icon: "activity",
      description: "Lafael module",
    },
  ],
};

describe("App", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/");
    window.localStorage.clear();
    delete document.body.dataset.theme;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => modulesPayload,
      })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    delete document.body.dataset.theme;
  });

  it("renders the S1-SC home screen at the root path", async () => {
    render(<App />);

    expect((await screen.findAllByRole("heading", { name: "S1-SC" })).length).toBeGreaterThan(0);
    expect(screen.getByText("Lithography Operations System")).toBeInTheDocument();
    expect(screen.getByText("홈 화면 내용은 추후 구성 예정입니다.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "업무 메뉴" })).not.toBeInTheDocument();
  });

  it("renders a wafer exposure loader while modules are loading", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));

    render(<App />);

    expect(screen.getByText("업무 탭을 불러오는 중입니다")).toBeInTheDocument();
    expect(document.querySelector(".wafer-loader")).toBeInTheDocument();
    expect(document.querySelectorAll(".wafer-die").length).toBe(49);
  });

  it("renders enabled modules returned by the API", async () => {
    render(<App />);

    expect(await screen.findByRole("link", { name: /FDC module/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Lafael module/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Audit/i })).not.toBeInTheDocument();
  });

  it("navigates from a home feature icon to the matching feature path", async () => {
    render(<App />);

    const shortcut = await screen.findByRole("link", { name: "FDC Monitoring" });
    fireEvent.click(shortcut);

    expect(window.location.pathname).toBe("/fdc/monitoring");
    expect(await screen.findByRole("heading", { name: "관리 설비 및 Item" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "KPI 지수" })).not.toBeInTheDocument();
  });

  it("returns to the home screen when the page title is clicked", async () => {
    window.history.pushState({}, "", "/fdc");

    render(<App />);

    await screen.findByText("FDC module");
    const titleLink = document.querySelector<HTMLAnchorElement>(".page-title-link");
    expect(titleLink).not.toBeNull();
    if (!titleLink) {
      throw new Error("Title link was not found.");
    }

    fireEvent.click(titleLink);

    expect(window.location.pathname).toBe("/");
    expect((await screen.findAllByRole("heading", { name: "S1-SC" })).length).toBeGreaterThan(0);
  });

  it("renders KPI and planned features for the FDC tab", async () => {
    window.history.pushState({}, "", "/fdc");

    render(<App />);

    expect(await screen.findByRole("heading", { name: "KPI 지수" })).toBeInTheDocument();
    expect(screen.getByText("Scan Success")).toBeInTheDocument();
    expect(screen.getAllByText("Monitoring").length).toBeGreaterThan(0);
    expect(screen.queryByText("Maling")).not.toBeInTheDocument();
    expect(screen.getAllByText("Analize").length).toBeGreaterThan(0);
  });

  it("hides KPI and lets users create monitoring items on Monitoring pages", async () => {
    window.history.pushState({}, "", "/fdc/monitoring");

    render(<App />);

    expect(await screen.findByRole("heading", { name: "관리 설비 및 Item" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "KPI 지수" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("설비 또는 Item 이름"), {
      target: { value: "Scanner Line B" },
    });
    fireEvent.click(screen.getByRole("button", { name: "신규 생성" }));

    expect(screen.getByText("Scanner Line B")).toBeInTheDocument();
  });

  it("opens a monitoring card popup and saves chart settings", async () => {
    window.history.pushState({}, "", "/fdc/monitoring");

    render(<App />);

    fireEvent.change(await screen.findByLabelText("설비 또는 Item 이름"), {
      target: { value: "Scanner Line B" },
    });
    fireEvent.click(screen.getByRole("button", { name: "신규 생성" }));
    fireEvent.click(screen.getByRole("button", { name: "Scanner Line B 설정 열기" }));

    expect(screen.getByRole("dialog", { name: "Scanner Line B" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Monitoring Cycle"), { target: { value: "30 min" } });
    fireEvent.change(screen.getByLabelText("Monitoring Option"), { target: { value: "SPC Rule" } });
    fireEvent.change(screen.getByLabelText("Alert Rule"), { target: { value: "Critical Only" } });
    fireEvent.click(screen.getByLabelText("Mailing Alert"));
    fireEvent.change(screen.getByLabelText("Mailing Recipients"), { target: { value: "fdc-team@s1.local" } });
    expect(screen.getByRole("table", { name: "Scanner Line B management list" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("MODEL 1"), { target: { value: "MODEL-A" } });
    fireEvent.change(screen.getByLabelText("EQP 1"), { target: { value: "EQP-01" } });
    fireEvent.change(screen.getByLabelText("PARAMETER 1"), { target: { value: "Overlay" } });
    fireEvent.change(screen.getByLabelText("PERIOD 1"), { target: { value: "Daily" } });
    fireEvent.change(screen.getByLabelText("LEGEND 1"), { target: { value: "Mean" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Row" }));
    fireEvent.change(screen.getByLabelText("MODEL 2"), { target: { value: "MODEL-B" } });
    fireEvent.click(screen.getByRole("button", { name: "Delete row 2" }));
    fireEvent.click(screen.getByRole("button", { name: "SAVE" }));

    expect(screen.queryByRole("dialog", { name: "Scanner Line B" })).not.toBeInTheDocument();
    expect(screen.getByText("30 min / SPC Rule / Mailing")).toBeInTheDocument();
    expect(screen.getByText("MODEL-A / EQP-01 / Overlay")).toBeInTheDocument();
  });

  it("deletes monitoring cards", async () => {
    window.history.pushState({}, "", "/fdc/monitoring");

    render(<App />);

    expect(await screen.findByText("Photo Queue 01")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Photo Queue 01 삭제" }));

    expect(screen.queryByText("Photo Queue 01")).not.toBeInTheDocument();
  });

  it("renders FDC analysis features without KPI", async () => {
    window.history.pushState({}, "", "/fdc/analize");

    render(<App />);

    expect(await screen.findByRole("heading", { name: "분석 기능" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "KPI 지수" })).not.toBeInTheDocument();
    expect(screen.getByText("Statistical Analysis")).toBeInTheDocument();
    expect(screen.getByText("Trend Analysis")).toBeInTheDocument();
    expect(screen.getByText("Correlation")).toBeInTheDocument();
    expect(screen.getByText("Machine Learning")).toBeInTheDocument();
  });

  it("shows the sidebar and subfeatures on tab screens", async () => {
    window.history.pushState({}, "", "/fdc");

    render(<App />);

    expect(await screen.findByRole("navigation", { name: "업무 메뉴" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FDC Monitoring" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "FDC Maling" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FDC Analize" })).toBeInTheDocument();
  });

  it("can collapse and expand the sidebar", async () => {
    window.history.pushState({}, "", "/fdc");

    render(<App />);

    const collapseButton = await screen.findByRole("button", { name: "사이드바 접기" });
    fireEvent.click(collapseButton);

    expect(screen.getByRole("button", { name: "사이드바 펼치기" })).toBeInTheDocument();
  });

  it("does not keep the collapsed sidebar layout after returning home", async () => {
    window.history.pushState({}, "", "/fdc");

    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "사이드바 접기" }));

    const titleLink = document.querySelector<HTMLAnchorElement>(".page-title-link");
    expect(titleLink).not.toBeNull();
    if (!titleLink) {
      throw new Error("Title link was not found.");
    }

    fireEvent.click(titleLink);

    expect(window.location.pathname).toBe("/");
    expect(document.querySelector(".app-shell--collapsed")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "업무 메뉴" })).not.toBeInTheDocument();
  });

  it("renders KPI and planned features for the Lafael tab", async () => {
    window.history.pushState({}, "", "/lafael");

    render(<App />);

    expect(await screen.findByRole("heading", { name: "KPI 지수" })).toBeInTheDocument();
    expect(screen.getByText("Daily Volume")).toBeInTheDocument();
    expect(screen.getAllByText("Monitoring").length).toBeGreaterThan(0);
    expect(screen.queryByText("Maling")).not.toBeInTheDocument();
    expect(screen.getAllByText("Analize").length).toBeGreaterThan(0);
  });

  it("renders Lafael focus spot analysis without KPI", async () => {
    window.history.pushState({}, "", "/lafael/analize");

    render(<App />);

    expect(await screen.findByRole("heading", { name: "분석 기능" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "KPI 지수" })).not.toBeInTheDocument();
    expect(screen.getByText("Focus Spot Analysis")).toBeInTheDocument();
  });

  it("toggles dark mode from the top right button", async () => {
    render(<App />);

    const darkModeButton = await screen.findByRole("button", { name: "Dark Mode" });
    fireEvent.click(darkModeButton);

    expect(document.body.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("themeMode")).toBe("dark");
  });

  it("shows a not found state for a path that is not returned by the API", async () => {
    window.history.pushState({}, "", "/hidden");

    render(<App />);

    expect(await screen.findByText("페이지를 찾을 수 없습니다")).toBeInTheDocument();
  });
});
