import { DOMParser, type Element } from "@xmldom/xmldom";
import { ExactDecimal } from "../domain/decimal.js";

const XBRL = "http://www.xbrl.org/2003/instance";
const ISO4217 = "http://www.xbrl.org/2003/iso4217";
const XSI = "http://www.w3.org/2001/XMLSchema-instance";

function elements(
  parent: Element,
  namespace: string,
  local: string,
): Element[] {
  return Array.from(parent.getElementsByTagNameNS(namespace, local));
}
function singleText(parent: Element, local: string): string | null {
  const nodes = elements(parent, XBRL, local);
  return nodes.length === 1 ? (nodes[0]!.textContent?.trim() ?? null) : null;
}
function validDate(value: string | null): number | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) &&
    new Date(ms).toISOString().slice(0, 10) === value
    ? ms
    : null;
}
function qname(el: Element, namespace: string, local: string): boolean {
  const value = el.textContent?.trim() ?? "";
  const parts = value.split(":");
  return (
    parts.length === 2 &&
    parts[1] === local &&
    el.lookupNamespaceURI(parts[0]!) === namespace
  );
}

/** Facts must be unique (identical duplicates allowed), full entity, explicit currency and exact context. */
export function parseXbrlFacts(xml: string) {
  // Avoid DTD/entity parsing on untrusted filing downloads.
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) return null;
  let root: Element | null;
  try {
    root = new DOMParser({
      onError: () => {
        throw new Error("Invalid filing XML");
      },
    }).parseFromString(xml, "application/xml").documentElement;
  } catch {
    return null;
  }
  if (!root || root.namespaceURI !== XBRL || root.localName !== "xbrl")
    return null;
  const contexts = elements(root, XBRL, "context");
  const units = elements(root, XBRL, "unit");

  function fact(
    tag: string,
    contextId: string,
    kind: "inr" | "eps" = "inr",
  ): ExactDecimal | null {
    const nodes = elements(root!, "*", tag).filter(
      (n) => n.getAttribute("contextRef") === contextId,
    );
    if (!nodes.length) return null;
    let known: ExactDecimal | null = null;
    for (const node of nodes) {
      if (
        node.getAttributeNS(XSI, "nil") === "true" ||
        node.getAttributeNS(XSI, "nil") === "1"
      )
        return null;
      const unitId = node.getAttribute("unitRef");
      const matching = unitId
        ? units.filter((u) => u.getAttribute("id") === unitId)
        : [];
      if (matching.length !== 1) return null;
      const unit = matching[0]!;
      const measures = elements(unit, XBRL, "measure");
      const divide = elements(unit, XBRL, "divide");
      const accepted =
        kind === "inr"
          ? divide.length === 0 &&
            measures.length === 1 &&
            qname(measures[0]!, ISO4217, "INR")
          : divide.length === 1 &&
            measures.length === 2 &&
            elements(divide[0]!, XBRL, "unitNumerator").length === 1 &&
            elements(divide[0]!, XBRL, "unitDenominator").length === 1 &&
            qname(measures[0]!, ISO4217, "INR") &&
            qname(measures[1]!, XBRL, "shares");
      if (!accepted) return null;
      const raw = node.textContent?.trim() ?? "";
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return null;
      const value = new ExactDecimal(raw);
      if (known && !known.equals(value)) return null;
      known = value;
    }
    return known;
  }

  function context(
    periodEnd: string,
    kind: "quarter" | "annual" | "instant",
    requiredTag: string,
    periodStart?: string,
    minPeriodStart?: string,
  ): string | null {
    const end = validDate(periodEnd);
    if (end === null) return null;
    const candidates = contexts.filter((c) => {
      const id = c.getAttribute("id");
      if (
        !id ||
        contexts.filter((other) => other.getAttribute("id") === id).length !== 1
      )
        return false;
      // Segment/scenario facts are not safe substitutes for the whole issuer.
      if (
        elements(c, XBRL, "segment").length ||
        elements(c, XBRL, "scenario").length
      )
        return false;
      if (kind === "instant")
        return (
          singleText(c, "instant") === periodEnd &&
          fact(requiredTag, id) !== null
        );
      const start = validDate(singleText(c, "startDate"));
      if (
        start === null ||
        singleText(c, "endDate") !== periodEnd ||
        (periodStart !== undefined &&
          singleText(c, "startDate") !== periodStart) ||
        (minPeriodStart !== undefined &&
          singleText(c, "startDate")! < minPeriodStart)
      )
        return false;
      const days = (end - start) / 86400000 + 1;
      const fits =
        kind === "annual"
          ? days >= 330 && days <= 380
          : days >= 80 && days <= 100;
      return fits && fact(requiredTag, id) !== null;
    });
    return candidates.length === 1 ? candidates[0]!.getAttribute("id") : null;
  }
  // Read explicitly declared issuer fiscal year dates only from unsegmented
  // contexts belonging to this reporting end. Conflicting or invalid facts
  // are not a calendar. A 12-month rolling comparison is not proof of FY.
  function fiscalCalendar(
    periodEnd: string,
  ): { start: string; end: string; year: number; fullYear: boolean } | null {
    const observed = validDate(periodEnd);
    if (observed === null) return null;
    const scoped = contexts.filter(
      (c) =>
        !!c.getAttribute("id") &&
        contexts.filter((o) => o.getAttribute("id") === c.getAttribute("id"))
          .length === 1 &&
        !elements(c, XBRL, "segment").length &&
        !elements(c, XBRL, "scenario").length &&
        (singleText(c, "endDate") === periodEnd ||
          singleText(c, "instant") === periodEnd),
    );
    const dateFact = (tags: string[]): string | null => {
      const values = tags
        .flatMap((tag) => elements(root!, "*", tag))
        .filter((n) =>
          scoped.some(
            (c) => c.getAttribute("id") === n.getAttribute("contextRef"),
          ),
        )
        .map((n) =>
          n.getAttributeNS(XSI, "nil") === "true" ||
          n.getAttributeNS(XSI, "nil") === "1"
            ? ""
            : (n.textContent?.trim() ?? ""),
        );
      return values.length &&
        values.every((v) => v === values[0] && validDate(v) !== null)
        ? values[0]!
        : null;
    };
    const start = dateFact(["DateOfStartOfFinancialYear"]);
    const end = dateFact(["DateOfEndOfFinancialYear"]);
    if (!start || !end || start > periodEnd || periodEnd > end) return null;
    const startMs = validDate(start)!;
    const endMs = validDate(end)!;
    const anniversary = new Date(startMs);
    anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
    const fullYear = anniversary.getTime() - 86400000 === endMs;
    return { start, end, year: Number(end.slice(0, 4)), fullYear };
  }
  return { fact, context, fiscalCalendar };
}
