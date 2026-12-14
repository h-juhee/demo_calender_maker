import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { ClinicHours, ClinicHoursRow, LayerEdit } from '../../types/schedule';
import type { OutputFormat } from '../../types/outputFormat';
import { getValidClinicHoursRows, hasValidLunchHours, getAdditionalBreakLabel, isValidAdditionalBreak } from '../../utils/clinicHoursUtils';
import styles from './ClinicHoursDisplay.module.css';
import { getFontOption } from '../../types/font';

const DEFAULT_COLUMN_GAPS: Partial<Record<OutputFormat, number>> = {
  instagram: 30,
  a4: 20,
  didHorizontal: 45,
  didVertical: 70,
};

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function RowText({ row, position }: { row: ClinicHoursRow; position: NonNullable<ClinicHoursRow['inlineTextPosition']> }) {
  if (!row.inlineText?.trim() || (row.inlineTextPosition ?? 'afterDays') !== position) return null;
  return <span className={styles.inlineText} style={{
    fontSize: `${Math.min(150, Math.max(50, row.inlineTextSize ?? 100)) / 100}em`,
    fontWeight: row.inlineTextWeight ?? 'var(--clinic-hours-font-weight, 700)',
    marginLeft: position === 'below' ? 0 : '0.25em',
  }}>{row.inlineText.trim()}</span>;
}

function formatDayGroup(days: number[], includesHolidays = false) {
  const orderedDays = DAY_ORDER.filter((day) => days.includes(day));
  let label = orderedDays.length === 5 && [1, 2, 3, 4, 5].every((day) => days.includes(day))
    ? '평일'
    : orderedDays.length === 2 && days.includes(6) && days.includes(0)
      ? '주말'
      : orderedDays.map((day) => DAY_LABELS[day]).join(', ');
  if (includesHolidays) label = [label, '공휴일'].filter(Boolean).join('·');
  return label;
}

interface ClinicHoursDisplayProps {
  value?: ClinicHours;
  outputFormat: OutputFormat;
  edit?: LayerEdit;
  selected?: boolean;
  defaultColor?: string;
  showSundayClosed?: boolean;
}

