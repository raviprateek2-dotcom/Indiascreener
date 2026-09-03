import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MultiPaneTerminal } from "../terminal/MultiPaneTerminal";
import { MonteCarloCrashSimulator } from "../portfolio/MonteCarloCrashSimulator";
import { ExcelAddinGenerator } from "../tools/ExcelAddinGenerator";
import { GovernanceAuditRadar } from "../GovernanceAuditRadar";
import { PrintableResearchDossier } from "../PrintableResearchDossier";
import { LanguageSelector } from "../ui/LanguageSelector";
import { ThemeProvider } from "../ThemeProvider";
import { translateTerm } from "@/lib/i18n";

describe("Institutional V4 Terminal & Pro Ecosystem Suite", () => {
  it("renders MultiPaneTerminal with pro multi-pane header and layout controls", () => {
    render(
      <ThemeProvider>
        <MultiPaneTerminal />
      </ThemeProvider>
    );
    expect(screen.getByText(/TheScreener Institutional Terminal/i)).toBeInTheDocument();
    expect(screen.getByText(/PRO MULTI-PANE/i)).toBeInTheDocument();
    expect(screen.getByText(/TCS · Technical Chart Studio/i)).toBeInTheDocument();
  });

  it("renders MonteCarloCrashSimulator and switches crisis scenarios", () => {
    render(<MonteCarloCrashSimulator portfolioValue={2000000} />);
    expect(screen.getByText(/Monte Carlo Crash Stress-Testing Engine/i)).toBeInTheDocument();
    expect(screen.getByText(/95% Value-at-Risk/i)).toBeInTheDocument();

    const gfcButton = screen.getAllByText(/2008 Global Financial Crisis/i)[0];
    fireEvent.click(gfcButton);
    expect(screen.getByText(/Simulated 2008 Global Financial Crisis/i)).toBeInTheDocument();
  });

  it("renders ExcelAddinGenerator and generates spreadsheet formulas", () => {
    render(<ExcelAddinGenerator />);
    expect(screen.getByText(/Excel & Google Sheets Formula Connector/i)).toBeInTheDocument();
    expect(screen.getByText(/=THESCREENER\("TCS", "CMP"\)/i)).toBeInTheDocument();

    const copyBtn = screen.getAllByRole("button", { name: /Copy/i })[0];
    fireEvent.click(copyBtn);
    expect(copyBtn).toBeInTheDocument();
  });

  it("renders GovernanceAuditRadar with executive remuneration and SEBI statutory check", () => {
    render(<GovernanceAuditRadar />);
    expect(screen.getByText(/Corporate Governance & Executive Remuneration Audit/i)).toBeInTheDocument();
    expect(screen.getByText(/CEO & Promoter Pay/i)).toBeInTheDocument();
    expect(screen.getByText(/SEBI COMPLIANT/i)).toBeInTheDocument();
  });

  it("renders PrintableResearchDossier with 1-click PDF export", () => {
    render(<PrintableResearchDossier symbol="INFY" name="Infosys Ltd" cmp={1850} />);
    expect(screen.getByText(/Institutional Equity Research Tearsheet/i)).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Print \/ Save PDF Report/i })).toBeInTheDocument();
  });

  it("translates financial terms to Hindi, Gujarati, and Tamil accurately", () => {
    expect(translateTerm("market_cap", "hi")).toContain("बाज़ार पूँजीकरण");
    expect(translateTerm("roce", "gu")).toContain("રોકાયેલી મૂડી પર વળતર");
    expect(translateTerm("net_profit", "ta")).toContain("நிகர லாபம்");

    render(<LanguageSelector />);
    const hiBtn = screen.getByRole("button", { name: /हिंदी/i });
    fireEvent.click(hiBtn);
    expect(hiBtn).toBeInTheDocument();
  });
});
