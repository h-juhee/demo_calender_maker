import JanuaryTemplate from './templates/JanuaryTemplate';
import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import HexColorInput from './HexColorInput';
import { applyTextColorRange, applyTextStyleRange } from '../utils/textColorRanges';
import type { CalendarCell } from '../utils/scheduleUtils';
import { getCalendarSubtitle, getCalendarTitle } from '../utils/scheduleUtils';
import type {
  DateSchedule,
  DesignEdits,
  EditableLayerId,
  HospitalInfo,
  ScheduleFormData,
  TemplateId,
} from '../types/schedule';
import { DEFAULT_FONT_ID, getFontOption, type FontId, type FontWeight } from '../types/font';
import { ensureFontLoaded } from '../utils/fontLoader';
import { DecemberATemplate, DecemberBTemplate, DecemberCTemplate } from './templates/DecemberTemplates';
import Modal from './Modal';
import FontSelector from './FontSelector';
import styles from './SchedulePreview.module.css';
import { getOutputFormatMeta, type OutputFormat } from '../types/outputFormat';
import { getClinicHoursWithExample, hasRenderableClinicHours } from '../utils/clinicHoursUtils';

interface SchedulePreviewProps {
  hospital: HospitalInfo;
  formData: ScheduleFormData;
  designEdits: DesignEdits;
  calendarMatrix: CalendarCell[][];
  resolvedByDate: Map<string, DateSchedule>;
  onDateClick?: (dateKey: string) => void;
  outputFormat: OutputFormat;
  onDesignEditsChange: (edits: DesignEdits) => void;
  customBackgroundUrl?: string;
  customBackgroundFileName?: string;
  useTransparentTemplateBackground?: boolean;
  onCustomBackgroundSelect: (file: File) => Promise<void>;
  onCustomBackgroundRemove: () => Promise<void>;
  onResetSchedule: () => void;
  onResetDesign: () => Promise<void>;
  onResetAll: () => Promise<void>;
  activeEditor: 'background' | 'elements' | null;
  settingsPanelVisible: boolean;
  settingsContent: ReactNode;
  standardPanelContent: ReactNode;
  settingsFooter?: ReactNode;
  hospitalLogoEditor: ReactNode;
  titleStyleEditor: ReactNode;
  previewHeader: ReactNode;
  previewFooter: ReactNode;
  showMobileSettingsFooter?: boolean;
  onOpenElements: () => void;
  onOpenClinicHours: () => void;
  requireClinicHoursConfirmation?: boolean;
  designEditingEnabled?: boolean;
  onHospitalDisplayModeChange: (mode: 'name' | 'logo') => void;
  onSecondarySubtitleEnabledChange: (enabled: boolean) => void;
  onSecondarySubtitleTextChange: (text: string) => void;
}

type VisibleLayerId = EditableLayerId;

const LAYER_LABELS: Record<VisibleLayerId, string> = {
  title: '제목',
  subtitle: '부제목',
  secondarySubtitle: '추가 부제목',
  hospital: '병원 표시',
  clinicHours: '진료시간',
  calendar: '달력',
};

const TEMPLATE_COMPONENTS: Record<TemplateId, typeof DecemberATemplate> = {
  januaryA: (props) => <JanuaryTemplate {...props} variant="A" />,
  januaryB: (props) => <JanuaryTemplate {...props} variant="B" />,
  januaryC: (props) => <JanuaryTemplate {...props} variant="C" />,
  januaryD: (props) => <JanuaryTemplate {...props} variant="D" />,
  decemberA: DecemberATemplate,
  decemberB: DecemberBTemplate,
  decemberC: DecemberCTemplate,
};

const DEFAULT_FONT_SIZES: Record<OutputFormat, Record<VisibleLayerId, number>> = {
  square: { title: 96, subtitle: 26, secondarySubtitle: 22, hospital: 30, clinicHours: 32, calendar: 0 },
  instagram: { title: 92, subtitle: 28, secondarySubtitle: 24, hospital: 40, clinicHours: 30, calendar: 0 },
  a4: { title: 100, subtitle: 36, secondarySubtitle: 30, hospital: 65, clinicHours: 36, calendar: 0 },
  a4Horizontal: { title: 142, subtitle: 36, secondarySubtitle: 30, hospital: 62, clinicHours: 38, calendar: 0 },
  didHorizontal: { title: 190, subtitle: 64, secondarySubtitle: 48, hospital: 70, clinicHours: 54, calendar: 0 },
  didVertical: { title: 175, subtitle: 56, secondarySubtitle: 44, hospital: 75, clinicHours: 54, calendar: 0 },
};

const MAX_BACKGROUND_SIZE = 10 * 1024 * 1024;
const ACCEPTED_BACKGROUND_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_DESIGN_HISTORY = 50;
const MAX_FONT_SIZE = 500;
const CANVAS_EDIT_HINT_KEY = 'demo-calendar:canvas-edit-hint-seen';
const CALENDAR_DRAG_HINT_KEY = 'demo-calendar:calendar-drag-hint-seen';
const TRANSPARENT_BACKGROUND_URL = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
const DEFAULT_TITLE_OUTLINE_COLORS: Partial<Record<TemplateId, string>> = {
};

const CLINIC_HOURS_COLUMN_GAP_CONFIG: Partial<Record<OutputFormat, {
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}>> = {
  instagram: { min: 0, max: 240, step: 2, defaultValue: 30 },
  a4: { min: 0, max: 280, step: 2, defaultValue: 20 },
  didHorizontal: { min: 0, max: 500, step: 5, defaultValue: 45 },
  didVertical: { min: 0, max: 500, step: 5, defaultValue: 70 },
};

const A4_HORIZONTAL_ROW_GAP_CONFIG = { min: 0, max: 120, step: 2, defaultValue: 18 };

function copyDesignEdits(edits: DesignEdits | undefined): DesignEdits {
  return Object.fromEntries(
    Object.entries(edits ?? {}).map(([id, edit]) => [id, {
      ...edit,
      textColorRanges: edit.textColorRanges?.map((range) => ({ ...range })),
    }]),
  ) as DesignEdits;
}

function designEditsAreEqual(left: DesignEdits, right: DesignEdits): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function isTextEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable
    || Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

