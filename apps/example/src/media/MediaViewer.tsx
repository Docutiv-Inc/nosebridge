import { useVideoPlayer, VideoView } from 'expo-video';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, spacing } from '@/ui';

import { MediaLibrary, type SavedMedia } from './library';

const TITLES: Record<SavedMedia['kind'], string> = {
  photo: 'Photo',
  snapshot: 'Snapshot',
  video: 'Recording',
};

/** Full-screen view of a saved photo or recording, with delete. */
export function MediaViewer({ item, onClose }: { item: SavedMedia | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={item != null}
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={['portrait']}
    >
      <View style={styles.container}>
        {item?.kind === 'video' ? <Video uri={item.uri} /> : null}
        {item && item.kind !== 'video' ? (
          <Image source={{ uri: item.uri }} style={styles.media} resizeMode="contain" />
        ) : null}
        <View style={[styles.bar, { paddingTop: insets.top + spacing.s }]}>
          <IconButton icon="close" label="Close" onPress={onClose} />
          <View style={styles.caption}>
            <Text style={styles.title}>{item ? TITLES[item.kind] : ''}</Text>
            {item ? (
              <Text style={styles.subtitle}>{new Date(item.takenAt).toLocaleString()}</Text>
            ) : null}
          </View>
          <IconButton
            icon="trash"
            label="Delete"
            onPress={() => {
              if (item) MediaLibrary.remove(item);
              onClose();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

/** Recordings are ordinary MP4 files: any video player can play them. */
function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  return <VideoView player={player} style={styles.media} contentFit="contain" nativeControls />;
}

function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: 'close' | 'trash';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={18} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  media: { flex: 1 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.l,
    gap: spacing.m,
  },
  caption: { flex: 1, alignItems: 'center' },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  subtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
});
