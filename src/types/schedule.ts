import type { FontId, FontWeight } from './font';
import type { OutputFormat } from './outputFormat';

export type ScheduleType =
  | 'closed'
  | 'vacation'
  | 'morningClosed'
  | 'afternoonClosed'
  | 'seminarClosed'
  | 'shortened'
  | 'night'
  | 'saturday'
  | 'sunday'
  | 'pediatric'
  | 'custom'
  | 'open';

export type CalendarLabelStyle = 'korean' | 'english' | 'hanja' | 'japanese';
export type TitleTextStyle = 'outline' | 'filled';

export type EditableLayerId = 'title' | 'subtitle' | 'secondarySubtitle' | 'hospital' | 'clinicHours' | 'calendar';

export interface LayerEdit {
  x?: number;
  y?: number;
  fontSize?: number;
  fontId?: FontId;
  fontWeight?: FontWeight;
  color?: string;
  /** Character ranges that override the layer's text color and relative size. */
  textColorRanges?: Array<{
    start: number;
    end: number;
    color?: string;
    fontScale?: number;
    fontWeight?: FontWeight;
  }>;
  outlineColor?: string;
  text?: string;
  scale?: number;
  hidden?: boolean;
  /** Two-column clinic-hours layout gap in render pixels. */
  clinicHoursColumnGap?: number;
  /** Single-column clinic-hours row gap in render pixels. */
  clinicHoursRowGap?: number;
}

export type DesignEdits = Partial<Record<EditableLayerId, LayerEdit>>;

export interface DateScheduleEntry {
  type: ScheduleType;
  /** Automatic holiday name displayed above its closure badge as one schedule. */
  holidayName?: string;
  /** 자동 공휴일명의 기본 글자 크기에 대한 비율(%). */
  holidayNameScale?: number;
  /** 출력 규격별 공휴일명 글자 크기(px). */
  holidayNameFontSizeByFormat?: Partial<Record<OutputFormat, number>>;
  /** 반복 요일 규칙에서 계산되어 붙은 항목인지 나타내는 런타임 표식입니다. */
  isRecurring?: boolean;
  /** 일정 라벨에만 적용하는 선택 색상. 비워두면 유형별 기본색을 사용합니다. */
  badgeColor?: string;
  startTime?: string; // HH:mm, shortened schedule start time
  endTime?: string; // HH:mm, shortened 유형일 때만 사용
  showTimeBadge?: boolean; // 공휴일 진료 시간 배지 배경 표시 여부
  fillBadge?: boolean; // 일정 라벨 배지 배경 채우기 여부 (기본 true, false면 배경 없이 텍스트만 표시)
  /** 배지를 채웠을 때(fillBadge !== false) 글자색 오버라이드. 비워두면 흰색. 배지를 채우지 않을 때는 badgeColor가 글자색으로 쓰입니다. */
  labelTextColor?: string;
  /** 일정 라벨 글자 크기(px) 직접 지정. 출력 규격마다 기본 크기가 달라서 규격별로 따로 저장합니다. 비워두면 해당 규격의 기본 크기를 따릅니다. */
  labelFontSizeByFormat?: Partial<Record<OutputFormat, number>>;
  /** 일정 라벨 글자 두께 직접 지정. 비워두면 기본 두께(600, semibold)를 따릅니다. */
  labelFontWeight?: FontWeight;
  hideBadge?: boolean;
  label?: string;
  /** 날짜 일정 설정 모달에서 "여러 날짜에 한 번에 적용"으로 지정한 마지막 종료일입니다. 시작일(해당 날짜)부터 이 날짜까지 같은 일정을 다시 열어 이어서 편집할 수 있도록 origin 날짜에만 저장합니다. */
  rangeEnd?: string;
  /** 여러 날짜에 한 번에 적용한 날짜 목록입니다. 원본 날짜의 항목에만 저장합니다. */
  applyDates?: string[];
  /** true면 같은 주에 인접한 날짜의 동일한 일정과 배지를 하나로 이어붙이지 않고 날짜마다 따로 표시합니다. */
  noMerge?: boolean;
  /** "여러 날짜에 한 번에 적용"으로 전파된 항목의 출처를 식별하는 내부 값(origin 날짜#항목 id). 같은 시리즈만 안전하게 교체하고 다른 날짜의 기존 일정은 덮어쓰지 않기 위해 사용합니다. */
  seriesId?: string;
}

