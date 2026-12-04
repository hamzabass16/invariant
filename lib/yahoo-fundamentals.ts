/**
 * Fundamentals for a company that does not file with the SEC (AIXTRON on
 * Xetra, Nestlé in Zurich, a share in Athens or Tokyo), from Yahoo Finance's
 * public fundamentals timeseries (Hamza, 4 Dec 2026, from the family office
 * copy: "a second public source for non-EDGAR companies"). EDGAR stays first:
 * this is read only when the SEC lists no company under the symbol.
 *
 * Yahoo's lines are laid into the shape of an SEC company facts document,
 * under the us-gaap concept each line is (`YAHOO_LINES`), so the one reader
 * (`factsTable` in lib/edgar-facts.ts) derives every fundamental the same way
 * for both sources. What Yahoo does not give is said, never filled: its
 * diluted EPS and average share counts are usually empty, so the EPS is the
 * net income to shareholders over the shares outstanding at the period's
 * end, and said so; quarters are used only when eight run in a row, else the
 * latest fiscal year. Every entry built on it carries `source: "yahoo"` and a
 * note that the figures are Yahoo Finance's, not checked against the
 * company's own report. Pure: the answers in, the document out.
 */

/** One Yahoo line and the concept it is laid under; `abs` for a payment Yahoo signs as negative (capex, dividends, buybacks). */
type Line = { yahoo: string; concept: string; kind: "flow" | "balance"; measure: "money" | "shares" | "perShare"; abs?: true };

export const YAHOO_LINES: readonly Line[] = [
  { yahoo: "TotalRevenue", concept: "Revenues", kind: "flow", measure: "money" },
  { yahoo: "CostOfRevenue", concept: "CostOfRevenue", kind: "flow", measure: "money" },
  { yahoo: "GrossProfit", concept: "GrossProfit", kind: "flow", measure: "money" },
  { yahoo: "ResearchAndDevelopment", concept: "ResearchAndDevelopmentExpense", kind: "flow", measure: "money" },
  { yahoo: "SellingGeneralAndAdministration", concept: "SellingGeneralAndAdministrativeExpense", kind: "flow", measure: "money" },
  { yahoo: "OperatingIncome", concept: "OperatingIncomeLoss", kind: "flow", measure: "money" },
  { yahoo: "NetIncomeCommonStockholders", concept: "NetIncomeLoss", kind: "flow", measure: "money" },
  { yahoo: "NetIncome", concept: "ProfitLoss", kind: "flow", measure: "money" },
  { yahoo: "PretaxIncome", concept: "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest", kind: "flow", measure: "money" },
  { yahoo: "TaxProvision", concept: "IncomeTaxExpenseBenefit", kind: "flow", measure: "money" },
  { yahoo: "InterestExpense", concept: "InterestExpense", kind: "flow", measure: "money", abs: true },
  { yahoo: "InterestIncome", concept: "InvestmentIncomeInterest", kind: "flow", measure: "money" },
  { yahoo: "ReconciledDepreciation", concept: "DepreciationDepletionAndAmortization", kind: "flow", measure: "money", abs: true },
  { yahoo: "OperatingCashFlow", concept: "NetCashProvidedByUsedInOperatingActivities", kind: "flow", measure: "money" },
  { yahoo: "CapitalExpenditure", concept: "PaymentsToAcquirePropertyPlantAndEquipment", kind: "flow", measure: "money", abs: true },
  { yahoo: "StockBasedCompensation", concept: "ShareBasedCompensation", kind: "flow", measure: "money" },
  { yahoo: "CashDividendsPaid", concept: "PaymentsOfDividendsCommonStock", kind: "flow", measure: "money", abs: true },
  { yahoo: "RepurchaseOfCapitalStock", concept: "PaymentsForRepurchaseOfCommonStock", kind: "flow", measure: "money", abs: true },
  { yahoo: "DilutedEPS", concept: "EarningsPerShareDiluted", kind: "flow", measure: "perShare" },
  { yahoo: "DilutedAverageShares", concept: "WeightedAverageNumberOfDilutedSharesOutstanding", kind: "flow", measure: "shares" },
  { yahoo: "BasicAverageShares", concept: "WeightedAverageNumberOfSharesOutstandingBasic", kind: "flow", measure: "shares" },
  { yahoo: "CashAndCashEquivalents", concept: "CashAndCashEquivalentsAtCarryingValue", kind: "balance", measure: "money" },
  { yahoo: "OtherShortTermInvestments", concept: "ShortTermInvestments", kind: "balance", measure: "money" },
  { yahoo: "LongTermDebt", concept: "LongTermDebt", kind: "balance", measure: "money" },
  { yahoo: "CurrentDebt", concept: "DebtCurrent", kind: "balance", measure: "money" },
  { yahoo: "StockholdersEquity", concept: "StockholdersEquity", kind: "balance", measure: "money" },
  { yahoo: "MinorityInterest", concept: "MinorityInterest", kind: "balance", measure: "money" },
  { yahoo: "TotalAssets", concept: "Assets", kind: "balance", measure: "money" },
  { yahoo: "AccountsReceivable", concept: "AccountsReceivableNetCurrent", kind: "balance", measure: "money" },
  { yahoo: "Inventory", concept: "InventoryNet", kind: "balance", measure: "money" },
  { yahoo: "Goodwill", concept: "Goodwill", kind: "balance", measure: "money" },
  { yahoo: "OtherIntangibleAssets", concept: "IntangibleAssetsNetExcludingGoodwill", kind: "balance", measure: "money" },
  { yahoo: "OrdinarySharesNumber", concept: "dei:EntityCommonStockSharesOutstanding", kind: "balance", measure: "shares" },
  { yahoo: "CurrentAssets", concept: "AssetsCurrent", kind: "balance", measure: "money" },
  { yahoo: "CurrentLiabilities", concept: "LiabilitiesCurrent", kind: "balance", measure: "money" },
  { yahoo: "RetainedEarnings", concept: "RetainedEarningsAccumulatedDeficit", kind: "balance", measure: "money" },
];

