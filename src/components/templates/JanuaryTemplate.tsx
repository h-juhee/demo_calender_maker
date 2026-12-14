import ImageTemplateBase from './ImageTemplateBase';
import type { TemplateProps } from './templateTypes';

export default function JanuaryTemplate({ variant, ...props }: TemplateProps & { variant: 'A' | 'B' | 'C' | 'D' }) {
  const prefix = `/templates/formats/january_${variant}`;
  return (
    <ImageTemplateBase
      {...props}
      backgroundUrls={{
        square: `/templates/january_${variant}_preview.jpg`,
        instagram: `${prefix}_instagram.jpg`,
        a4: `${prefix}_a4_vertical.jpg`,
        a4Horizontal: `${prefix}_a4_horizontal.jpg`,
        didHorizontal: `${prefix}_did_horizontal.jpg`,
        didVertical: `${prefix}_did_vertical.jpg`,
      }}
      titleColor={props.titleTextStyle === 'filled' ? '#263a59' : '#ffffff'}
      titleOutlineColor={props.titleTextStyle === 'filled' ? undefined : '#263a59'}
      textColor="#263a59"
      headerVariant="heroTitle"
    />
  );
}
