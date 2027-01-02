"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorState, Skeleton } from "@/components/Primitives";
import { useAppSettings } from "@/components/Providers";
import { api } from "@/lib/api";
import { caseStudyLesson } from "@/lib/caseStudyLessons";
import {
  formatCurrencyCr,
  formatNumber,
  type NumberGrouping,
} from "@/lib/format";
import type { CaseStudyFigure, CaseStudyMetric } from "@/lib/schemas";
import styles from "./CompanyCaseStudy.module.css";

type RecordWithStudy = Extract<
  Awaited<ReturnType<typeof api.getCaseStudy>>,
  { published: true }
>["caseStudy"];
type Block = RecordWithStudy["content"]["blocks"]["valueChain"];
type FlowFigure = Extract<CaseStudyFigure, { kind: "flow" }>;

const basisLabels = { CONSOLIDATED: "Consolidated", STANDALONE: "Standalone" };
const periodLabels = {
  FY: "Full year",
  TTM: "Trailing 12 months",
  QTR: "Quarterly",
  MULTI_YEAR: "Multi-year",
};
const chapters = [
  {
    key: "model",
    label: "Business model",
    hint: "Products and customers",
    sections: ["valueChain", "coreThesis"],
  },
  {
    key: "money",
    label: "Follow the money",
    hint: "From sale to cash",
    sections: ["cashEngine"],
  },
  {
    key: "challenges",
    label: "Challenges",
    hint: "Costs and competition",
    sections: ["unitEconomics", "competitiveMoat"],
  },
  {
    key: "lessons",
    label: "Lessons",
    hint: "What to take away",
    sections: ["thesisBreakers"],
  },
] as const;

function metricValue(metric: CaseStudyMetric, grouping: NumberGrouping) {
  if (metric.value === null) return "—";
  if (
    typeof metric.value === "string" &&
    !Number.isFinite(Number(metric.value))
  )
    return metric.value;
  if (metric.unit === "INR_CR") return formatCurrencyCr(metric.value, grouping);
  const value = formatNumber(metric.value, grouping);
  if (value === "—") return value;
  return metric.unit === "%" || metric.unit === "x"
    ? value + metric.unit
    : value + " " + metric.unit;
}

