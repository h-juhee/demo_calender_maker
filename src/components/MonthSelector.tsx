import { SCHEDULE_PERIODS } from '../types/schedule';
import styles from './MonthSelector.module.css';

interface MonthSelectorProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}

export default function MonthSelector({ year, month, onChange }: MonthSelectorProps) {
  return (
    <div className={styles.row}>
      <div className={styles.field}>
        <span className={styles.label} id="schedule-year-label">제작 연도</span>
        <div className={styles.yearStepper} role="group" aria-labelledby="schedule-year-label">
          <output className={styles.yearValue}>{year}년</output>
        </div>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="schedule-month">제작 월</label>
        <div className={styles.selectWrap}>
          <select
            id="schedule-month"
            className={styles.select}
            value={month}
            onChange={(event) => {
              const period = SCHEDULE_PERIODS.find((item) => item.month === Number(event.target.value));
              if (period) onChange(period.year, period.month);
            }}
          >
            {SCHEDULE_PERIODS.map(({ month: m }) => (
              <option key={m} value={m}>{m}월</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
