import { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, Pressable, ActivityIndicator, Dimensions, Linking, Alert, Platform, Image } from 'react-native';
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
const CARD_WIDTH = SCREEN_WIDTH * 0.8;
const CARD_HEIGHT = CARD_WIDTH * 1.4;

export default function RecommendationScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const theme = useTheme();
    const { category, color } = useLocalSearchParams<{ category: string, color: string }>();
    const { stores, loading, error, requestPermissionAgain } = useNearbyStores(category || '음식점');

    const [result, setResult] = useState<Store | null>(null);
    const [isFlipped, setIsFlipped] = useState(false);
    
    const flipRotation = useSharedValue(0);
    const pulseScale = useSharedValue(1);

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

    const resetCard = () => {
        setIsFlipped(false);
        setResult(null);
        flipRotation.value = withTiming(0, { duration: 600 });
        if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
    };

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

    const openReview = async (store: Store) => {
        const query = encodeURIComponent(`${store.name} ${store.address}`);
        let reviewUrl = '';

        if (store.provider === 'kakao') {
            reviewUrl = store.url || `https://m.map.kakao.com/link/search/${query}`;
        } else {
            reviewUrl = `https://m.place.naver.com/restaurant/search?query=${query}`;
        }

        try {
            await Linking.openURL(reviewUrl);
        } catch (err) {
            console.error('Failed to open review link:', err);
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

                {Platform.OS === 'web' && (
                    <Pressable 
                        style={styles.apkHint} 
                        onPress={() => {
                            if (Platform.OS === 'web') {
                                window.alert('실제 앱(APK) 빌드 방법:\n\n1. 터미널에 eas build -p android --profile preview 입력\n2. 생성된 링크에서 APK 다운로드 후 설치\n\n앱으로 설치하면 이 모든 권한 문제가 사라집니다!');
                            }
                        }}
                    >
                        <ThemedText style={styles.apkHintText}>💡 권한 팝업이 안 뜨나요? 실제 앱(APK)으로 빌드하기</ThemedText>
                    </Pressable>
                )}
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
                <Animated.View style={[styles.card, styles.cardBack, backAnimatedStyle]} pointerEvents={isFlipped ? 'auto' : 'none'}>
                    {result && (
                        <View style={styles.resultContent}>
                            <ThemedText style={styles.resultLabel} themeColor="textSecondary">오늘의 추천 맛집!</ThemedText>
                            <ThemedText style={styles.resultName}>🎉 {result.name} 🎉</ThemedText>
                            
                            {(result.rating || result.reviewCount) && (
                                <Pressable 
                                    style={styles.ratingContainer}
                                    onPress={() => openReview(result)}
                                >
                                    <SymbolView name="star.fill" size={20} tintColor="#FFD700" />
                                    <View style={styles.ratingTextWrapper}>
                                        <ThemedText style={styles.ratingText}>{result.rating}</ThemedText>
                                        <ThemedText themeColor="textSecondary" style={styles.reviewText}>
                                            ({result.reviewCount?.toLocaleString() || 0}+ 리뷰)
                                        </ThemedText>
                                    </View>
                                    <View style={styles.reviewLinkBadge}>
                                        <ThemedText style={styles.reviewLinkText}>리뷰 보기 {'>'}</ThemedText>
                                    </View>
                                </Pressable>
                            )}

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
                                
                                <Pressable style={styles.resetButton} onPress={resetCard}>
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
    
    title: { fontWeight: '800', marginBottom: 40 },

    errorContent: { alignItems: 'center', width: '100%' },
    errorIconContainer: { marginBottom: 24, padding: 20, backgroundColor: 'rgba(255,82,82,0.1)', borderRadius: 40 },
    errorTitle: { marginBottom: 16, fontSize: 24, fontWeight: '800' },
    webGuideBox: { backgroundColor: 'rgba(0,0,0,0.05)', padding: 20, borderRadius: 20, width: '100%', marginBottom: 24 },
    stepList: { marginTop: 12, gap: 8 },
    stepText: { fontSize: 13, fontWeight: '600', color: '#495057' },
    errorDescription: { textAlign: 'center', lineHeight: 22, fontSize: 15, color: '#495057' },
    webWarning: { fontSize: 11, color: '#FF5252', marginTop: 10, fontWeight: '700', textAlign: 'center' },
    
    retryButton: { backgroundColor: '#FF5252', paddingVertical: 18, paddingHorizontal: 40, borderRadius: 16, elevation: 4, shadowColor: '#000', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.2, shadowRadius: 8 },
    retryButtonText: { color: '#FFF', fontSize: 18, fontWeight: '800' },

    apkHint: { marginTop: 30, padding: 10 },
    apkHintText: { fontSize: 13, color: '#868E96', textDecorationLine: 'underline', fontWeight: '500' },

    cardContainer: {
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
    },
    card: {
        position: 'absolute',
        width: '100%',
        height: '100%',
        borderRadius: 40,
        backfaceVisibility: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 15 },
        shadowOpacity: 0.15,
        shadowRadius: 30,
        elevation: 20,
    },
    cardFront: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
        borderWidth: 8,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    cardBack: {
        backgroundColor: '#FFF',
        padding: 20,
        borderWidth: 1,
        borderColor: '#E9ECEF',
    },
    pressable: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    mysteryCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 30,
    },
    mysteryIcon: { fontSize: 60, color: '#FFF', fontWeight: '900' },
    instructionText: { fontSize: 18, color: '#FFF', fontWeight: '800', textAlign: 'center', lineHeight: 26 },

    resultContent: { flex: 1, alignItems: 'center', justifyContent: 'space-between' },
    resultLabel: { fontSize: 14, fontWeight: '600', marginTop: 10 },
    resultName: { fontSize: 24, fontWeight: '900', color: '#FF9F43', textAlign: 'center', marginVertical: 10 },
    
    ratingContainer: { 
        flexDirection: 'row', 
        alignItems: 'center', 
        backgroundColor: '#FFF9DB', 
        paddingVertical: 12, 
        paddingHorizontal: 16, 
        borderRadius: 20,
        width: '100%',
        justifyContent: 'space-between'
    },
    ratingTextWrapper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    ratingText: { fontSize: 18, fontWeight: '900', color: '#495057' },
    reviewText: { fontSize: 13, fontWeight: '500' },
    reviewLinkBadge: { paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: 'rgba(0,0,0,0.1)' },
    reviewLinkText: { fontSize: 13, fontWeight: '800', color: '#FF9F43' },

    infoBox: { width: '100%', alignItems: 'center', gap: 4, marginTop: 10 },
    addressText: { fontSize: 13, textAlign: 'center', lineHeight: 18, paddingHorizontal: 10 },
    distanceText: { fontSize: 13, fontWeight: '800', color: '#54A0FF' },

    actionButtons: { width: '100%', alignItems: 'center', gap: 10, marginBottom: 5 },
    unifiedMapButton: { 
        width: '100%', 
        flexDirection: 'row', 
        alignItems: 'center', 
        justifyContent: 'center',
        backgroundColor: '#4dabf7', 
        paddingVertical: 16, 
        borderRadius: 16, 
        gap: 10,
        shadowColor: '#000', 
        shadowOffset: { width: 0, height: 4 }, 
        shadowOpacity: 0.2, 
        shadowRadius: 8, 
        elevation: 5
    },
    unifiedMapButtonText: { fontWeight: '900', fontSize: 16, color: '#FFF' },
    resetButton: { padding: 8 },
    resetButtonText: { fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' }
});
