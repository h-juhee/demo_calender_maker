import { useState } from 'react';
import type { FontId } from '../types/font';
import { FONT_OPTIONS, getFontOption } from '../types/font';
import styles from './FontSelector.module.css';

interface FontSelectorProps {
  selectedId: FontId;
  onSelect: (id: FontId) => void;
}

export default function FontSelector({ selectedId, onSelect }: FontSelectorProps) {
  const [isAccordionOpen, setIsAccordionOpen] = useState(false);
  const selectedFont = getFontOption(selectedId);

  const selectMobileFont = (id: FontId) => {
    onSelect(id);
    setIsAccordionOpen(false);
  };

  const renderOption = (font: (typeof FONT_OPTIONS)[number], onClick: (id: FontId) => void) => {
    const selected = font.id === selectedId;
    return (
      <button
        key={font.id}
        type="button"
        role="radio"
        aria-checked={selected}
        className={selected ? `${styles.option} ${styles.optionSelected}` : styles.option}
        onClick={() => onClick(font.id)}
      >
        <span className={styles.previewText} style={{ fontFamily: font.family }}>
          가나다 Aa
        </span>
        <span className={styles.fontName}>{font.name}</span>
      </button>
    );
  };


  return (
    <div className={styles.selector}>
      <div className={`${styles.grid} ${styles.desktopGrid}`} role="radiogroup" aria-label="폰트 선택">
        {FONT_OPTIONS.map((font) => renderOption(font, onSelect))}
      </div>

      <div className={styles.mobileSelector}>
        <button
          type="button"
          className={styles.currentFont}
          aria-expanded={isAccordionOpen}
          aria-controls="font-accordion-content"
          onClick={() => setIsAccordionOpen((open) => !open)}
        >
          <span className={styles.currentLabel}>현재 선택된 폰트</span>
          <strong style={{ fontFamily: selectedFont.family }}>{selectedFont.name}</strong>
          <span className={styles.currentPreview} style={{ fontFamily: selectedFont.family }}>
            가나다 Aa
          </span>
          <svg className={styles.accordionIcon} aria-hidden="true" viewBox="0 0 20 20">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </button>

        {isAccordionOpen && (
          <div id="font-accordion-content" className={styles.accordionContent}>
            <div className={styles.grid} role="radiogroup" aria-label="폰트 선택">
              {FONT_OPTIONS.map((font) => renderOption(font, selectMobileFont))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
