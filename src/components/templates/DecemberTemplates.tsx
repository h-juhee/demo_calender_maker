import ImageTemplateBase from './ImageTemplateBase';
import type { TemplateProps } from './templateTypes';

function DecemberTemplate({
  imageUrl,
  instagramImageUrl,
  a4VerticalImageUrl,
  a4HorizontalImageUrl,
  didHorizontalImageUrl,
  didVerticalImageUrl,
  lightText = false,
  ...props
}: TemplateProps & {
  imageUrl: string;
  instagramImageUrl: string;
  a4VerticalImageUrl: string;
  a4HorizontalImageUrl: string;
  didHorizontalImageUrl: string;
  didVerticalImageUrl: string;
  lightText?: boolean;
}) {
  return (
    <ImageTemplateBase
      {...props}
      designEdits={lightText ? {
        ...props.designEdits,
        secondarySubtitle: { color: '#ffffff', ...props.designEdits?.secondarySubtitle },
      } : props.designEdits}
      backgroundUrls={{
        square: imageUrl,
        instagram: instagramImageUrl,
        a4: a4VerticalImageUrl,
        a4Horizontal: a4HorizontalImageUrl,
        didHorizontal: didHorizontalImageUrl,
        didVertical: didVerticalImageUrl,
      }}
      titleColor={lightText || props.titleTextStyle !== 'filled' ? '#ffffff' : '#263a59'}
      textColor={lightText ? '#ffffff' : '#263a59'}
      headerVariant="heroTitle"
      titleOutlineColor={lightText || props.titleTextStyle === 'filled' ? undefined : '#263a59'}
    />
  );
}

export const DecemberATemplate = (props: TemplateProps) => (
  <DecemberTemplate {...props} lightText imageUrl="/templates/december_A_preview.jpg" instagramImageUrl="/templates/formats/december_A_instagram.jpg" a4VerticalImageUrl="/templates/formats/december_A_a4_vertical.jpg" a4HorizontalImageUrl="/templates/formats/december_A_a4_horizontal.jpg" didHorizontalImageUrl="/templates/formats/december_A_did_horizontal.jpg" didVerticalImageUrl="/templates/formats/december_A_did_vertical.jpg" />
);

export const DecemberBTemplate = (props: TemplateProps) => (
  <DecemberTemplate {...props} imageUrl="/templates/december_B_preview.jpg" instagramImageUrl="/templates/formats/december_B_instagram.jpg" a4VerticalImageUrl="/templates/formats/december_B_a4_vertical.jpg" a4HorizontalImageUrl="/templates/formats/december_B_a4_horizontal.jpg" didHorizontalImageUrl="/templates/formats/december_B_did_horizontal.jpg" didVerticalImageUrl="/templates/formats/december_B_did_vertical.jpg" />
);

export const DecemberCTemplate = (props: TemplateProps) => (
  <DecemberTemplate {...props} imageUrl="/templates/december_C_preview.jpg" instagramImageUrl="/templates/formats/december_C_instagram.jpg" a4VerticalImageUrl="/templates/formats/december_C_a4_vertical.jpg" a4HorizontalImageUrl="/templates/formats/december_C_a4_horizontal.jpg" didHorizontalImageUrl="/templates/formats/december_C_did_horizontal.jpg" didVerticalImageUrl="/templates/formats/december_C_did_vertical.jpg" />
);
