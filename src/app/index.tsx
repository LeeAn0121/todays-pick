import { View, Pressable, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

const CATEGORIES = [
    { id: '한식', icon: '🍚', color: '#FF9F43' },
    { id: '중식', icon: '🍜', color: '#EE5A24' },
    { id: '일식', icon: '🍣', color: '#0652DD' },
    { id: '양식', icon: '🍕', color: '#009432' },
    { id: '카페', icon: '☕', color: '#833471' },
    { id: '아무거나', icon: '🎲', color: '#1B1464' },
];

export default function MainScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();

    const handleSelect = (category: string, color: string) => {
        router.push({ pathname: '/roulette', params: { category, color } });
    };

    return (
        <ThemedView style={styles.container}>
            <ScrollView 
                contentContainerStyle={[
                    styles.scrollContent, 
                    { paddingTop: insets.top + Spacing.six, paddingBottom: insets.bottom + Spacing.four }
                ]}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View entering={FadeInDown.duration(800).springify()}>
                    <ThemedText type="title" style={styles.title}>오늘 뭐 먹지? 🤔</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.subtitle}>
                        결정 장애를 해결해 드리는{'\n'}오늘의 픽! 카테고리를 골라보세요.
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
    title: { marginBottom: 12, fontSize: 40 },
    subtitle: { fontSize: 18, marginBottom: 40, lineHeight: 26 },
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