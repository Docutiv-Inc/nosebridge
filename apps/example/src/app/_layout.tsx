import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { GlassesProvider } from '@/glasses/GlassesProvider';
import { SIMULATOR_AVAILABLE, SimulatorProvider } from '@/simulator/SimulatorProvider';
import { useColors } from '@/ui';

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = useColors();
  return (
    // The glasses connection lives above the tabs, so every tab shares one session.
    <GlassesProvider>
      <SimulatorProvider>
        <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
          <StatusBar style="auto" />
          <NativeTabs tintColor={colors.accent}>
            <NativeTabs.Trigger name="index">
              <NativeTabs.Trigger.Label>Glasses</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="eyeglasses" md="eyeglasses" />
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="camera">
              <NativeTabs.Trigger.Label>Camera</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="camera.fill" md="photo_camera" />
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="display">
              <NativeTabs.Trigger.Label>Display</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="text.viewfinder" md="fit_screen" />
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="labs">
              <NativeTabs.Trigger.Label>Labs</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="flask.fill" md="science" />
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="simulator" hidden={!SIMULATOR_AVAILABLE}>
              <NativeTabs.Trigger.Label>Simulator</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="wrench.and.screwdriver.fill" md="construction" />
            </NativeTabs.Trigger>
          </NativeTabs>
        </ThemeProvider>
      </SimulatorProvider>
    </GlassesProvider>
  );
}
