import { Button, ButtonGroup, FlexBox, Icon, Image, Text } from '@nosebridge/display';

import type { SavedMedia } from '@/media/library';

import { GlassesHeader } from './GlassesHeader';

/** Browse the photos taken with the Camera tab, on the glasses. */
export function PhotosOnGlasses({
  photos,
  index,
  onPrevious,
  onNext,
}: {
  photos: SavedMedia[];
  index: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const photo = photos[index];
  if (!photo) {
    return (
      <FlexBox gap={16} padding={28} alignment="center" crossAlignment="center">
        <Icon name="mountainSquare" />
        <Text variant="heading">No photos yet</Text>
        <Text color="secondary">Take one from the Camera tab on your phone.</Text>
      </FlexBox>
    );
  }
  const takenAt = new Date(photo.takenAt);
  return (
    <FlexBox gap={20} padding={24}>
      <GlassesHeader title="Photos" detail={`${index + 1} of ${photos.length}`} />
      {/*
       * Images keep their aspect ratio, and the display is 600 × 600: a portrait photo across the
       * full width would be taller than the screen, so it shares a row with its details.
       */}
      <FlexBox direction="row" gap={20} crossAlignment="center">
        {/* Widths split 2:3, so the photo stays short enough to fit. */}
        <FlexBox flexGrow={2}>
          {/*
           * A file on the phone: loaded there, scaled down and sent with the screen. An `https`
           * URL would be downloaded by the SDK instead.
           */}
          <Image source={{ uri: photo.uri }} cornerRadius="medium" />
        </FlexBox>
        <FlexBox flexGrow={3} gap={8}>
          <Text variant="heading">{photo.kind === 'snapshot' ? 'Snapshot' : 'Photo'}</Text>
          <Text color="secondary">{takenAt.toLocaleDateString()}</Text>
          <Text variant="meta" color="secondary">
            {takenAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </Text>
        </FlexBox>
      </FlexBox>
      <ButtonGroup>
        <Button label="Previous" variant="secondary" icon="caretLeft" onPress={onPrevious} />
        <Button label="Next" icon="caretRight" autoFocus onPress={onNext} />
      </ButtonGroup>
    </FlexBox>
  );
}