export default function ClinicHoursDisplay({ value, outputFormat, edit, selected, defaultColor, showSundayClosed = false }: ClinicHoursDisplayProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  const autoFit = outputFormat === 'didHorizontal' || outputFormat === 'a4Horizontal';
  useLayoutEffect(() => {
    const root = rootRef.current;
    const content = contentRef.current;
    if (!autoFit || !root || !content) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      // Layout dimensions ignore the preview's zoom and our fitting transform.
      const scale = Math.min(1, root.clientWidth / Math.max(1, content.scrollWidth));
      const height = content.offsetHeight * scale;
      setFit((previous) => previous.scale === scale && previous.height === height ? previous : { scale, height });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(content);
    measure();
    void document.fonts.ready.then(measure);
    return () => { active = false; observer.disconnect(); };
  }, [autoFit, outputFormat, value, edit, showSundayClosed]);
  if (outputFormat === 'square' || !value || value.hidden) return null;

  const rows = getValidClinicHoursRows(value);
  // 일요일 단독 휴진만 생략하고, 다른 요일과 함께 휴진하거나 명시적으로 표시하는 병원은 포함합니다.
  const includeSundayClosed = showSundayClosed || DAY_ORDER.some((day) => day !== 0 && value.closedDays?.includes(day));
  const closedDays = DAY_ORDER.filter((day) => (day !== 0 || includeSundayClosed) && value.closedDays?.includes(day));
  const scheduleItems = [
    ...rows.map((row) => ({
      kind: 'hours' as const,
      order: Math.min(...row.days.map((day) => DAY_ORDER.indexOf(day))),
      row,
    })),
    ...(closedDays.length > 0 ? [{
      kind: 'closed' as const,
      order: Math.min(...closedDays.map((day) => DAY_ORDER.indexOf(day))),
      days: closedDays,
    }] : []),
  ].sort((a, b) => a.order - b.order);
  const hasLunch = hasValidLunchHours(value);
  const additionalBreaks = (value.additionalLunchHours ?? []).filter(isValidAdditionalBreak);
  if (rows.length === 0 && !hasLunch && !additionalBreaks.length && !value.note.trim()) return null;

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${styles[outputFormat]} ${outputFormat === 'a4Horizontal' ? styles.a4 : ''}`}
      data-edit-layer="clinicHours"
      data-selected={selected || undefined}
      style={{
        transform: `translate(${outputFormat === 'a4Horizontal' ? 0 : edit?.x ?? 0}px, ${edit?.y ?? 0}px) scale(${edit?.scale ?? 1})`,
        transformOrigin: 'top left',
        color: edit?.color ?? defaultColor,
        fontSize: edit?.fontSize,
        height: autoFit && fit.height ? fit.height : undefined,
        fontFamily: edit?.fontId ? getFontOption(edit.fontId).family : undefined,
        '--clinic-hours-font-weight': edit?.fontWeight,
        '--clinic-hours-column-gap': `${edit?.clinicHoursColumnGap ?? DEFAULT_COLUMN_GAPS[outputFormat] ?? 0}px`,
        '--clinic-hours-row-gap': `${edit?.clinicHoursRowGap ?? 18}px`,
      } as CSSProperties}
    >
      <div ref={contentRef} className={styles.content} style={autoFit
        ? { transform: `scale(${fit.scale})`, transformOrigin: 'top left' } : undefined}>
      <div className={styles.grid} data-clinic-hours-grid>
        {scheduleItems.map((item) => item.kind === 'hours' ? (
          <div className={styles.item} key={item.row.id}>
            <div className={styles.itemMain}>
              <strong>
                {DAY_ORDER.filter((day) => item.row.days.includes(day)).map((day) => DAY_LABELS[day]).join(', ')}
                <RowText row={item.row} position="afterDays" />
              </strong>
              <span>{item.row.startTime} ~ {item.row.endTime}</span>
              <RowText row={item.row} position="afterTime" />
              {item.row.badgeLabel?.trim() && (
                <em style={{ backgroundColor: item.row.badgeColor }}>{item.row.badgeLabel.trim()}</em>
              )}
            </div>
            <RowText row={item.row} position="below" />
            {item.row.note?.trim() && <small className={styles.itemNote}>({item.row.note.trim()})</small>}
          </div>
        ) : (
          <div className={styles.item} key="closed-days">
            <div className={styles.itemMain}>
              <strong>{item.days.map((day) => DAY_LABELS[day]).join(', ')}</strong>
              <span>휴진</span>
            </div>
          </div>
        ))}
        {hasLunch && (
          <div className={styles.item}>
            <div className={styles.itemMain}>
              <strong>
                {value.lunchDays?.length
                  ? `${formatDayGroup(value.lunchDays, value.lunchIncludesHolidays)} 점심시간`
                  : '점심시간'}
              </strong>
              <span>{value.lunchStart} ~ {value.lunchEnd}</span>
            </div>
          </div>
        )}
        {additionalBreaks.map((lunch, index) => (
          <div className={styles.item} key={`additional-lunch-${index}`}
            style={lunch.belowMainLunch && hasLunch && outputFormat !== 'a4Horizontal'
              ? { gridColumn: scheduleItems.length % 2 + 1 } : undefined}>
            <div className={styles.itemMain}>
              <strong>{formatDayGroup(lunch.days, lunch.includesHolidays)} {getAdditionalBreakLabel(lunch)}</strong>
              <span>{lunch.startTime} ~ {lunch.endTime}</span>
            </div>
          </div>
        ))}
      </div>
      {value.note.trim() && <p>*{value.note.trim().replace(/^\*/, '')}</p>}
      </div>
    </div>
  );
}