export interface DateSchedule extends DateScheduleEntry {
  /** 해당 날짜의 자동 공휴일명만 숨깁니다. 기존 저장 데이터는 기본 표시합니다. */
  hideHolidayName?: boolean;
  /** 자동 공휴일명 글자색. 비워두면 기본 빨간색을 사용합니다. */
  holidayNameColor?: string;
  /** 공휴일 날짜 숫자색. 비워두면 기존 공휴일 기본색을 사용합니다. */
  holidayDateColor?: string;
  date: string; // YYYY-MM-DD
  /** 같은 날짜에 추가로 표시할 일정입니다. 첫 일정과 합쳐 최대 3개까지 사용합니다. */
  additionalSchedules?: DateScheduleEntry[];
  /** 해당 날짜에서만 자동 반복 일정 유형을 제외합니다. */
  suppressedRecurringTypes?: ScheduleType[];
}

export interface HospitalInfo {
  id: string;
  name: string;
  directorName?: string;
  enteredName?: string;
  clientId?: string;
  clientName?: string;
  logoUrl?: string;
  logoFileName?: string;
  /** IndexedDB에 저장된 사용자 로고를 찾기 위한 식별자입니다. */
  logoAssetId?: string;
  /** 기존 작업을 다시 열 때 서버의 최초 로고보다 로컬에서 변경한 로고를 우선하기 위한 시각입니다. */
  logoUpdatedAt?: string;
  displayMode?: 'name' | 'logo';
  primaryColor: string;
  /** UUID 기반 저장 체계로 생성되거나 이전된 병원 정보의 버전입니다. */
  storageVersion?: 2;
  /** 기존 병원 ID에 저장된 IndexedDB 배경을 이전할 때만 임시로 사용합니다. */
  legacyBackgroundHospitalId?: string;
}

export interface ScheduleFormData {
  hospitalId: string;
  year: number;
  month: number; // 1-12
  recurringClosedDays: number[]; // 0=일 ... 6=토
  recurringClosedNoMerge: boolean;
  recurringNightDays: number[]; // 0=일 ... 6=토
  recurringNightNoMerge: boolean;
  recurringSaturday?: boolean;
  saturdayDates?: string[]; // YYYY-MM-DD. undefined preserves the legacy weekly setting.
  recurringNone?: Partial<Record<'closed' | 'night' | 'saturday', boolean>>;
  dateSchedules: DateSchedule[]; // 사용자가 개별적으로 지정한 날짜만 포함
  vacationStart?: string;
  vacationEnd?: string;
  /** 우측 휴가 설정에서 지정하는 휴가 뱃지 색상입니다. */
  vacationBadgeColor?: string;
  /** true면 휴가 기간을 이어붙이지 않고 날짜마다 개별 배지로 표시합니다. */
  vacationNoMerge?: boolean;
  templateId: TemplateId | null;
  /** 진료일정 이미지에 적용할 폰트. 과거에 저장된 데이터에는 없을 수 있어 선택 필드입니다. */
  fontId?: FontId;
  calendarLabelStyle?: CalendarLabelStyle;
  /** 과거 저장 데이터 호환용입니다. 현재는 값과 관계없이 날짜 옆에 표시합니다. */
  holidayNameBesideDate?: boolean;
  titleTextStyle?: TitleTextStyle;
  secondarySubtitleEnabled?: boolean;
  secondarySubtitleText?: string;
  nextMonthEvent?: string;
  requestDetails?: string;
  specialNotes?: string;
  outputSize?: string[];
  calendarMustInclude?: string;
  clinicHours?: ClinicHours;
  /** 미리보기에서 직접 조정한 레이어별 위치와 글자 스타일입니다. */
  designEditsByFormat?: Partial<Record<OutputFormat, DesignEdits>>;
  /** 규격별 저장 도입 전 데이터의 자동 이전을 위한 과거 필드입니다. */
  designEdits?: DesignEdits;
}

export interface ClinicHoursRow {
  id: string;
  days: number[];
  startTime: string;
  endTime: string;
  /** 자동으로 불러온 시간 옆에 표시하는 사용자 문구입니다. */
  inlineText?: string;
  inlineTextPosition?: 'afterDays' | 'afterTime' | 'below';
  /** 본문 글자 크기에 대한 비율(%). 출력 규격이 달라도 비율을 유지합니다. */
  inlineTextSize?: number;
  inlineTextWeight?: FontWeight;
  badgeLabel?: string;
  /** 진료 구분 배지의 사용자 지정 배경색입니다. */
  badgeColor?: string;
  /** 해당 요일 묶음 아래에 표시하는 휴게시간·저녁진료 등의 안내 문구입니다. */
  note?: string;
}