/** The types asked of Yahoo's timeseries, every line by year and by quarter. */
export const YAHOO_TYPES: readonly string[] = YAHOO_LINES.flatMap((l) => [`annual${l.yahoo}`, `quarterly${l.yahoo}`]);

/** How the source is named beside every figure read from it. */
export const YAHOO_SOURCE = "Yahoo Finance's fundamentals";
export const YAHOO_SOURCE_NOTE = `figures: from ${YAHOO_SOURCE}, since the company does not file with the SEC; Yahoo's figures, not checked against the company's own report`;

/** Quarters in a row a quarterly read needs, so the twelve months and the twelve before them are both whole. */
export const QUARTERS_IN_A_ROW = 8;

export type YahooPoint = { end: string; months: 3 | 12; currency: string | null; value: number };

/** Yahoo's timeseries answer as points by type ("annualTotalRevenue"); a type with no figures is left out. Throws when the answer is not a timeseries. */
export function parseYahooTimeseries(json: unknown): Map<string, YahooPoint[]> {
  const result = (json as { timeseries?: { result?: unknown } } | null)?.timeseries?.result;
  if (!Array.isArray(result)) throw new Error("not a fundamentals timeseries");
  const out = new Map<string, YahooPoint[]>();
  for (const r of result as Record<string, unknown>[]) {
    const type = (r?.meta as { type?: unknown } | undefined)?.type;
    const t = Array.isArray(type) && typeof type[0] === "string" ? type[0] : null;
    if (!t || !Array.isArray(r[t])) continue;
    const pts: YahooPoint[] = [];
    for (const x of r[t] as ({ asOfDate?: unknown; periodType?: unknown; currencyCode?: unknown; reportedValue?: { raw?: unknown } } | null)[]) {
      const value = x?.reportedValue?.raw;
      if (!x || typeof x.asOfDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.asOfDate) || typeof value !== "number" || !Number.isFinite(value)) continue;
      const months = x.periodType === "3M" ? 3 : x.periodType === "12M" ? 12 : t.startsWith("quarterly") ? 3 : 12;
      pts.push({ end: x.asOfDate, months, currency: typeof x.currencyCode === "string" ? x.currencyCode : null, value });
    }
    if (pts.length) out.set(t, pts);
  }
  return out;
}