function Metrics({
  metrics,
  grouping,
}: {
  metrics: CaseStudyMetric[];
  grouping: NumberGrouping;
}) {
  return (
    <dl className={styles.metrics}>
      {metrics.map((metric) => (
        <div key={metric.label} className={styles.metric}>
          <dt>{metric.label}</dt>
          <dd className="mono">{metricValue(metric, grouping)}</dd>
          <dd className={styles.provenance}>
            {metric.source} · {periodLabels[metric.fiscalBasis]}
            {metric.asOfDate ? " · " + metric.asOfDate : ""}
          </dd>
          {metric.tooltip && (
            <dd className={styles.provenance}>{metric.tooltip}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

function FlowExplorer({ figure }: { figure: FlowFigure }) {
  const [active, setActive] = useState(0);
  const detailId = useId();
  const current = figure.entries[active]!;
  return (
    <>
      <ol className={styles.flow}>
        {figure.entries.map((entry, index) => (
          <li key={entry.label}>
            <button
              type="button"
              aria-pressed={index === active}
              aria-controls={detailId}
              onClick={() => setActive(index)}
            >
              <span aria-hidden="true">{index + 1}</span>
              <strong>{entry.label}</strong>
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.flowDetail} id={detailId} aria-live="polite">
        <strong>{current.label}</strong>
        <p>{current.detail}</p>
      </div>
    </>
  );
}

function StudyFigure({
  figure,
  grouping,
}: {
  figure: CaseStudyFigure;
  grouping: NumberGrouping;
}) {
  const maxValue =
    figure.kind === "bars"
      ? Math.max(...figure.entries.map((entry) => entry.value), 1)
      : 1;
  return (
    <figure className={styles.figure} data-kind={figure.kind}>
      <figcaption>
        <strong>{figure.title}</strong>
      </figcaption>
      {figure.kind === "flow" ? (
        <FlowExplorer figure={figure} />
      ) : (
        <ul className={styles.bars}>
          {figure.entries.map((entry) => (
            <li key={entry.label}>
              <div className={styles.barLabel}>
                <strong>{entry.label}</strong>
                <span className="mono">
                  {figure.unit === "INR_CR"
                    ? formatCurrencyCr(entry.value, grouping)
                    : formatNumber(entry.value, grouping) + "%"}
                </span>
              </div>
              <div className={styles.barTrack} aria-hidden="true">
                <div style={{ width: (100 * entry.value) / maxValue + "%" }} />
              </div>
              {entry.detail && <small>{entry.detail}</small>}
            </li>
          ))}
        </ul>
      )}
      <small className={styles.figureNote}>{figure.note}</small>
    </figure>
  );
}

function StudyChapterBlock({
  block,
  grouping,
  introductory = false,
}: {
  block: Block;
  grouping: NumberGrouping;
  introductory?: boolean;
}) {
  return (
    <div className={styles.block}>
      <h3>{introductory ? "Study context" : block.title}</h3>
      {!introductory && <p className={styles.blockLead}>{block.summary}</p>}
      <div className={block.figures?.length ? styles.withFigures : undefined}>
        {block.figures && (
          <div className={styles.figures}>
            {block.figures.map((figure) => (
              <StudyFigure
                key={figure.title}
                figure={figure}
                grouping={grouping}
              />
            ))}
          </div>
        )}
        <ul className={styles.points}>
          {block.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      </div>
      {(block.metrics.length > 0 || !!block.sources?.length) && (
        <details className={styles.evidence}>
          <summary>Figures and sources</summary>
          <Metrics metrics={block.metrics} grouping={grouping} />
          {!!block.sources?.length && (
            <ul aria-label="Sources" className={styles.sources}>
              {block.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url}>{source.title}</a>
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </div>
  );
}

function LearningCheck({ flow }: { flow: FlowFigure }) {
  const [selected, setSelected] = useState<string>();
  const heading = useId();
  const prompt = useId();
  const answer = flow.entries[1]!;
  const options = flow.entries.slice(1, 4).reverse();
  return (
    <aside className={styles.check} aria-labelledby={heading}>
      <h3 id={heading}>Quick check</h3>
      <p id={prompt}>
        Which step comes after “{flow.entries[0]!.label}” in this business flow?
      </p>
      <div className={styles.answers} role="group" aria-labelledby={prompt}>
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={selected === option.label}
            data-result={
              selected === option.label
                ? option.label === answer.label
                  ? "correct"
                  : "retry"
                : undefined
            }
            onClick={() => setSelected(option.label)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className={styles.feedback} role="status">
        {selected &&
          (selected === answer.label
            ? "Correct. " + answer.detail
            : "Try again. Think about what the company does before it can earn or collect cash.")}
      </p>
    </aside>
  );
}

function StudyExercise({
  lesson,
  review,
}: {
  lesson: NonNullable<ReturnType<typeof caseStudyLesson>>;
  review: () => void;
}) {
  const [selected, setSelected] = useState<number>();
  const heading = useId();
  const prompt = useId();
  const correct = selected === lesson.answer;
  return (
    <aside className={styles.check} aria-labelledby={heading}>
      <h3 id={heading}>Try the case</h3>
      <p id={prompt}>{lesson.question}</p>
      <div
        className={styles.exerciseAnswers}
        role="group"
        aria-labelledby={prompt}
      >
        {lesson.choices.map((choice, index) => (
          <button
            key={choice.label}
            type="button"
            aria-pressed={selected === index}
            data-result={
              selected === index ? (correct ? "correct" : "retry") : undefined
            }
            onClick={() => setSelected(index)}
          >
            {choice.label}
          </button>
        ))}
      </div>
      <div role="status" className={styles.exerciseFeedback}>
        {selected !== undefined && (
          <p>
            <strong>{correct ? "Good call." : "Consider this."}</strong>{" "}
            {lesson.choices[selected]!.explanation}
          </p>
        )}
      </div>
      <details
        className={styles.lessonEvidence}
        open={selected !== undefined || undefined}
      >
        <summary>Review the evidence</summary>
        <p>{lesson.evidence}</p>
        <div className={styles.lessonActions}>
          <button type="button" className={styles.chapterLink} onClick={review}>
            Open supporting chapter <span aria-hidden="true">→</span>
          </button>
          {lesson.source && (
            <a href={lesson.source.url}>{lesson.source.title}</a>
          )}
        </div>
      </details>
    </aside>
  );
}

function StudyReader({
  record,
  grouping,
}: {
  record: RecordWithStudy;
  grouping: NumberGrouping;
}) {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabList = useRef<HTMLDivElement>(null);
  const { blocks, executiveSnapshot, disclaimer } = record.content;
  const lesson = caseStudyLesson(record);
  const flow = blocks.cashEngine.figures?.find(
    (figure): figure is FlowFigure => figure.kind === "flow",
  );
  const canQuiz =
    flow &&
    flow.entries.length >= 3 &&
    new Set(flow.entries.map((entry) => entry.label)).size ===
      flow.entries.length;

  function openChapter(index: number, scroll = false) {
    setActive(index);
    const list = tabList.current;
    list?.querySelectorAll("button")[index]?.focus({ preventScroll: true });
    if (scroll) list?.scrollIntoView({ block: "start" });
  }

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = chapters.length - 1;
    const next = (
      {
        ArrowLeft: index === 0 ? last : index - 1,
        ArrowRight: index === last ? 0 : index + 1,
        Home: 0,
        End: last,
      } as Record<string, number>
    )[event.key];
    if (next === undefined) return;
    event.preventDefault();
    openChapter(next);
  }

  return (
    <>
      <div className={styles.reader}>
        <div
          className={styles.tabs}
          ref={tabList}
          role="tablist"
          aria-label="Study chapters"
        >
          {chapters.map((chapter, index) => (
            <button
              key={chapter.key}
              type="button"
              role="tab"
              id={id + chapter.key}
              data-chapter={chapter.key}
              aria-selected={active === index}
              aria-controls={id + chapter.key + "panel"}
              aria-label={chapter.label}
              tabIndex={active === index ? 0 : -1}
              onClick={() => setActive(index)}
              onKeyDown={(event) => moveTab(event, index)}
            >
              <span className={styles.chapterIcon} aria-hidden="true" />
              <span className={styles.chapterCardLabel}>
                <strong>{chapter.label}</strong>
                <small>{chapter.hint}</small>
              </span>
            </button>
          ))}
        </div>
        {chapters.map((chapter, index) => (
          <div
            key={chapter.key}
            className={styles.panel}
            data-chapter={chapter.key}
            role="tabpanel"
            tabIndex={0}
            hidden={active !== index}
            id={id + chapter.key + "panel"}
            aria-labelledby={id + chapter.key}
          >
            {chapter.sections.map((section) => (
              <StudyChapterBlock
                key={section}
                block={blocks[section]}
                grouping={grouping}
                introductory={section === "coreThesis"}
              />
            ))}
            {chapter.key === "lessons" &&
              (lesson ? (
                <StudyExercise
                  lesson={lesson}
                  review={() =>
                    openChapter(
                      chapters.findIndex((item) => item.key === lesson.chapter),
                      true,
                    )
                  }
                />
              ) : (
                canQuiz && <LearningCheck flow={flow} />
              ))}
            {chapters[index + 1] && (
              <div className={styles.chapterFooter}>
                <button
                  type="button"
                  className={styles.chapterLink}
                  onClick={() => openChapter(index + 1, true)}
                >
                  Next chapter · {chapters[index + 1]!.label}{" "}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <details className={styles.snapshot}>
        <summary>Financial snapshot</summary>
        <Metrics metrics={executiveSnapshot} grouping={grouping} />
      </details>
      <p className={styles.disclaimer}>{disclaimer}</p>
    </>
  );
}

export function CompanyCaseStudy({ symbol }: { symbol: string }) {
  const { grouping } = useAppSettings();
  const section = useRef<HTMLElement>(null);
  const study = useQuery({
    queryKey: ["company-case-study", symbol],
    queryFn: ({ signal }) => api.getCaseStudy(symbol, signal),
  });
  useEffect(() => {
    if (window.location.hash === "#case-study")
      section.current?.scrollIntoView({ behavior: "instant" });
  }, [symbol]);

  const record = study.data?.published ? study.data.caseStudy : null;
  return (
    <section
      id="case-study"
      ref={section}
      className={styles.section}
      aria-labelledby="case-study-title"
    >
      <header className={record ? styles.cover : styles.header}>
        <div className={styles.coverCopy}>
          <h2 id="case-study-title">Case Study</h2>
          {record && (
            <>
              <p className={styles.companyName}>{record.companyName}</p>
              <p className={styles.lead}>
                {record.content.blocks.coreThesis.summary}
              </p>
              <p className={styles.meta}>
                {record.content.briefingThrough ? (
                  <>
                    Business update through{" "}
                    <time dateTime={record.content.briefingThrough}>
                      {record.content.briefingThrough}
                    </time>{" "}
                    · Annual statements through{" "}
                    <time dateTime={record.asOfDate}>{record.asOfDate}</time>
                  </>
                ) : (
                  <>
                    {basisLabels[record.accountingBasis]} · Through{" "}
                    <time dateTime={record.asOfDate}>{record.asOfDate}</time> ·{" "}
                    {record.source}
                  </>
                )}
              </p>
            </>
          )}
        </div>
        {record && (
          <div className={styles.coverArt}>
            <Image
              src="/assets/case-study-editorial.webp"
              alt=""
              width={1056}
              height={704}
              unoptimized
            />
          </div>
        )}
      </header>
      {record ? (
        <StudyReader key={symbol} record={record} grouping={grouping} />
      ) : study.isPending ? (
        <div
          aria-label="Loading company case study"
          className={styles.empty}
          role="status"
        >
          <Skeleton height={76} />
        </div>
      ) : study.isError ? (
        <div className={styles.empty}>
          <ErrorState
            title="Case study unavailable"
            message="The case study could not be loaded."
            onRetry={() => void study.refetch()}
          />
        </div>
      ) : (
        <p className={styles.empty}>
          A case study for {symbol} hasn’t been published yet.
        </p>
      )}
    </section>
  );
}
