import { DEFAULT_FONT_ID } from '../types/font';
import type { ScheduleFormData } from '../types/schedule';

const EMPTY_CLINIC_HOURS = {
  rows: [],
  lunchStart: '',
  lunchEnd: '',
  lunchDisabled: false,
  hidden: false,
  note: '',
};

export function resetScheduleSettings(formData: ScheduleFormData): ScheduleFormData {
  return {
    ...formData,
    recurringClosedDays: [],
    recurringClosedNoMerge: false,
    recurringNightDays: [],
    recurringSaturday: false,
    saturdayDates: [],
    recurringNone: {},
    recurringNightNoMerge: false,
    dateSchedules: [],
    vacationStart: undefined,
    vacationEnd: undefined,
    vacationBadgeColor: undefined,
    vacationNoMerge: false,
    clinicHours: { ...EMPTY_CLINIC_HOURS },
  };
}

export function resetDesignSettings(formData: ScheduleFormData): ScheduleFormData {
  return {
    ...formData,
    fontId: DEFAULT_FONT_ID,
    titleTextStyle: 'filled',
    holidayNameBesideDate: false,
    secondarySubtitleEnabled: false,
    secondarySubtitleText: '',
    designEditsByFormat: {},
    designEdits: {},
  };
}

export function resetCurrentMonthAll(formData: ScheduleFormData): ScheduleFormData {
  return {
    ...resetDesignSettings(resetScheduleSettings(formData)),
    templateId: null,
    nextMonthEvent: '',
    requestDetails: '',
    specialNotes: '',
    outputSize: [],
    calendarMustInclude: '',
  };
}
