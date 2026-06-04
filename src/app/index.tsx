import { useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const CATEGORIES = [
    { id: '한식', icon: '🍚', color: '#FF9F43' },
    { id: '중식', icon: '🍜', color: '#EE5A24' },
    { id: '일식', icon: '🍣', color: '#0652DD' },
    { id: '양식', icon: '🍕', color: '#009432' },
    { id: '카페', icon: '☕', color: '#833471' },
    { id: '아무거나', icon: '🎲', color: '#1B1464' },
];

const DISTANCES = [
    { label: '100m', value: 100 },
    { label: '300m', value: 300 },
    { label: '500m', value: 500 },
    { label: '1km', value: 1000 },
    { label: '2km', value: 2000 },
];

export default function MainScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const theme = useTheme();

    const [selectedDistance, setSelectedDistance] = useState(1000); // 기본 1km

    const handleSelect = (category: string, color: string) => {
        router.push({ 
            pathname: '/roulette', 
            params: { 
                category, 
                color,
                distance: selectedDistance.toString()
            } 
        });
    };

    return (
        <ThemedView style={styles.container}>
            <ScrollView 
                contentContainerStyle={[
                    styles.scrollContent, 
                    { paddingTop: insets.top + Spacing.four, paddingBottom: insets.bottom + Spacing.four }
                ]}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View entering={FadeInDown.duration(800).springify()}>
                    <ThemedText type="title" style={styles.title}>오늘 뭐 먹지? 🤔</ThemedText>
                    
                    {/* 거리 필터 섹션 */}
                    <ThemedText style={styles.filterLabel} themeColor="textSecondary">내 주변 반경 설정</ThemedText>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.distanceContainer}>
                        {DISTANCES.map((dist) => (
                            <Pressable
                                key={dist.value}
                                onPress={() => setSelectedDistance(dist.value)}
                                style={[
                                    styles.distanceChip,
                                    { 
                                        backgroundColor: selectedDistance === dist.value ? theme.text : theme.backgroundElement,
                                        borderColor: theme.border
                                    }
                                ]}
                            >
                                <ThemedText style={[
                                    styles.distanceText,
                                    { color: selectedDistance === dist.value ? theme.background : theme.textSecondary }
                                ]}>
                                    {dist.label}
                                </ThemedText>
                            </Pressable>
                        ))}
                    </ScrollView>

                    <ThemedText themeColor="textSecondary" style={styles.subtitle}>
                        원하는 카테고리를 선택하여 추천을 받아보세요.
                    </ThemedText>
                </Animated.View>

                <View style={styles.grid}>
                    {CATEGORIES.map((item, index) => (
                        <Animated.View 
                            key={item.id} 
                            entering={FadeInDown.delay(200 + index * 100).duration(600).springify()}
                            style={styles.cardWrapper}
                        >
                            <Pressable
                                style={({ pressed }) => [
                                    styles.card,
                                    { backgroundColor: item.color, transform: [{ scale: pressed ? 0.96 : 1 }] }
                                ]}
                                onPress={() => handleSelect(item.id, item.color)}
                            >
                                <View style={styles.iconContainer}>
                                    <ThemedText style={styles.cardIcon}>{item.icon}</ThemedText>
                                </View>
                                <ThemedText style={styles.cardText}>{item.id}</ThemedText>
                            </Pressable>
                        </Animated.View>
                    ))}
                </View>
            </ScrollView>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: { paddingHorizontal: 24 },
    title: { marginBottom: 20, fontSize: 32, fontWeight: '900' },
    
    filterLabel: { fontSize: 14, fontWeight: '700', marginBottom: 12, marginLeft: 4 },
    distanceContainer: { flexDirection: 'row', marginBottom: 30 },
    distanceChip: {
        paddingHorizontal: 20, paddingVertical: 10, borderRadius: 14,
        marginRight: 8, borderWidth: 1,
    },
    distanceText: { fontSize: 14, fontWeight: '800' },

    subtitle: { fontSize: 16, marginBottom: 20, fontWeight: '600' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    cardWrapper: { width: '47%', marginBottom: 16 },
    card: {
        aspectRatio: 1, borderRadius: 32, justifyContent: 'center', alignItems: 'center',
        shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 6,
        padding: 20
    },
    iconContainer: {
        width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center', alignItems: 'center', marginBottom: 12
    },
    cardIcon: { fontSize: 32 },
    cardText: { fontSize: 20, fontWeight: '800', color: '#FFF' }
});
