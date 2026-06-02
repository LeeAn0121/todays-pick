import { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Pressable, ActivityIndicator, Dimensions, Linking, Alert, Platform, Image, ScrollView as NativeScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { 
    useSharedValue, 
    useAnimatedStyle, 
    withTiming, 
    withRepeat,
    withSequence,
    interpolate,
    Extrapolate,
    FadeIn, 
    FadeInUp, 
    ZoomIn 
} from 'react-native-reanimated';
import { SymbolView } from 'expo-symbols';
import * as Haptics from 'expo-haptics';
import { useNearbyStores } from '../hooks/useNearbyStores';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Store } from '../services/api-service';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.85;
const CARD_HEIGHT = CARD_WIDTH * 1.55;

export default function RecommendationScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const theme = useTheme();
    const { category, color } = useLocalSearchParams<{ category: string, color: string }>();
    const { stores, loading, error, requestPermissionAgain } = useNearbyStores(category || '음식점');

    const [result, setResult] = useState<Store | null>(null);
    const [isFlipped, setIsFlipped] = useState(false);
    
    // 애니메이션 값들
    const flipRotation = useSharedValue(0);
    const pulseScale = useSharedValue(1);

    // 펄스 애니메이션 시작
    useEffect(() => {
        if (!isFlipped) {
            pulseScale.value = withRepeat(
                withSequence(
                    withTiming(1.05, { duration: 1000 }),
                    withTiming(1, { duration: 1000 })
                ),
                -1,
                true
            );
        } else {
            pulseScale.value = withTiming(1);
        }
    }, [isFlipped]);

    const handleFlip = useCallback(() => {
        if (stores.length === 0 || isFlipped) return;
        const randomIndex = Math.floor(Math.random() * stores.length);
        setResult(stores[randomIndex]);
        if (Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        setIsFlipped(true);
        flipRotation.value = withTiming(180, { duration: 800 });
    }, [stores, isFlipped]);

    const refreshResult = useCallback(() => {
        if (stores.length === 0) return;

        // 1. 현재와 다른 새로운 맛집 선정 (결과가 2개 이상일 때)
        let nextIndex;
        if (stores.length > 1) {
            do {
                nextIndex = Math.floor(Math.random() * stores.length);
            } while (result && stores[nextIndex].name === result.name);
        } else {
            nextIndex = 0;
        }
        
        setResult(stores[nextIndex]);

        // 2. 햅틱 피드백 (정보 갱신 알림)
        if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
    }, [stores, result]);

    const openMapChooser = async (name: string, address: string) => {
        const query = encodeURIComponent(`${name} ${address}`);
        if (Platform.OS === 'web') {
            await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
            return;
        }
        const geoUrl = Platform.select({
            ios: `maps://0,0?q=${query}`,
            android: `geo:0,0?q=${query}`,
        }) || `geo:0,0?q=${query}`;
        try {
            await Linking.openURL(geoUrl);
        } catch (err) {
            await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
        }
    };

    const frontAnimatedStyle = useAnimatedStyle(() => {
        const rotateValue = flipRotation.value;
        return {
            transform: [
                { rotateY: `${rotateValue}deg` },
                { scale: pulseScale.value }
            ],
            opacity: interpolate(rotateValue, [85, 90], [1, 0], Extrapolate.CLAMP),
        };
    });

    const backAnimatedStyle = useAnimatedStyle(() => {
        const rotateValue = flipRotation.value;
        return {
            transform: [
                { rotateY: `${rotateValue - 180}deg` },
            ],
            opacity: interpolate(rotateValue, [90, 95], [0, 1], Extrapolate.CLAMP),
        };
    });

    const handleBack = useCallback(() => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/');
        }
    }, [router]);

    const BackButton = () => (
        <Pressable 
            onPress={handleBack} 
            style={[styles.backButton, { top: insets.top + Spacing.two }]}
        >
            <ThemedView type="backgroundElement" style={styles.backButtonInner}>
                <SymbolView 
                    name="chevron.left" 
                    size={20} 
                    tintColor={theme.text} 
                    fallback={<ThemedText style={{fontSize: 20}}>←</ThemedText>}
                />
            </ThemedView>
        </Pressable>
    );

    if (loading) return (
        <ThemedView style={styles.centerContainer}>
            <BackButton />
            <ActivityIndicator size="large" color="#FF9F43" />
            <ThemedText style={styles.loadingText} themeColor="textSecondary">주변 {category} 맛집을 탐색 중입니다... 🕵️‍♂️</ThemedText>
        </ThemedView>
    );

    if (error === 'permission' || error === 'services') return (
        <ThemedView style={styles.centerContainer}>
            <BackButton />
            <Animated.View entering={FadeInUp} style={styles.errorContent}>
                <View style={styles.errorIconContainer}>
                    <SymbolView 
                        name={error === 'permission' ? "location.slash.fill" : "antenna.radiowaves.left.and.right.slash"} 
                        size={60} 
                        tintColor="#FF5252" 
                    />
                </View>
                <ThemedText type="subtitle" style={styles.errorTitle}>
                    {error === 'permission' ? '위치 권한이 필요해요' : 'GPS가 꺼져있어요'}
                </ThemedText>
                <View style={styles.webGuideBox}>
                    <ThemedText style={styles.errorDescription}>
                        {Platform.OS === 'web' 
                            ? '브라우저 보안 제약으로 인해\n[설정] 버튼을 직접 열 수 없습니다.'
                            : '주변 맛집을 찾으려면 위치 권한이 필요합니다.'}
                    </ThemedText>
                    {Platform.OS === 'web' && error === 'permission' && (
                        <View style={styles.stepList}>
                            <ThemedText style={styles.stepText}>1️⃣ 주소창 옆 [🔒], [ℹ️], 또는 [⊦] 아이콘 클릭</ThemedText>
                            <ThemedText style={styles.stepText}>2️⃣ [권한] 또는 [사이트 설정] 선택</ThemedText>
                            <ThemedText style={styles.stepText}>3️⃣ [위치]를 [허용]으로 변경 후 새로고침</ThemedText>
                            <ThemedText style={styles.webWarning}>⚠️ 주소가 https가 아니면 권한 요청이 차단될 수 있습니다.</ThemedText>
                        </View>
                    )}
                </View>
                <Pressable style={styles.retryButton} onPress={requestPermissionAgain}>
                    <ThemedText style={styles.retryButtonText}>
                        {error === 'permission' 
                            ? (Platform.OS === 'web' ? '허용 완료 후 다시 확인' : '권한 설정하러 가기') 
                            : '다시 시도하기'}
                    </ThemedText>
                </Pressable>
            </Animated.View>
        </ThemedView>
    );

    return (
        <ThemedView style={styles.container}>
            <BackButton />

            <Animated.View entering={FadeIn.delay(300)} style={{ marginTop: insets.top + Spacing.six }}>
                <ThemedText type="subtitle" style={styles.title}>{category} 뽑기</ThemedText>
            </Animated.View>

            <View style={styles.cardContainer}>
                {/* 카드 앞면: 미스터리 카드 */}
                <Animated.View style={[styles.card, styles.cardFront, { backgroundColor: color || '#FF9F43' }, frontAnimatedStyle]}>
                    <Pressable onPress={handleFlip} style={styles.pressable}>
                        <ThemedView type="backgroundElement" style={styles.mysteryCircle}>
                            <ThemedText style={styles.mysteryIcon}>?</ThemedText>
                        </ThemedView>
                        <ThemedText style={styles.instructionText}>카드를 터치하여{'\n'}오늘의 픽을 확인하세요!</ThemedText>
                    </Pressable>
                </Animated.View>

                {/* 카드 뒷면: 결과 카드 */}
                <Animated.View 
                    style={[styles.card, styles.cardBack, backAnimatedStyle, { pointerEvents: isFlipped ? 'auto' : 'none' }]}
                >
                    {result && (
                        <View style={styles.resultContent}>
                            <View style={styles.resultHeader}>
                                <View style={[
                                    styles.statusBadge, 
                                    { backgroundColor: result.isOpen === undefined ? '#F1F3F5' : (result.isOpen ? '#E7F5FF' : '#FFF5F5') }
                                ]}>
                                    <ThemedText style={[
                                        styles.statusText, 
                                        { color: result.isOpen === undefined ? '#868E96' : (result.isOpen ? '#228BE6' : '#FA5252') }
                                    ]}>
                                        {result.isOpen === undefined ? '영업 정보 없음' : (result.isOpen ? '● 영업 중' : '○ 영업 종료')}
                                    </ThemedText>
                                </View>
                                <ThemedText style={styles.resultLabel} themeColor="textSecondary">오늘의 추천 맛집!</ThemedText>
                            </View>

                            <ThemedText style={styles.resultName} numberOfLines={1}>🎉 {result.name} 🎉</ThemedText>
                            
                            {/* 관련 이미지 갤러리 */}
                            <View style={styles.galleryWrapper}>
                                <NativeScrollView 
                                    horizontal 
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.galleryContent}
                                >
                                    {result.images && result.images.length > 0 ? (
                                        result.images.map((img, idx) => (
                                            <Image 
                                                key={idx} 
                                                source={{ uri: img }} 
                                                style={styles.galleryImage} 
                                                resizeMode="cover"
                                            />
                                        ))
                                    ) : (
                                        <View style={[styles.galleryImage, styles.imagePlaceholder]}>
                                            <ThemedText style={styles.placeholderText}>사진 정보 없음</ThemedText>
                                        </View>
                                    )}
                                </NativeScrollView>
                            </View>

                            <View style={styles.detailsBox}>
                                <View style={styles.ratingRow}>
                                    <SymbolView name="star.fill" size={16} tintColor="#FFD700" />
                                    <ThemedText style={styles.ratingText}>
                                        {result.rating ? result.rating : '평점 없음'}
                                    </ThemedText>
                                    {result.reviewCount !== undefined && (
                                        <ThemedText themeColor="textSecondary" style={styles.reviewText}>
                                            ({result.reviewCount?.toLocaleString() || 0}+ 리뷰)
                                        </ThemedText>
                                    )}
                                </View>
                                
                                <View style={styles.hoursRow}>
                                    <SymbolView name="clock.fill" size={14} tintColor="#868E96" />
                                    <ThemedText style={styles.hoursText} themeColor="textSecondary">
                                        {result.businessHours || '영업시간 정보 없음'}
                                    </ThemedText>
                                </View>
                            </View>

                            <View style={styles.infoBox}>
                                <ThemedText style={styles.addressText} numberOfLines={2} themeColor="textSecondary">📍 {result.address}</ThemedText>
                                {result.distance && <ThemedText style={styles.distanceText}>내 위치에서 {result.distance}</ThemedText>}
                            </View>

                            <View style={styles.actionButtons}>
                                <Pressable 
                                    style={styles.unifiedMapButton} 
                                    onPress={() => openMapChooser(result.name, result.address)}
                                >
                                    <SymbolView name="map.fill" size={18} tintColor="#FFF" />
                                    <ThemedText style={styles.unifiedMapButtonText}>지도 앱에서 위치 확인 (선택)</ThemedText>
                                </Pressable>
                                
                                <Pressable style={styles.resetButton} onPress={refreshResult}>
                                    <ThemedText style={styles.resetButtonText} themeColor="textSecondary">다시 뽑기</ThemedText>
                                </Pressable>
                            </View>
                        </View>
                    )}
                </Animated.View>
            </View>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, alignItems: 'center' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
    loadingText: { marginTop: 24, fontSize: 18, fontWeight: '600', textAlign: 'center' },
    backButton: { position: 'absolute', left: 24, zIndex: 100 },
    backButtonInner: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' },
    title: { fontWeight: '800', marginBottom: 20 },
    errorContent: { alignItems: 'center', width: '100%' },
    errorIconContainer: { marginBottom: 24, padding: 20, backgroundColor: 'rgba(255,82,82,0.1)', borderRadius: 40 },
    errorTitle: { marginBottom: 16, fontSize: 24, fontWeight: '800' },
    webGuideBox: { backgroundColor: 'rgba(0,0,0,0.05)', padding: 20, borderRadius: 20, width: '100%', marginBottom: 24 },
    stepList: { marginTop: 12, gap: 8 },
    stepText: { fontSize: 13, fontWeight: '600', color: '#495057' },
    errorDescription: { textAlign: 'center', lineHeight: 22, fontSize: 15, color: '#495057' },
    webWarning: { fontSize: 11, color: '#FF5252', marginTop: 10, fontWeight: '700', textAlign: 'center' },
    retryButton: { backgroundColor: '#FF5252', paddingVertical: 18, paddingHorizontal: 40, borderRadius: 16, elevation: 4 },
    retryButtonText: { color: '#FFF', fontSize: 18, fontWeight: '800' },
    cardContainer: { width: CARD_WIDTH, height: CARD_HEIGHT, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
    card: { position: 'absolute', width: '100%', height: '100%', borderRadius: 40, backfaceVisibility: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 15 }, shadowOpacity: 0.15, shadowRadius: 30, elevation: 20 },
    cardFront: { justifyContent: 'center', alignItems: 'center', padding: 40, borderWidth: 8, borderColor: 'rgba(255,255,255,0.3)' },
    cardBack: { backgroundColor: '#FFF', padding: 16, borderWidth: 1, borderColor: '#E9ECEF' },
    pressable: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
    mysteryCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 30 },
    mysteryIcon: { fontSize: 60, color: '#FFF', fontWeight: '900' },
    instructionText: { fontSize: 18, color: '#FFF', fontWeight: '800', textAlign: 'center', lineHeight: 26 },
    resultContent: { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
    resultHeader: { width: '100%', alignItems: 'center', marginTop: 5 },
    statusBadge: { paddingVertical: 4, paddingHorizontal: 12, borderRadius: 12, marginBottom: 8 },
    statusText: { fontSize: 11, fontWeight: '800' },
    resultLabel: { fontSize: 13, fontWeight: '600' },
    resultName: { fontSize: 20, fontWeight: '900', color: '#FF9F43', textAlign: 'center', marginVertical: 6 },
    galleryWrapper: { width: '100%', height: 110, marginVertical: 8 },
    galleryContent: { paddingHorizontal: 4, gap: 10 },
    galleryImage: { width: 150, height: 110, borderRadius: 16, backgroundColor: '#F8F9FA', borderWidth: 1, borderColor: '#E9ECEF' },
    imagePlaceholder: { justifyContent: 'center', alignItems: 'center', width: CARD_WIDTH - 32 },
    placeholderText: { fontSize: 12, color: '#ADB5BD', fontWeight: '600' },
    detailsBox: { alignItems: 'center', gap: 4 },
    ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    ratingText: { fontSize: 16, fontWeight: '900', color: '#495057' },
    reviewText: { fontSize: 13, fontWeight: '500' },
    hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    hoursText: { fontSize: 12, fontWeight: '600' },
    infoBox: { width: '100%', alignItems: 'center', gap: 2 },
    addressText: { fontSize: 12, textAlign: 'center', lineHeight: 16, paddingHorizontal: 5 },
    distanceText: { fontSize: 13, fontWeight: '800', color: '#54A0FF' },
    actionButtons: { width: '100%', alignItems: 'center', gap: 8, marginBottom: 5 },
    unifiedMapButton: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#4dabf7', paddingVertical: 16, borderRadius: 16, gap: 10, elevation: 5 },
    unifiedMapButtonText: { fontWeight: '900', fontSize: 16, color: '#FFF' },
    resetButton: { padding: 8 },
    resetButtonText: { fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' }
});
