import type { DateSchedule, DateScheduleEntry } from '../types/schedule';
import { SCHEDULE_TYPE_META } from '../types/schedule';
import { scheduleTypeIsClosedLike } from './scheduleUtils';

function getSubmissionEntries(schedule: DateSchedule): DateScheduleEntry[] {
  return [schedule, ...(schedule.additionalSchedules ?? [])].filter((entry) => (
    !entry.hideBadge && (
      entry.type !== 'open' || Boolean(entry.startTime) || Boolean(entry.endTime)
      || Boolean(entry.label) || Boolean(entry.holidayName)
    )
  ));
}

function formatEntry(date: string, entry: DateScheduleEntry): string {
  const day = Number(date.slice(-2));
  const label = entry.holidayName ?? entry.label;
  const dayLabel = label ? `${day}일(${label})` : `${day}일`;
  const time = [entry.startTime, entry.endTime].filter(Boolean).join('~');
  return `${dayLabel}: ${SCHEDULE_TYPE_META[entry.type].shortLabel}${time ? ` · ${time}` : ''}`;
}

export function isChangedSchedule(schedule: DateSchedule): boolean {
  return getSubmissionEntries(schedule).length > 0;
}

export function formatScheduleData(schedules: DateSchedule[]): string {
  return schedules.flatMap((schedule) => getSubmissionEntries(schedule)
    .map((entry) => formatEntry(schedule.date, entry))).join('\n');
}

export function formatClosedDates(schedules: DateSchedule[]): string {
  return schedules.filter((schedule) => getSubmissionEntries(schedule)
    .some((entry) => scheduleTypeIsClosedLike(entry.type)))
    .map((schedule) => `${Number(schedule.date.slice(-2))}일`).join(', ');
}

export function formatClosedScheduleDetails(schedules: DateSchedule[]): string {
  return schedules.flatMap((schedule) => getSubmissionEntries(schedule)
    .filter((entry) => scheduleTypeIsClosedLike(entry.type))
    .map((entry) => formatEntry(schedule.date, entry))).join('\n');
}