export interface ClinicHours {
  rows: ClinicHoursRow[];
  /** 진료시간 원문에 `수 휴진`처럼 명시된 정기 휴진 요일입니다. */
  closedDays?: number[];
  lunchStart: string;
  lunchEnd: string;
  /** 공통 점심시간이 적용되는 요일입니다. 비어 있으면 과거 데이터처럼 요일 구분 없이 표시합니다. */
  lunchDays?: number[];
  lunchIncludesHolidays?: boolean;
  /** 공통 점심시간과 다른 요일별 추가 점심시간입니다. */
  additionalLunchHours?: Array<{
    label?: string;
    belowMainLunch?: boolean;
    days: number[];
    startTime: string;
    endTime: string;
    includesHolidays?: boolean;
  }>;
  additionalLunchHoursEdited?: boolean;
  lunchDisabled?: boolean;
  hidden?: boolean;
  /** 예시값을 포함한 현재 진료시간을 사용자가 실제 운영시간으로 확인했는지 여부입니다. */
  confirmed?: boolean;
  /** 예시 기본값을 사용자가 직접 수정했는지 여부입니다. */
  userEdited?: boolean;
  note: string;
}

export interface OutputSizeMeta {
  id: string;
  label: string;
}

export const OUTPUT_SIZES: OutputSizeMeta[] = [
  { id: 'popup', label: '팝업' },
  { id: 'a4', label: 'A4' },
  { id: 'verticalDid', label: '세로 DID' },
  { id: 'horizontalDid', label: '가로 DID' },
];

export type TemplateId =
  | 'decemberA' | 'decemberB' | 'decemberC'
  | `january${'A' | 'B' | 'C' | 'D'}`;

export interface TemplateMeta {
  id: TemplateId;
  month: number;
  name: string;
  description: string;
  /** 템플릿 선택 카드 썸네일용 이미지. */
  previewImageUrl: string;
}

const DECEMBER_TEMPLATE_SET: Omit<TemplateMeta, 'month'>[] = [
  {
    id: 'decemberA',
    name: '시안 A',
    description: '12월 진료일정 시안 A',
    previewImageUrl: '/templates/december_A_preview.jpg',
  },
  {
    id: 'decemberB',
    name: '시안 B',
    description: '12월 진료일정 시안 B',
    previewImageUrl: '/templates/december_B_preview.jpg',
  },
  {
    id: 'decemberC',
    name: '시안 C',
    description: '12월 진료일정 시안 C',
    previewImageUrl: '/templates/december_C_preview.jpg',
  },
];

export const SCHEDULE_PERIODS = [{ year: 2026, month: 12 }, { year: 2027, month: 1 }] as const;

export const TEMPLATES: TemplateMeta[] = [
  ...(['A', 'B', 'C', 'D'] as const).map((variant) => ({
    id: `january${variant}` as const,
    name: `시안 ${variant}`,
    description: `1월 진료일정 시안 ${variant}`,
    month: 1,
    previewImageUrl: `/templates/january_${variant}_preview.jpg`,
  })),
  ...DECEMBER_TEMPLATE_SET.map((template) => ({ ...template, month: 12 })),
];

export const SCHEDULE_TYPE_META: Record<
  ScheduleType,
  { label: string; shortLabel: string; }
> = {
  closed: { label: '휴진', shortLabel: '휴진', },
  vacation: { label: '휴가', shortLabel: '휴가',  },
  morningClosed: { label: '오전 진료', shortLabel: '오전진료',},
  afternoonClosed: { label: '오후 진료', shortLabel: '오후진료' },
  seminarClosed: { label: '세미나 휴진', shortLabel: '세미나휴진' },
  shortened: { label: '공휴일 진료', shortLabel: '공휴일 진료',  },
  night: { label: '야간 진료', shortLabel: '야간진료', },
  saturday: { label: '토요일 진료', shortLabel: '토요일진료',  },
  sunday: { label: '일요일 진료', shortLabel: '일요일진료', },
  pediatric: { label: '소아 진료', shortLabel: '소아진료', },
  custom: { label: '직접 입력', shortLabel: '직접입력',  },
  open: { label: '정상 진료', shortLabel: '정상진료', },
};

/** 달력 라벨에 사용자 지정 색상이 없을 때 일정 유형별로 표시하는 기본색입니다. */
export const SCHEDULE_TYPE_DEFAULT_BADGE_COLOR: Record<ScheduleType, string> = {
  closed: '#dd4b4b',
  vacation: '#dd4b4b',
  morningClosed: '#E9773A',
  afternoonClosed: '#BA76F9',
  seminarClosed: '#dd4b4b',
  shortened: '#6AC24A',
  night: '#4779ca',
  saturday: '#6cb3d6',
  sunday: '#BF6CD5',
  pediatric: '#68B98C',
  custom: '#4779ca',
  open: '#6BAE89',
};