/** The first day of the period of `months` ending on `end`: a month's end runs from the first of a month (30 June less three months is 1 April); any other day from the day after the same day `months` before. */
function startOf(end: string, months: number): string {
  const [y, m, day] = end.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 0)).getUTCDate() === day;
  const d = monthEnd ? new Date(Date.UTC(y, m - months, 1)) : new Date(Date.UTC(y, m - 1 - months, day + 1));
  return d.toISOString().slice(0, 10);
}

const quarterOf = (end: string) => {
  const y = Number(end.slice(0, 4));
  const m = Number(end.slice(5, 7));
  return y * 4 + Math.floor((m - 1) / 3);
};

/** Whether the latest `n` quarters of a line run without a gap. */
function inARow(points: readonly YahooPoint[] | undefined, n: number): boolean {
  const qs = [...new Set((points ?? []).map((p) => quarterOf(p.end)))].sort((a, b) => b - a);
  if (qs.length < n) return false;
  for (let i = 1; i < n; i++) if (qs[i] !== qs[0] - i) return false;
  return true;
}

export type YahooFacts = {
  /** An SEC company facts document built from Yahoo's lines, read by `factsTable`. */
  facts: { cik: 0; entityName: string; facts: Record<string, Record<string, { units: Record<string, { start?: string; end: string; val: number; filed: string; fp?: string }[]> }>> };
  /** The same with the quarters left out, for the trailing figures when the quarters do not run eight in a row. */
  annualOnly: YahooFacts["facts"];
  currency: string | null;
  quarters: boolean;
  notes: string[];
};

/**
 * Yahoo's points laid out as a company facts document, in the currency the
 * revenue is reported in. Null when Yahoo gives no revenue and no net income
 * at all, so a company with neither source says so.
 */
export function yahooFacts(series: ReadonlyMap<string, YahooPoint[]>, name: string): YahooFacts | null {
  const lead = series.get("annualTotalRevenue") ?? series.get("annualNetIncomeCommonStockholders") ?? series.get("annualNetIncome");
  if (!lead?.length && !series.get("quarterlyTotalRevenue")?.length) return null;
  const counts = new Map<string, number>();
  for (const p of [...(lead ?? []), ...(series.get("quarterlyTotalRevenue") ?? [])]) if (p.currency) counts.set(p.currency, (counts.get(p.currency) ?? 0) + 1);
  const currency = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const notes: string[] = [];
  const build = (withQuarters: boolean): YahooFacts["facts"] => {
    const facts: YahooFacts["facts"]["facts"] = { "us-gaap": {}, dei: {} };
    const put = (concept: string, unit: string, row: { start?: string; end: string; val: number; filed: string; fp?: string }) => {
      const [tax, local] = concept.includes(":") ? concept.split(":") : ["us-gaap", concept];
      const entry = (facts[tax][local] ??= { units: {} });
      (entry.units[unit] ??= []).push(row);
    };
    for (const l of YAHOO_LINES) {
      for (const prefix of withQuarters ? ["annual", "quarterly"] : ["annual"]) {
        for (const p of series.get(`${prefix}${l.yahoo}`) ?? []) {
          // A money line in another currency than the revenue's is left out rather than mixed in.
          if (l.measure === "money" && currency && p.currency && p.currency !== currency) continue;
          const val = l.abs ? Math.abs(p.value) : p.value;
          const unit = l.measure === "shares" ? "shares" : l.measure === "perShare" ? `${currency ?? "USD"}/shares` : (currency ?? p.currency ?? "USD");
          if (l.kind === "balance") put(l.concept, unit, { end: p.end, val, filed: p.end });
          else put(l.concept, unit, { start: startOf(p.end, p.months), end: p.end, val, filed: p.end, ...(p.months === 12 ? { fp: "FY" } : {}) });
        }
      }
    }
    // Yahoo seldom gives the diluted EPS or the average shares: the EPS is the net income to shareholders over the shares outstanding at the period's end.
    const gaap = facts["us-gaap"];
    const shares = new Map((facts.dei.EntityCommonStockSharesOutstanding?.units.shares ?? []).map((r) => [r.end, r.val]));
    const income = gaap.NetIncomeLoss?.units[currency ?? ""] ?? gaap.ProfitLoss?.units[currency ?? ""] ?? [];
    const epsUnit = `${currency ?? "USD"}/shares`;
    const hasEps = new Set((gaap.EarningsPerShareDiluted?.units[epsUnit] ?? []).map((r) => `${r.start}|${r.end}`));
    const hasShares = new Set((gaap.WeightedAverageNumberOfDilutedSharesOutstanding?.units.shares ?? gaap.WeightedAverageNumberOfSharesOutstandingBasic?.units.shares ?? []).map((r) => `${r.start}|${r.end}`));
    let builtEps = 0;
    for (const r of income) {
      const n = shares.get(r.end);
      if (!n) continue;
      const id = `${r.start}|${r.end}`;
      if (!hasShares.has(id)) put("WeightedAverageNumberOfSharesOutstandingBasic", "shares", { ...r, val: n });
      if (!hasEps.has(id)) {
        put("EarningsPerShareDiluted", epsUnit, { ...r, val: r.val / n });
        builtEps += 1;
      }
    }
    if (builtEps && withQuarters === quarters) notes.push("eps: the net income to shareholders over the shares outstanding at each period's end, since Yahoo Finance gives no diluted EPS; not the company's own diluted figure");
    return { cik: 0, entityName: name, facts };
  };
  const quarters = inARow(series.get("quarterlyTotalRevenue") ?? series.get("quarterlyNetIncomeCommonStockholders"), QUARTERS_IN_A_ROW);
  const facts = build(true);
  const annualOnly = build(false);
  if (!quarters) notes.push(`trailing figures: the latest fiscal year, since Yahoo Finance does not give ${QUARTERS_IN_A_ROW} quarters in a row`);
  return { facts, annualOnly, currency, quarters, notes };
}

