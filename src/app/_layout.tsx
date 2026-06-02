import { Stack } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';

export default function RootLayout() {
    const theme = useTheme();

    return (
        <Stack
            screenOptions={{
                title: '오늘의 픽',
                headerStyle: {
                    backgroundColor: theme.background,
                },
                headerTintColor: theme.text,
                headerTitleStyle: {
                    fontWeight: '800',
                },
                headerShadowVisible: false, // 깔끔한 상단 디자인을 위해 쉐도우 제거
            }}
        >
            <Stack.Screen name="index" options={{ title: '홈', headerShown: false }} />
            <Stack.Screen name="roulette" options={{ title: '결과 보기', headerShown: false }} />
        </Stack>
    );
}