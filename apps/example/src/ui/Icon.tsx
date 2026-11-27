import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

/** SF Symbols on iOS, Material Symbols on Android. */
const ICONS = {
  glasses: { ios: 'eyeglasses', android: 'eyeglasses' },
  camera: { ios: 'camera.fill', android: 'photo_camera' },
  display: { ios: 'text.viewfinder', android: 'fit_screen' },
  simulator: { ios: 'wrench.and.screwdriver.fill', android: 'construction' },
  battery: { ios: 'battery.75percent', android: 'battery_5_bar' },
  charging: { ios: 'battery.100percent.bolt', android: 'battery_charging_full' },
  worn: { ios: 'person.fill', android: 'person' },
  hinges: { ios: 'arrow.left.and.right', android: 'open_in_full' },
  thermometer: { ios: 'thermometer.medium', android: 'thermostat' },
  link: { ios: 'link', android: 'link' },
  check: { ios: 'checkmark', android: 'check' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  stop: { ios: 'stop.fill', android: 'stop' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  info: { ios: 'info.circle.fill', android: 'info' },
  trash: { ios: 'trash', android: 'delete' },
  photo: { ios: 'photo.on.rectangle', android: 'photo_library' },
  snapshot: { ios: 'viewfinder', android: 'center_focus_strong' },
  close: { ios: 'xmark', android: 'close' },
  power: { ios: 'power', android: 'power_settings_new' },
  tap: { ios: 'hand.tap.fill', android: 'touch_app' },
  shield: { ios: 'lock.shield.fill', android: 'shield_lock' },
  microphone: { ios: 'mic.fill', android: 'mic' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh' },
  timer: { ios: 'timer', android: 'timer' },
  recipe: { ios: 'fork.knife', android: 'restaurant' },
  update: { ios: 'arrow.down.circle.fill', android: 'system_update' },
  server: { ios: 'network', android: 'lan' },
  video: { ios: 'film', android: 'movie' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome' },
  record: { ios: 'record.circle', android: 'radio_button_checked' },
  stopRecording: { ios: 'stop.circle.fill', android: 'stop_circle' },
  labs: { ios: 'flask.fill', android: 'science' },
  inputs: { ios: 'hand.point.up.left.fill', android: 'gesture' },
  motion: { ios: 'gyroscope', android: 'explore' },
  speech: { ios: 'waveform', android: 'graphic_eq' },
  voice: { ios: 'mic.badge.plus', android: 'record_voice_over' },
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
}) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