/** Yahoo's sector names (Morningstar's) as the GICS sector names the app reads. */
const SECTOR_NAMES: Readonly<Record<string, string>> = {
  Technology: "Information Technology",
  Healthcare: "Health Care",
  "Financial Services": "Financials",
  "Consumer Cyclical": "Consumer Discretionary",
  "Consumer Defensive": "Consumer Staples",
  "Basic Materials": "Materials",
  Industrials: "Industrials",
  Energy: "Energy",
  Utilities: "Utilities",
  "Real Estate": "Real Estate",
  "Communication Services": "Communication Services",
};
export const YAHOO_SECTOR_BASIS = "Yahoo Finance's sector, as GICS names";

/** The company's name, sector and industry from Yahoo's search answer for its exact symbol; nulls when it does not list it. */
export function yahooProfileOf(json: unknown, symbol: string): { name: string | null; sector: string | null; industry: string | null } {
  const quotes = (json as { quotes?: unknown } | null)?.quotes;
  const q = Array.isArray(quotes) ? (quotes as Record<string, unknown>[]).find((x) => typeof x?.symbol === "string" && x.symbol.toUpperCase() === symbol.toUpperCase()) : undefined;
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const sector = text(q?.sector, 60);
  return { name: text(q?.longname, 200) ?? text(q?.shortname, 200), sector: sector ? (SECTOR_NAMES[sector] ?? null) : null, industry: text(q?.industry, 120) };
}

/** A listing quoted in a currency's hundredth (pence, agorot, cents) put in the currency itself: GBp 5131 is GBP 51.31. */
export function listingPrice(price: number | null, currency: string | null): { price: number | null; currency: string | null } {
  if (price === null || !currency) return { price, currency };
  const minor: Record<string, string> = { GBp: "GBP", GBX: "GBP", ILA: "ILS", ZAc: "ZAR", ZAC: "ZAR" };
  const major = minor[currency];
  return major ? { price: price / 100, currency: major } : { price, currency };
}

/** The reader's notes in words for this source: what it calls the filings is Yahoo Finance's figures here. */
export function yahooNotes(notes: readonly string[]): string[] {
  return notes.map((n) =>
    n
      .replace(/:? ?the company files no quarterly reports with the SEC/g, ": Yahoo Finance gives no eight quarters in a row")
      .replace(/\bthe filings\b/g, "Yahoo Finance's figures")
      .replace(/\bThe filings\b/g, "Yahoo Finance's figures")
      .slice(0, 300),
  );
}
