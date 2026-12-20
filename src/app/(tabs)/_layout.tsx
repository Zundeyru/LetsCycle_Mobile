import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CustomTabBar } from '@/components/navigation/CustomTabBar';
import { SideNav } from '@/components/navigation/SideNav';
import { Colors } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';

export default function TabLayout() {
  const { isDesktop } = useResponsive();

  return (
    // Desktop: sidebar di kiri + konten di kanan. HP/tablet: konten penuh + tab bar mengambang di bawah.
    <View style={[styles.container, isDesktop && styles.row]}>
      {isDesktop && <SideNav />}
      <View style={styles.content}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: { display: 'none' },
            sceneStyle: { backgroundColor: Colors.background },
          }}>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="location" />
          <Tabs.Screen name="marketplace" />
          <Tabs.Screen name="deposits" />
          <Tabs.Screen name="account" />
        </Tabs>
      </View>
      {!isDesktop && <CustomTabBar />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  row: { flexDirection: 'row' },
  content: { flex: 1 },
});