const SchedulePreview = forwardRef<HTMLDivElement, SchedulePreviewProps>(function SchedulePreview(
  {
    hospital,
    formData,
    designEdits,
    calendarMatrix,
    resolvedByDate,
    onDateClick,
    outputFormat,
    onDesignEditsChange,
    customBackgroundUrl,
    customBackgroundFileName,
    useTransparentTemplateBackground = false,
    onCustomBackgroundSelect,
    onCustomBackgroundRemove,
    onResetSchedule,
    onResetDesign,
    onResetAll,
    activeEditor,
    settingsPanelVisible,
    settingsContent,
    standardPanelContent,
    settingsFooter,
    hospitalLogoEditor,
    titleStyleEditor,
    previewHeader,
    previewFooter,
    showMobileSettingsFooter = false,
    onOpenElements,
    onOpenClinicHours,
    requireClinicHoursConfirmation = false,
    designEditingEnabled = true,
    onHospitalDisplayModeChange,
    onSecondarySubtitleEnabledChange,
    onSecondarySubtitleTextChange,
  },
  ref,
) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const inlineEditOriginalRef = useRef('');
  const selectedTextRangeRef = useRef<{
    layer: EditableLayerId;
    start: number;
    end: number;
  } | null>(null);
  const [selectedTextRange, setSelectedTextRange] = useState<{
    layer: EditableLayerId;
    start: number;
    end: number;
  } | null>(null);
  const [textColorPopover, setTextColorPopover] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const currentDesignEditsRef = useRef<DesignEdits>(copyDesignEdits(designEdits));
  const currentOutputFormatRef = useRef(outputFormat);
  const undoStackRef = useRef<DesignEdits[]>([]);
  const redoStackRef = useRef<DesignEdits[]>([]);
  const [fitScale, setFitScale] = useState(1);
  const [selectedLayer, setSelectedLayer] = useState<VisibleLayerId>('title');
  const [canvasElementSelected, setCanvasElementSelected] = useState(true);
  const [expandedLayer, setExpandedLayer] = useState<VisibleLayerId | null>('title');
  const [selectionOverlay, setSelectionOverlay] = useState<{
    left: number;
    top: number;
    hintAlign: 'left' | 'right';
    hintBelow: boolean;
  } | null>(null);
  const [clinicHoursGapHandle, setClinicHoursGapHandle] = useState<{
    left: number;
    top: number;
    height: number;
  } | null>(null);
  const clinicHoursGapDragRef = useRef<{ startX: number; startGap: number } | null>(null);
  const [clinicHoursRowGapHandle, setClinicHoursRowGapHandle] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const clinicHoursRowGapDragRef = useRef<{ startY: number; startGap: number } | null>(null);
  const [showCanvasEditHint, setShowCanvasEditHint] = useState(() => {
    try {
      return localStorage.getItem(CANVAS_EDIT_HINT_KEY) !== 'true';
    } catch {
      return true;
    }
  });
  const [showCalendarDragHint, setShowCalendarDragHint] = useState(false);
  const [calendarResetUndo, setCalendarResetUndo] = useState<DesignEdits | null>(null);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);
  const [resetConfirm, setResetConfirm] = useState<'schedule' | 'design' | 'all' | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const format = getOutputFormatMeta(outputFormat);
  const renderWidth = format.renderWidth ?? format.width;
  const renderHeight = format.renderHeight ?? format.height;
  const hidesClinicHours = outputFormat === 'square';
  const visibleLayerIds = (Object.keys(LAYER_LABELS) as VisibleLayerId[])
    .filter((id) => !hidesClinicHours || id !== 'clinicHours');
  const displayedClinicHours = hidesClinicHours
    ? formData.clinicHours
    : getClinicHoursWithExample(formData.clinicHours);
  const shouldCheckClinicHours = !hidesClinicHours || requireClinicHoursConfirmation;
  const usesExampleClinicHours = shouldCheckClinicHours && !hasRenderableClinicHours(formData.clinicHours);
  const needsClinicHoursConfirmation = shouldCheckClinicHours && !formData.clinicHours?.confirmed;
  const scale = fitScale;

  const dismissCanvasEditHint = useCallback(() => {
    setShowCanvasEditHint(false);
    try {
      localStorage.setItem(CANVAS_EDIT_HINT_KEY, 'true');
    } catch {
      // 저장소를 사용할 수 없는 환경에서는 현재 화면에서만 숨깁니다.
    }
  }, []);

  const revealCalendarDragHint = useCallback(() => {
    try {
      if (localStorage.getItem(CALENDAR_DRAG_HINT_KEY) === 'true') return;
      localStorage.setItem(CALENDAR_DRAG_HINT_KEY, 'true');
    } catch {
      // 저장소를 사용할 수 없는 환경에서도 현재 화면에서는 안내를 표시합니다.
    }
    setShowCalendarDragHint(true);
    window.setTimeout(() => setShowCalendarDragHint(false), 2600);
  }, []);

  useLayoutEffect(() => {
    if (!canvasElementSelected) {
      setSelectionOverlay(null);
      return;
    }
    const box = wrapperRef.current?.querySelector<HTMLElement>(`.${styles.scaledBox}`);
    const target = wrapperRef.current?.querySelector<HTMLElement>(`[data-edit-layer="${selectedLayer}"]`);
    if (!box || !target) return;

    const update = () => {
      const boxRect = box.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const actionWidth = 86;
      const actionHeight = 34;
      const preferredLeft = targetRect.right - boxRect.left + 8;
      const left = Math.max(8, Math.min(preferredLeft, boxRect.width - actionWidth - 8));
      const preferredTop = targetRect.top - boxRect.top - actionHeight - 8;
      const top = preferredTop >= 8
        ? preferredTop
        : Math.min(targetRect.top - boxRect.top + 8, boxRect.height - actionHeight - 8);
      setSelectionOverlay({
        left,
        top: Math.max(8, top),
        hintAlign: left + 280 <= boxRect.width ? 'left' : 'right',
        hintBelow: Math.max(8, top) < 58,
      });
    };

    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [canvasElementSelected, designEdits, outputFormat, scale, selectedLayer]);

  useLayoutEffect(() => {
    if (
      !designEditingEnabled
      || !canvasElementSelected
      || selectedLayer !== 'clinicHours'
      || !CLINIC_HOURS_COLUMN_GAP_CONFIG[outputFormat]
    ) {
      setClinicHoursGapHandle(null);
      return;
    }

    const box = wrapperRef.current?.querySelector<HTMLElement>(`.${styles.scaledBox}`);
    const target = wrapperRef.current?.querySelector<HTMLElement>('[data-edit-layer="clinicHours"]');
    const grid = target?.querySelector<HTMLElement>('[data-clinic-hours-grid]');
    const firstItem = grid?.children[0] as HTMLElement | undefined;
    const secondItem = grid?.children[1] as HTMLElement | undefined;
    if (!box || !target || !grid || !firstItem || !secondItem) {
      setClinicHoursGapHandle(null);
      return;
    }

    const update = () => {
      const boxRect = box.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const firstRect = firstItem.getBoundingClientRect();
      const secondRect = secondItem.getBoundingClientRect();
      setClinicHoursGapHandle({
        left: ((firstRect.right + secondRect.left) / 2) - boxRect.left,
        top: targetRect.top - boxRect.top,
        height: targetRect.height,
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(target);
    observer.observe(grid);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [canvasElementSelected, designEditingEnabled, designEdits, outputFormat, scale, selectedLayer, formData.templateId, formData.clinicHours]);

  useLayoutEffect(() => {
    if (
      !designEditingEnabled
      || !canvasElementSelected
      || selectedLayer !== 'clinicHours'
      || outputFormat !== 'a4Horizontal'
    ) {
      setClinicHoursRowGapHandle(null);
      return;
    }

    const box = wrapperRef.current?.querySelector<HTMLElement>(`.${styles.scaledBox}`);
    const target = wrapperRef.current?.querySelector<HTMLElement>('[data-edit-layer="clinicHours"]');
    const grid = target?.querySelector<HTMLElement>('[data-clinic-hours-grid]');
    const firstItem = grid?.children[0] as HTMLElement | undefined;
    const secondItem = grid?.children[1] as HTMLElement | undefined;
    if (!box || !target || !grid || !firstItem || !secondItem) {
      setClinicHoursRowGapHandle(null);
      return;
    }

    const update = () => {
      const boxRect = box.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const firstRect = firstItem.getBoundingClientRect();
      const secondRect = secondItem.getBoundingClientRect();
      setClinicHoursRowGapHandle({
        left: targetRect.left - boxRect.left,
        top: ((firstRect.bottom + secondRect.top) / 2) - boxRect.top,
        width: targetRect.width,
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(target);
    observer.observe(grid);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [canvasElementSelected, designEditingEnabled, designEdits, outputFormat, scale, selectedLayer, formData.templateId, formData.clinicHours]);

  useEffect(() => {
    const formatChanged = currentOutputFormatRef.current !== outputFormat;
    const externalDesignChange = !designEditsAreEqual(currentDesignEditsRef.current, designEdits);
    if (!formatChanged && !externalDesignChange) return;

    currentOutputFormatRef.current = outputFormat;
    currentDesignEditsRef.current = copyDesignEdits(designEdits);
    undoStackRef.current = [];
    redoStackRef.current = [];
  }, [designEdits, outputFormat]);

  const applyDesignEdits = useCallback((edits: DesignEdits) => {
    const next = copyDesignEdits(edits);
    currentDesignEditsRef.current = next;
    onDesignEditsChange(next);
  }, [onDesignEditsChange]);

  const rememberDesignState = useCallback((edits: DesignEdits) => {
    undoStackRef.current = [
      ...undoStackRef.current.slice(-(MAX_DESIGN_HISTORY - 1)),
      copyDesignEdits(edits),
    ];
    redoStackRef.current = [];
  }, []);

  const changeDesignEdits = useCallback((edits: DesignEdits) => {
    rememberDesignState(currentDesignEditsRef.current);
    applyDesignEdits(edits);
  }, [applyDesignEdits, rememberDesignState]);

  const captureSelectedTextRange = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      selectedTextRangeRef.current = null;
      setSelectedTextRange(null);
      setTextColorPopover(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const commonElement = range.commonAncestorContainer instanceof HTMLElement
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;
    const target = commonElement?.closest<HTMLElement>('[data-edit-layer][contenteditable="true"]');
    if (!target || !target.contains(range.startContainer) || !target.contains(range.endContainer)) return;
    const layer = target.dataset.editLayer as EditableLayerId;
    if (!['title', 'subtitle', 'secondarySubtitle', 'hospital'].includes(layer)) return;

    const beforeStart = document.createRange();
    beforeStart.selectNodeContents(target);
    beforeStart.setEnd(range.startContainer, range.startOffset);
    const beforeEnd = document.createRange();
    beforeEnd.selectNodeContents(target);
    beforeEnd.setEnd(range.endContainer, range.endOffset);
    const nextRange = {
      layer,
      start: beforeStart.toString().length,
      end: beforeEnd.toString().length,
    };
    selectedTextRangeRef.current = nextRange;
    setSelectedTextRange(nextRange);
    const box = wrapperRef.current?.querySelector<HTMLElement>(`.${styles.scaledBox}`);
    if (box) {
      const boxRect = box.getBoundingClientRect();
      const rangeRect = range.getBoundingClientRect();
      const popoverWidth = 190;
      const popoverHeight = 140;
      setTextColorPopover({
        left: Math.max(8, Math.min(
          rangeRect.left - boxRect.left + (rangeRect.width / 2) - (popoverWidth / 2),
          boxRect.width - popoverWidth - 8,
        )),
        top: rangeRect.top - boxRect.top >= popoverHeight + 8
          ? rangeRect.top - boxRect.top - popoverHeight - 8
          : rangeRect.bottom - boxRect.top + 8,
      });
    }
  };

  const updateSelectedTextSize = (percent: number) => {
    const range = selectedTextRangeRef.current;
    if (!range || range.layer !== selectedLayer || !Number.isFinite(percent)) return;
    const current = currentDesignEditsRef.current;
    const edit = current[selectedLayer] ?? {};
    changeDesignEdits({
      ...current,
      [selectedLayer]: { ...edit, textColorRanges: applyTextStyleRange(
        edit.textColorRanges, range.start, range.end,
        { fontScale: Math.max(10, Math.min(200, percent)) / 100 },
      ) },
    });
  };

  const updateSelectedTextWeight = (fontWeight: FontWeight | undefined) => {
    const range = selectedTextRangeRef.current;
    if (!range || range.layer !== selectedLayer) return;
    const current = currentDesignEditsRef.current;
    const edit = current[selectedLayer] ?? {};
    changeDesignEdits({
      ...current,
      [selectedLayer]: { ...edit, textColorRanges: applyTextStyleRange(
        edit.textColorRanges, range.start, range.end, { fontWeight },
      ) },
    });
  };

  const updateSelectedColor = (color: string) => {
    const selectedRange = selectedTextRangeRef.current;
    const current = currentDesignEditsRef.current;
    const currentEdit = current[selectedLayer] ?? {};
    if (selectedRange?.layer === selectedLayer && selectedRange.start < selectedRange.end) {
      changeDesignEdits({
        ...current,
        [selectedLayer]: {
          ...currentEdit,
          textColorRanges: applyTextColorRange(
            currentEdit.textColorRanges,
            selectedRange.start,
            selectedRange.end,
            color,
          ),
        },
      });
      // A native color picker emits multiple change events while the user drags
      // inside it. Keep the same text range for the picker session so every
      // intermediate/final color is applied to the originally selected text.
      return;
    }
    changeDesignEdits({
      ...current,
      [selectedLayer]: { ...currentEdit, color },
    });
  };

  useEffect(() => {
    const handleUndoRedo = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || isTextEditingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      const isUndo = key === 'z' && !event.shiftKey;
      const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
      if (!isUndo && !isRedo) return;

      const source = isUndo ? undoStackRef : redoStackRef;
      const destination = isUndo ? redoStackRef : undoStackRef;
      const previous = source.current.at(-1);
      if (!previous) return;

      event.preventDefault();
      source.current = source.current.slice(0, -1);
      destination.current = [
        ...destination.current.slice(-(MAX_DESIGN_HISTORY - 1)),
        copyDesignEdits(currentDesignEditsRef.current),
      ];
      applyDesignEdits(previous);
    };

    window.addEventListener('keydown', handleUndoRedo);
    return () => window.removeEventListener('keydown', handleUndoRedo);
  }, [applyDesignEdits]);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const update = () => {
      setFitScale(element.clientWidth / renderWidth);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [renderWidth]);

  const Template = TEMPLATE_COMPONENTS[formData.templateId as TemplateId] ?? DecemberATemplate;
  const fontOption = getFontOption(formData.fontId);

  useEffect(() => {
    void ensureFontLoaded(formData.fontId);
    Object.values(designEdits).forEach((edit) => {
      if (edit?.fontId) void ensureFontLoaded(edit.fontId);
    });
  }, [designEdits, formData.fontId]);

  useEffect(() => {
    if (hidesClinicHours && selectedLayer === 'clinicHours') {
      setSelectedLayer('title');
      setExpandedLayer('title');
    }
  }, [hidesClinicHours, selectedLayer]);

  const [renderedTextColor, setRenderedTextColor] = useState('#111827');
  // Read template/CSS defaults from the rendered layer instead of displaying a
  // fixed fallback that can disagree with the preview.
  useLayoutEffect(() => {
    const layer = wrapperRef.current?.querySelector<HTMLElement>(`[data-edit-layer="${selectedLayer}"]`);
    if (!layer) return;
    const textElement = selectedLayer === 'hospital'
      ? layer.querySelector<HTMLElement>('span') ?? layer
      : layer;
    const channels = getComputedStyle(textElement).color.match(/[\d.]+/g);
    if (channels && channels.length >= 3) {
      setRenderedTextColor(`#${channels.slice(0, 3).map((channel) =>
        Math.round(Number(channel)).toString(16).padStart(2, '0')).join('')}`);
    }
  }, [selectedLayer, designEdits, formData, outputFormat, hospital]);

  const selectedEdit = designEdits[selectedLayer] ?? {};
  const displayedTextColor = selectedEdit.color ?? renderedTextColor;
  const selectedPartialColor = selectedTextRange?.layer === selectedLayer
    ? selectedEdit.textColorRanges?.find((range) =>
      range.start <= selectedTextRange.start && range.end >= selectedTextRange.end)?.color
    : undefined;
  const displayedPartialTextColor = selectedPartialColor ?? displayedTextColor;
  const selectedSizeRanges = selectedTextRange?.layer === selectedLayer
    ? selectedEdit.textColorRanges?.filter((range) =>
      range.start < selectedTextRange.end && range.end > selectedTextRange.start) ?? []
    : [];
  const displayedPartialTextSize = Math.round((selectedSizeRanges.find((range) =>
    range.start <= (selectedTextRange?.start ?? 0))?.fontScale ?? 1) * 100);
  const displayedPartialTextWeight = selectedSizeRanges.find((range) =>
    range.start <= (selectedTextRange?.start ?? 0))?.fontWeight ?? '';
  const selectedLabel = LAYER_LABELS[selectedLayer];
  const defaultFontSize = DEFAULT_FONT_SIZES[outputFormat][selectedLayer];
  const minimumFontSize = 12;
  const maximumFontSize = MAX_FONT_SIZE;
  const selectedText = selectedLayer === 'title'
    ? selectedEdit.text ?? getCalendarTitle(formData.month, formData.calendarLabelStyle)
    : selectedLayer === 'subtitle'
      ? selectedEdit.text ?? getCalendarSubtitle(formData.calendarLabelStyle)
      : selectedLayer === 'secondarySubtitle'
        ? formData.secondarySubtitleText ?? ''
      : selectedLayer === 'hospital'
        ? selectedEdit.text ?? hospital.name
        : '';
  const clinicHoursColumnGapConfig = CLINIC_HOURS_COLUMN_GAP_CONFIG[outputFormat];

  const updateSelected = (patch: DesignEdits[EditableLayerId]) => {
    changeDesignEdits({
      ...designEdits,
      [selectedLayer]: { ...selectedEdit, ...patch },
    });
  };

  const resetSelected = () => {
    const next = { ...designEdits };
    delete next[selectedLayer];
    changeDesignEdits(next);
  };

  const handleBackgroundFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ACCEPTED_BACKGROUND_TYPES.includes(file.type)) {
      setBackgroundError('PNG, JPG, WEBP 이미지 파일만 사용할 수 있어요.');
      return;
    }
    if (file.size > MAX_BACKGROUND_SIZE) {
      setBackgroundError('배경 이미지는 10MB 이하로 올려주세요.');
      return;
    }
    try {
      await onCustomBackgroundSelect(file);
      setBackgroundError(null);
    } catch {
      setBackgroundError('배경 이미지를 저장하지 못했어요. 다시 시도해주세요.');
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!designEditingEnabled) return;
    let target = (event.target as HTMLElement).closest<HTMLElement>('[data-edit-layer]');
    if (!target) {
      selectedTextRangeRef.current = null;
      setSelectedTextRange(null);
      setTextColorPopover(null);
      setCanvasElementSelected(false);
      return;
    }
    if (target.isContentEditable) return;
    selectedTextRangeRef.current = null;
    setSelectedTextRange(null);
    setTextColorPopover(null);
    const id = target.dataset.editLayer as EditableLayerId;
    if (id === 'calendar' && (event.target as HTMLElement).closest('button')) return;

    // pointerdown의 preventDefault 때문에 브라우저가 현재 contentEditable의
    // 포커스를 자동으로 해제하지 못합니다. 편집 DOM을 남긴 채 React가 다른
    // 레이어 선택을 렌더링하면 텍스트가 비거나 사라질 수 있으므로 먼저 저장합니다.
    const activeInlineEditor = wrapperRef.current?.querySelector<HTMLElement>(
      '[data-edit-layer][contenteditable="true"]',
    );
    if (activeInlineEditor && activeInlineEditor !== target) {
      // React 19는 같은 pointer 이벤트 안의 blur/setState와 아래의 레이어
      // 선택을 한 번에 배치할 수 있습니다. contentEditable로 직접 바뀐 DOM을
      // 먼저 상태에 반영한 뒤 다음 선택 렌더링을 시작해야 내용이 보존됩니다.
      flushSync(() => activeInlineEditor.blur());
      target = wrapperRef.current?.querySelector<HTMLElement>(`[data-edit-layer="${id}"]`) ?? target;
    }

    setSelectedLayer(id);
    setCanvasElementSelected(true);
    setExpandedLayer(id);
    if (id === 'calendar') revealCalendarDragHint();
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const initial = designEdits[id] ?? {};
    const designBeforeDrag = copyDesignEdits(designEdits);
    let didChange = false;
    const rect = target.getBoundingClientRect();
    const handleSize = Math.max(14, 24 * scale);
    const isResize = event.clientX >= rect.right - handleSize
      && event.clientY >= rect.bottom - handleSize;
    const initialScale = initial.scale ?? 1;
    const logicalWidth = rect.width / scale / initialScale;
    const logicalHeight = rect.height / scale / initialScale;
    const isResizableText = id !== 'calendar'
      && !(id === 'hospital' && hospital.displayMode === 'logo');
    const baseFontSize = initial.fontSize ?? DEFAULT_FONT_SIZES[outputFormat][id];
    const maxFontSize = MAX_FONT_SIZE;
    const onMove = (moveEvent: PointerEvent) => {
      didChange = true;
      if (isResize) {
        const dx = (moveEvent.clientX - startX) / scale;
        const dy = (moveEvent.clientY - startY) / scale;
        const widthRatio = (logicalWidth + dx) / logicalWidth;
        const heightRatio = (logicalHeight + dy) / logicalHeight;
        const nextScale = Math.min(3.5, Math.max(0.2, initialScale * Math.max(widthRatio, heightRatio)));
        if (isResizableText) {
          const nextFontSize = Math.min(
            maxFontSize,
            Math.max(12, Math.round(baseFontSize * nextScale)),
          );
          applyDesignEdits({
            ...designEdits,
            [id]: { ...initial, fontSize: nextFontSize, scale: 1 },
          });
          return;
        }
        applyDesignEdits({
          ...designEdits,
          [id]: { ...initial, scale: Math.round(nextScale * 100) / 100 },
        });
        return;
      }
      applyDesignEdits({
        ...designEdits,
        [id]: {
          ...initial,
          x: Math.round((initial.x ?? 0) + (moveEvent.clientX - startX) / scale),
          y: Math.round((initial.y ?? 0) + (moveEvent.clientY - startY) / scale),
        },
      });
    };
    const onUp = () => {
      if (didChange) rememberDesignState(designBeforeDrag);
      delete target.dataset.dragging;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    target.dataset.dragging = 'true';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!designEditingEnabled) return;
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-edit-layer]');
    if (!target) return;
    const id = target.dataset.editLayer as EditableLayerId;
    dismissCanvasEditHint();
    setSelectedLayer(id);
    setCanvasElementSelected(true);
    setExpandedLayer(id);
    if (id === 'clinicHours') {
      onOpenClinicHours();
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onOpenElements();

    if (target.querySelector('img') || !['title', 'subtitle', 'secondarySubtitle', 'hospital'].includes(id)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    inlineEditOriginalRef.current = target.textContent ?? '';
    target.contentEditable = 'true';
    target.spellcheck = false;
    target.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(target);
    selection?.removeAllRanges();
    selection?.addRange(range);
    selectedTextRangeRef.current = null;
    setSelectedTextRange(null);
    setTextColorPopover(null);
    event.preventDefault();
    event.stopPropagation();
  };

  const handleInlineBlur = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.matches('[data-edit-layer][contenteditable="true"]')) return;
    const id = target.dataset.editLayer as EditableLayerId;
    const nextFocus = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
    const keepEditingForPartialColor = Boolean(nextFocus?.closest(`.${styles.textColorPopover}`));
    if (!keepEditingForPartialColor) target.contentEditable = 'false';
    const nextText = (target.textContent ?? '').trim();
    const textChanged = nextText !== inlineEditOriginalRef.current.trim();
    if (id === 'secondarySubtitle') {
      onSecondarySubtitleTextChange(nextText);
      if (textChanged) {
        const current = currentDesignEditsRef.current;
        changeDesignEdits({
          ...current,
          [id]: { ...(current[id] ?? {}), textColorRanges: undefined },
        });
      }
      return;
    }
    const current = currentDesignEditsRef.current;
    changeDesignEdits({
      ...current,
      [id]: {
        ...(current[id] ?? {}),
        text: nextText,
        ...(textChanged ? { textColorRanges: undefined } : {}),
      },
    });
  };

  const handleInlineKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.isContentEditable) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      target.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      target.textContent = inlineEditOriginalRef.current;
      target.blur();
    }
  };

  const hospitalDisplayMode = hospital.displayMode ?? (hospital.logoUrl ? 'logo' : 'name');
  const isLogoLayer = selectedLayer === 'hospital' && hospitalDisplayMode === 'logo';

  return (
    <div className={styles.wrapper}>
      <aside className={styles.settingsColumn}>
        <div className={styles.settingsShell}>
        {settingsContent}
        <div className={styles.settingsContent}>
        {activeEditor && (
        <div className={styles.editorPanel}>
        <section className={styles.editorSection} hidden={activeEditor !== 'background'}>
          <div className={styles.sectionHeading}>
            <h3>배경 이미지</h3>
            <p>업로드한 이미지는 비율을 유지하며 영역 중앙에 자동으로 맞춰져요.</p>
          </div>
          <input
            ref={backgroundInputRef}
            className={styles.fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleBackgroundFile}
          />
          {customBackgroundUrl ? (
            <div className={styles.backgroundSummary}>
              <img src={customBackgroundUrl} alt="업로드한 배경 미리보기" />
              <div className={styles.backgroundInfo}>
                <strong title={customBackgroundFileName}>{customBackgroundFileName ?? '업로드한 배경 이미지'}</strong>
                <span>PNG, JPG, WEBP · 최대 10MB</span>
                <div className={styles.backgroundActions}>
                  <button type="button" onClick={() => backgroundInputRef.current?.click()}>이미지 변경</button>
                  <button type="button" className={styles.dangerButton} onClick={() => void onCustomBackgroundRemove()}>삭제</button>
                </div>
              </div>
              <button type="button" className={styles.defaultBackgroundButton} onClick={() => void onCustomBackgroundRemove()}>
                기본 배경으로 되돌리기
              </button>
            </div>
          ) : (
            <button type="button" className={styles.addBackgroundButton} onClick={() => backgroundInputRef.current?.click()}>
              <strong>＋ 배경 이미지 추가</strong>
              <span>PNG, JPG, WEBP · 최대 10MB</span>
            </button>
          )}
          {backgroundError && <p className={styles.errorMessage}>{backgroundError}</p>}
        </section>

        <section className={styles.editorSection} hidden={activeEditor !== 'elements'}>
          <div className={styles.sectionHeading}>
            <h3>요소 편집</h3>
            <p>미리보기에서 요소를 직접 드래그해도 위치가 변경돼요.</p>
          </div>
          <div className={styles.layerAccordion}>
            {visibleLayerIds.map((id) => (
              <div
                className={`${styles.accordionItem} ${expandedLayer === id ? styles.openAccordionItem : ''}`}
                key={id}
              >
                <button
                  type="button"
                  className={styles.accordionTrigger}
                  aria-expanded={expandedLayer === id}
                  aria-controls={`layer-controls-${id}`}
                  onClick={() => {
                    setSelectedLayer(id);
                    setExpandedLayer((current) => current === id ? null : id);
                  }}
                >
                  <span>{LAYER_LABELS[id]}</span>
                  <svg aria-hidden="true" viewBox="0 0 20 20">
                    <path d="m5 7.5 5 5 5-5" />
                  </svg>
                </button>
                {expandedLayer === id && (
                  <div id={`layer-controls-${id}`} className={styles.elementControls}>
                    {selectedLayer === 'secondarySubtitle' && (
                      <div className={styles.displayModeField}>
                        <span>표시</span>
                        <div className={styles.displayModeSegments}>
                          <button
                            type="button"
                            className={!formData.secondarySubtitleEnabled ? styles.displayModeActive : undefined}
                            aria-pressed={!formData.secondarySubtitleEnabled}
                            onClick={() => onSecondarySubtitleEnabledChange(false)}
                          >
                            숨김
                          </button>
                          <button
                            type="button"
                            className={formData.secondarySubtitleEnabled ? styles.displayModeActive : undefined}
                            aria-pressed={formData.secondarySubtitleEnabled}
                            onClick={() => onSecondarySubtitleEnabledChange(true)}
                          >
                            표시
                          </button>
                        </div>
                      </div>
                    )}
                    {selectedLayer === 'hospital' && (
                      <div className={styles.hospitalLogoEditor}>
                        <div className={styles.displayModeField}>
                          <span>표시 방식</span>
                          <div className={styles.displayModeSegments}>
                            <button
                              type="button"
                              className={hospitalDisplayMode === 'name' ? styles.displayModeActive : undefined}
                              aria-pressed={hospitalDisplayMode === 'name'}
                              onClick={() => onHospitalDisplayModeChange('name')}
                            >
                              병원명
                            </button>
                            <button
                              type="button"
                              className={hospitalDisplayMode === 'logo' ? styles.displayModeActive : undefined}
                              aria-pressed={hospitalDisplayMode === 'logo'}
                              onClick={() => onHospitalDisplayModeChange('logo')}
                            >
                              로고
                            </button>
                          </div>
                        </div>
                        <p className={styles.hospitalDisplayHint}>
                          {isLogoLayer
                            ? '등록한 로고가 병원명 위치에 표시됩니다.'
                            : '입력한 병원명이 디자인에 표시됩니다.'}
                        </p>
                        {isLogoLayer && hospitalLogoEditor}
                      </div>
                    )}
                    {selectedLayer !== 'clinicHours' && selectedLayer !== 'calendar' && !isLogoLayer && (
                      <label className={styles.field}>
                        <span>문구</span>
                        <textarea
                          rows={2}
                          value={selectedText}
                          onChange={(event) => {
                            if (selectedLayer === 'secondarySubtitle') {
                              onSecondarySubtitleTextChange(event.target.value);
                              if (event.target.value.trim()) onSecondarySubtitleEnabledChange(true);
                              updateSelected({ textColorRanges: undefined });
                            } else {
                              updateSelected({ text: event.target.value, textColorRanges: undefined });
                            }
                          }}
                          onInput={(event) => {
                            event.currentTarget.style.height = 'auto';
                            event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px`;
                          }}
                        />
                      </label>
                    )}
                    {!isLogoLayer && (
                      <div className={styles.layerFontField}>
                        <span>폰트</span>
                        <FontSelector
                          selectedId={(selectedEdit.fontId as FontId | undefined) ?? formData.fontId ?? DEFAULT_FONT_ID}
                          onSelect={(fontId) => updateSelected({ fontId })}
                        />
                      </div>
                    )}
                    {!isLogoLayer && selectedLayer !== 'hospital' && selectedLayer !== 'calendar' && (
                      <label className={styles.field}>
                        <span>글자 굵기</span>
                        <select
                          value={selectedEdit.fontWeight ?? ''}
                          onChange={(event) => {
                            const value = event.target.value;
                            updateSelected({ fontWeight: value ? Number(value) as FontWeight : undefined });
                          }}
                        >
                          <option value="">기본값</option>
                          <option value="400">Regular</option>
                          <option value="500">Medium</option>
                          <option value="600">SemiBold</option>
                          <option value="700">Bold</option>
                        </select>
                      </label>
                    )}
                    {selectedLayer === 'title' && (
                      <div className={styles.titleStyleEditor}>
                        <span>글자 스타일</span>
                        {titleStyleEditor}
                      </div>
                    )}

                    {selectedLayer === 'hospital' && (
                      <label className={styles.field}>
                        <span>크기 조정 방식</span>
                        <select
                          value={isLogoLayer
                            ? selectedEdit.scale === undefined ? 'fit' : 'manual'
                            : selectedEdit.fontSize === undefined ? 'fit' : 'manual'}
                          onChange={(event) => {
                            const manual = event.target.value === 'manual';
                            updateSelected(isLogoLayer
                              ? { scale: manual ? 1 : undefined }
                              : { fontSize: manual ? defaultFontSize : undefined, scale: 1 });
                          }}
                        >
                          <option value="fit">영역에 맞춤</option>
                          <option value="manual">직접 조정</option>
                        </select>
                      </label>
                    )}

                    {selectedLayer === 'calendar' ? (
                      <p className={styles.calendarDragHint}>
                        미리보기에서 요일 영역 또는 달력 테두리를 드래그해 위치를 조정할 수 있어요.
                      </p>
                    ) : isLogoLayer ? (
                      selectedEdit.scale !== undefined && (
                        <div className={styles.sliderField}>
                          <span>
                            로고 크기
                            <span className={styles.fontSizeInput}>
                              <input
                                type="number"
                                min="30"
                                max="250"
                                value={Math.round(selectedEdit.scale * 100)}
                                onChange={(event) => {
                                  const next = Number(event.target.value);
                                  if (Number.isFinite(next)) updateSelected({ scale: next / 100 });
                                }}
                              />
                              <span>%</span>
                            </span>
                          </span>
                          <input
                            type="range"
                            min="0.3"
                            max="2.5"
                            step="0.05"
                            value={selectedEdit.scale}
                            onChange={(event) => updateSelected({ scale: Number(event.target.value) })}
                          />
                          <div className={styles.rangeBounds}><span>30%</span><span>250%</span></div>
                        </div>
                      )
                    ) : (
                      <>
                        {(selectedLayer !== 'hospital' || selectedEdit.fontSize !== undefined) && (
                        <div className={styles.sliderField}>
                          <span>
                            글자 크기
                            <span className={styles.fontSizeInput}>
                              <input
                                type="number"
                                min={minimumFontSize}
                                max={maximumFontSize}
                                value={Math.round(selectedEdit.fontSize ?? defaultFontSize)}
                                onChange={(event) => {
                                  const next = Number(event.target.value);
                                  if (Number.isFinite(next)) {
                                    updateSelected({
                                      fontSize: Math.min(maximumFontSize, Math.max(minimumFontSize, next)),
                                      scale: 1,
                                    });
                                  }
                                }}
                              />
                              <span>px</span>
                            </span>
                          </span>
                          <input
                            type="range"
                            min={minimumFontSize}
                            max={maximumFontSize}
                            value={selectedEdit.fontSize ?? defaultFontSize}
                            onChange={(event) => updateSelected({ fontSize: Number(event.target.value), scale: 1 })}
                          />
                          <div className={styles.rangeBounds}>
                            <span>{minimumFontSize}px</span>
                            <span>{maximumFontSize}px</span>
                          </div>
                        </div>
                        )}
                        <div className={styles.colorField}>
                          <span>글자 색상</span>
                          <HexColorInput
                            value={displayedTextColor}
                            onChange={(color) => {
                              selectedTextRangeRef.current = null;
                              setSelectedTextRange(null);
                              setTextColorPopover(null);
                              updateSelected({ color });
                            }}
                            pickerLabel="글자 색상 선택"
                            codeLabel="글자 색상 코드"
                          />
                        </div>
                        {selectedLayer === 'title' && formData.titleTextStyle !== 'filled' && (
                          <div className={styles.colorField}>
                            <span>테두리 색상</span>
                            <HexColorInput
                              value={selectedEdit.outlineColor ?? DEFAULT_TITLE_OUTLINE_COLORS[formData.templateId as TemplateId] ?? '#1e3a5f'}
                              onChange={(outlineColor) => updateSelected({ outlineColor })}
                              pickerLabel="테두리 색상 선택"
                              codeLabel="테두리 색상 코드"
                            />
                          </div>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      className={styles.resetElementButton}
                      onClick={() => {
                        if (!window.confirm(`${selectedLabel} 설정을 초기화할까요?`)) return;
                        if (selectedLayer === 'calendar') setCalendarResetUndo(copyDesignEdits(designEdits));
                        resetSelected();
                      }}
                    >
                      {selectedLayer === 'hospital'
                        ? '병원 표시 설정 초기화'
                        : selectedLayer === 'clinicHours'
                          ? '진료시간 설정 초기화'
                          : selectedLayer === 'calendar'
                            ? '달력 설정 초기화'
                            : '설정 초기화'}
                    </button>
                    {selectedLayer === 'calendar' && calendarResetUndo && (
                      <div className={styles.resetToast} role="status">
                        <span>달력 위치와 글꼴 설정을 초기화했어요.</span>
                        <button
                          type="button"
                          onClick={() => {
                            changeDesignEdits(calendarResetUndo);
                            setCalendarResetUndo(null);
                          }}
                        >
                          실행 취소
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        </div>
        )}
        {!activeEditor && standardPanelContent}
        {settingsPanelVisible && (
        <div className={styles.allResetRow}>
          {showMobileSettingsFooter && (
            <div className={styles.mobileSettingsFooter}>{previewFooter}</div>
          )}
          <button type="button" onClick={() => setResetConfirm(activeEditor ? 'design' : 'schedule')}>
            {activeEditor ? '디자인 설정 초기화' : '일정 설정 초기화'}
          </button>
          {designEditingEnabled && (
            <details className={styles.dangerZone}>
              <summary>위험 작업</summary>
              <button type="button" onClick={() => setResetConfirm('all')}>현재 월 전체 작업 초기화</button>
            </details>
          )}
        </div>
        )}
        </div>
        </div>
        {settingsFooter}
      </aside>

      <div className={styles.previewColumn}>
        {previewHeader}
        <div className={styles.canvasWrapper} ref={wrapperRef}>
        {needsClinicHoursConfirmation && (
          <button type="button" className={styles.exampleHoursNotice} onClick={onOpenClinicHours}>
            <span>
              <strong>진료시간을 확인해 주세요</strong>
              <small>
                {usesExampleClinicHours
                  ? '예시 시간입니다. 실제 운영시간과 맞는지 확인하고 필요한 경우 수정해 주세요.'
                  : '실제 운영시간과 맞는지 확인하고 필요한 경우 수정해 주세요.'}
              </small>
            </span>
            <span className={styles.exampleHoursAction}>진료시간 수정</span>
          </button>
        )}
        <div
          className={styles.scaledBox}
          style={{ height: renderHeight * scale }}
        >
          <div
            ref={ref}
            className={`${styles.exportNode} ${!designEditingEnabled ? styles.designEditingDisabled : ''}`}
            data-output-format={outputFormat}
            style={{
              width: renderWidth,
              height: renderHeight,
              transform: `scale(${scale})`,
            }}
            onPointerDown={handlePointerDown}
            onPointerOver={(event) => {
              if (!designEditingEnabled) return;
              if ((event.target as HTMLElement).closest('[data-edit-layer="calendar"]')) {
                revealCalendarDragHint();
              }
            }}
            onDoubleClick={handleDoubleClick}
            onDragStartCapture={(event) => {
              if ((event.target as HTMLElement).closest('[data-edit-layer][contenteditable="true"]')) {
                event.preventDefault();
              }
            }}
            onDropCapture={(event) => {
              if ((event.target as HTMLElement).closest('[data-edit-layer][contenteditable="true"]')) {
                event.preventDefault();
              }
            }}
            onPointerUpCapture={() => {
              window.requestAnimationFrame(captureSelectedTextRange);
            }}
            onKeyUpCapture={() => {
              window.requestAnimationFrame(captureSelectedTextRange);
            }}
            onBlurCapture={handleInlineBlur}
            onKeyDownCapture={handleInlineKeyDown}
          >
            <Template
              hospital={hospital}
              year={formData.year}
              month={formData.month}
              calendarMatrix={calendarMatrix}
              resolvedByDate={resolvedByDate}
              dateSchedules={formData.dateSchedules}
              onDateClick={onDateClick}
              fontFamily={fontOption.family}
              calendarLabelStyle={formData.calendarLabelStyle}
              titleTextStyle={formData.titleTextStyle}
              secondarySubtitleEnabled={formData.secondarySubtitleEnabled}
              secondarySubtitleText={formData.secondarySubtitleText}
              outputFormat={outputFormat}
              clinicHours={displayedClinicHours}
              reserveClinicHoursSpace={false}
              designEdits={designEdits}
              selectedLayer={designEditingEnabled && canvasElementSelected ? selectedLayer : undefined}
              customBackgroundUrl={customBackgroundUrl
                ?? (useTransparentTemplateBackground ? TRANSPARENT_BACKGROUND_URL : undefined)}
            />
          </div>
          {clinicHoursGapHandle && clinicHoursColumnGapConfig && (
            <div
              className={styles.clinicHoursGapHandle}
              style={{
                left: clinicHoursGapHandle.left,
                top: clinicHoursGapHandle.top,
                height: clinicHoursGapHandle.height,
              }}
              role="slider"
              aria-label="진료시간 좌우 간격"
              aria-valuemin={clinicHoursColumnGapConfig.min}
              aria-valuemax={clinicHoursColumnGapConfig.max}
              aria-valuenow={selectedEdit.clinicHoursColumnGap ?? clinicHoursColumnGapConfig.defaultValue}
              tabIndex={0}
              data-editor-only
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                clinicHoursGapDragRef.current = {
                  startX: event.clientX,
                  startGap: selectedEdit.clinicHoursColumnGap ?? clinicHoursColumnGapConfig.defaultValue,
                };
                rememberDesignState(currentDesignEditsRef.current);
              }}
              onPointerMove={(event) => {
                const drag = clinicHoursGapDragRef.current;
                if (!drag) return;
                const nextGap = Math.min(
                  clinicHoursColumnGapConfig.max,
                  Math.max(
                    clinicHoursColumnGapConfig.min,
                    drag.startGap + ((event.clientX - drag.startX) / scale),
                  ),
                );
                applyDesignEdits({
                  ...currentDesignEditsRef.current,
                  clinicHours: {
                    ...currentDesignEditsRef.current.clinicHours,
                    clinicHoursColumnGap: Math.round(nextGap / clinicHoursColumnGapConfig.step)
                      * clinicHoursColumnGapConfig.step,
                  },
                });
              }}
              onPointerUp={(event) => {
                clinicHoursGapDragRef.current = null;
                event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={() => {
                clinicHoursGapDragRef.current = null;
              }}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const direction = event.key === 'ArrowLeft' ? -1 : 1;
                const current = selectedEdit.clinicHoursColumnGap ?? clinicHoursColumnGapConfig.defaultValue;
                updateSelected({
                  clinicHoursColumnGap: Math.min(
                    clinicHoursColumnGapConfig.max,
                    Math.max(clinicHoursColumnGapConfig.min, current + direction * clinicHoursColumnGapConfig.step),
                  ),
                });
              }}
            >
              <span aria-hidden="true">↔</span>
            </div>
          )}
          {clinicHoursRowGapHandle && outputFormat === 'a4Horizontal' && (
            <div
              className={styles.clinicHoursRowGapHandle}
              style={{
                left: clinicHoursRowGapHandle.left,
                top: clinicHoursRowGapHandle.top,
                width: clinicHoursRowGapHandle.width,
              }}
              role="slider"
              aria-label="진료시간 전체 행 간격"
              aria-valuemin={A4_HORIZONTAL_ROW_GAP_CONFIG.min}
              aria-valuemax={A4_HORIZONTAL_ROW_GAP_CONFIG.max}
              aria-valuenow={selectedEdit.clinicHoursRowGap ?? A4_HORIZONTAL_ROW_GAP_CONFIG.defaultValue}
              tabIndex={0}
              data-editor-only
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                clinicHoursRowGapDragRef.current = {
                  startY: event.clientY,
                  startGap: selectedEdit.clinicHoursRowGap ?? A4_HORIZONTAL_ROW_GAP_CONFIG.defaultValue,
                };
                rememberDesignState(currentDesignEditsRef.current);
              }}
              onPointerMove={(event) => {
                const drag = clinicHoursRowGapDragRef.current;
                if (!drag) return;
                const nextGap = Math.min(
                  A4_HORIZONTAL_ROW_GAP_CONFIG.max,
                  Math.max(
                    A4_HORIZONTAL_ROW_GAP_CONFIG.min,
                    drag.startGap + ((event.clientY - drag.startY) / scale),
                  ),
                );
                applyDesignEdits({
                  ...currentDesignEditsRef.current,
                  clinicHours: {
                    ...currentDesignEditsRef.current.clinicHours,
                    clinicHoursRowGap: Math.round(nextGap / A4_HORIZONTAL_ROW_GAP_CONFIG.step)
                      * A4_HORIZONTAL_ROW_GAP_CONFIG.step,
                  },
                });
              }}
              onPointerUp={(event) => {
                clinicHoursRowGapDragRef.current = null;
                event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={() => {
                clinicHoursRowGapDragRef.current = null;
              }}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                event.preventDefault();
                const direction = event.key === 'ArrowUp' ? -1 : 1;
                const current = selectedEdit.clinicHoursRowGap ?? A4_HORIZONTAL_ROW_GAP_CONFIG.defaultValue;
                updateSelected({
                  clinicHoursRowGap: Math.min(
                    A4_HORIZONTAL_ROW_GAP_CONFIG.max,
                    Math.max(
                      A4_HORIZONTAL_ROW_GAP_CONFIG.min,
                      current + direction * A4_HORIZONTAL_ROW_GAP_CONFIG.step,
                    ),
                  ),
                });
              }}
            >
              <span aria-hidden="true">↕</span>
              <small>전체 행 간격</small>
            </div>
          )}
          {designEditingEnabled && selectedTextRange && textColorPopover && (
            <div
              className={styles.textColorPopover}
              style={{ left: textColorPopover.left, top: textColorPopover.top }}
              data-editor-only
              onPointerDown={(event) => event.stopPropagation()}
            >
              <span>선택 글자</span>
              <HexColorInput
                className={styles.textColorPopoverInput}
                value={displayedPartialTextColor}
                onChange={updateSelectedColor}
                pickerLabel="선택한 글자 색상 선택"
                codeLabel="선택한 글자 색상 코드"
              />
              <label htmlFor="selected-text-size">크기 (%)</label>
              <select
                id="selected-text-size"
                className={styles.textSizeSelect}
                aria-label="선택한 글자 크기 비율"
                value={displayedPartialTextSize}
                onChange={(event) => updateSelectedTextSize(Number(event.target.value))}
              >
                {[...new Set([25, 40, 50, 60, 70, 80, 90, 100, 110, 120, 150, 200, displayedPartialTextSize])]
                  .sort((a, b) => a - b).map((size) => (
                    <option key={size} value={size}>{size}%{size === 100 ? ' (기본)' : ''}</option>
                  ))}
              </select>
              <label htmlFor="selected-text-weight">두께</label>
              <select
                id="selected-text-weight"
                className={styles.textSizeSelect}
                aria-label="선택한 글자 두께"
                value={displayedPartialTextWeight}
                onChange={(event) => updateSelectedTextWeight(
                  event.target.value ? Number(event.target.value) as FontWeight : undefined,
                )}
              >
                <option value="">기본 두께</option>
                <option value="300">얇게 (300)</option>
                <option value="400">보통 (400)</option>
                <option value="500">중간 (500)</option>
                <option value="600">조금 굵게 (600)</option>
                <option value="700">굵게 (700)</option>
                <option value="800">더 굵게 (800)</option>
                <option value="900">아주 굵게 (900)</option>
              </select>
            </div>
          )}
          {designEditingEnabled && canvasElementSelected && selectionOverlay && (
            <div
              className={styles.canvasSelectionActions}
              style={{ left: selectionOverlay.left, top: selectionOverlay.top }}
              data-editor-only
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
            >
              {showCanvasEditHint && (
                <div
                  className={[
                    styles.canvasEditHint,
                    selectionOverlay.hintAlign === 'right' ? styles.canvasEditHintRight : '',
                    selectionOverlay.hintBelow ? styles.canvasEditHintBelow : '',
                  ].filter(Boolean).join(' ')}
                  role="status"
                >
                  <span>요소를 두 번 클릭하면 설정을 열 수 있어요.</span>
                  <button type="button" onClick={dismissCanvasEditHint} aria-label="안내 닫기">×</button>
                </div>
              )}
              {selectedLayer === 'calendar' && showCalendarDragHint && !showCanvasEditHint && (
                <div className={styles.calendarMoveHint} role="status">드래그하여 이동</div>
              )}
              <button
                type="button"
                className={styles.canvasEditButton}
                onClick={() => {
                  dismissCanvasEditHint();
                  setExpandedLayer(selectedLayer);
                  onOpenElements();
                }}
              >
                <svg aria-hidden="true" viewBox="0 0 20 20">
                  <path d="M4 14.8V17h2.2L15.7 7.5l-2.2-2.2L4 14.8Z" />
                  <path d="m12.7 6.1 2.2 2.2" />
                </svg>
                편집
              </button>
            </div>
          )}
        </div>
        </div>
        <div className={showMobileSettingsFooter ? styles.previewFooterDesktop : undefined}>
          {previewFooter}
        </div>
      </div>

      {resetConfirm && (
        <Modal
          title={
            resetConfirm === 'schedule'
              ? '일정 설정 초기화'
              : resetConfirm === 'design'
                ? '디자인 설정 초기화'
                : '현재 월 전체 작업 초기화'
          }
          onClose={() => {
            setResetConfirm(null);
            setResetError(null);
          }}
        >
          <div className={styles.confirmContent}>
            {resetConfirm === 'schedule' ? (
              <>
                <p><strong>{formData.year}년 {formData.month}월의 일정 설정을 초기화할까요?</strong></p>
                <p>정기 휴진일, 휴가 기간, 날짜별 일정과 진료시간이 삭제됩니다.</p>
                <p>템플릿, 배경 이미지와 디자인 설정은 유지됩니다.</p>
              </>
            ) : resetConfirm === 'design' ? (
              <>
                <p><strong>현재 디자인 설정을 초기화할까요?</strong></p>
                <p>배경 이미지와 요소별 위치, 크기, 글꼴, 색상, 수정 문구가 초기화됩니다.</p>
                <p>일정, 진료시간, 병원 정보, 템플릿과 출력 규격은 유지됩니다.</p>
              </>
            ) : (
              <>
                <p><strong>{formData.year}년 {formData.month}월 작업을 모두 초기화할까요?</strong></p>
                <p>현재 월의 일정, 진료시간, 배경 이미지, 디자인, 맞춤 요청 입력과 템플릿이 초기화됩니다.</p>
                <p>병원 정보와 다른 연월에 저장된 일정은 유지됩니다.</p>
              </>
            )}
            {resetError && <p className={styles.resetError} role="alert">{resetError}</p>}
            <div className={styles.confirmActions}>
              <button type="button" onClick={() => setResetConfirm(null)}>취소</button>
              <button
                type="button"
                className={styles.confirmResetButton}
                onClick={async () => {
                  setResetError(null);
                  try {
                    if (resetConfirm === 'schedule') onResetSchedule();
                    else if (resetConfirm === 'design') await onResetDesign();
                    else await onResetAll();
                    setResetConfirm(null);
                  } catch {
                    setResetError('초기화하지 못했습니다. 잠시 후 다시 시도해 주세요.');
                  }
                }}
              >
                {resetConfirm === 'all' ? '현재 월 전체 초기화' : '초기화'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
});

export default SchedulePreview;
