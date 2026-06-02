import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert, Linking, AppState, AppStateStatus, Platform } from 'react-native';
import * as Location from 'expo-location';
import { getNearbyStoresApi, Store } from '../services/api-service';

export function useNearbyStores(category: string) {
    const [stores, setStores] = useState<Store[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<'permission' | 'fetch' | 'services' | null>(null);
    const isMounted = useRef(true);

    const checkAndFetchStores = useCallback(async (forceRequest = false) => {
        if (!isMounted.current) return;

        try {
            setLoading(true);
            setError(null);

            // 1. 권한 상태 조회
            const { status: existingStatus } = await Location.getForegroundPermissionsAsync();

            let finalStatus = existingStatus;

            // 2. 권한이 미결정(undetermined)이거나 강제 요청인 경우
            if (existingStatus === 'undetermined' || forceRequest) {
                const { status: requestedStatus } = await Location.requestForegroundPermissionsAsync();
                finalStatus = requestedStatus;
            }

            if (finalStatus !== 'granted') {
                setError('permission');
                setLoading(false);
                return;
            }

            // 3. GPS 활성화 확인 (권한 획득 후 확인)
            const isServicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
            if (!isServicesEnabled) {
                setError('services');
                setLoading(false);
                return;
            }

            // 4. 위치 정보 가져오기 (타임아웃 설정)
            const location = await Promise.race([
                Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
                new Promise<null>((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000))
            ]);

            if (!location) throw new Error('Failed to get location');

            const { latitude, longitude } = location.coords;

            // 5. API 호출
            const data = await getNearbyStoresApi(latitude, longitude, category);
            setStores(data);
        } catch (err) {
            console.error('Location Error:', err);
            setError('fetch');
        } finally {
            if (isMounted.current) setLoading(false);
        }
    }, [category]);

    useEffect(() => {
        isMounted.current = true;

        // 최초 실행: 권한이 이미 있다면 바로 가져오고, 없으면 권한 요청 UI를 띄우기 위해 loading 종료
        Location.getForegroundPermissionsAsync().then(({ status }) => {
            if (status === 'granted') {
                checkAndFetchStores();
            } else {
                setError('permission');
                setLoading(false);
            }
        });

        const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
            if (nextAppState === 'active' && (error === 'permission' || error === 'services')) {
                checkAndFetchStores();
            }
        });

        return () => {
            isMounted.current = false;
            subscription.remove();
        };
    }, [error, checkAndFetchStores]);

    const requestPermissionAgain = async () => {
        const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();

        if (status === 'denied' && !canAskAgain && Platform.OS !== 'web') {
            Alert.alert(
                '위치 권한 필요',
                '설정에서 위치 권한을 직접 허용해 주셔야 주변 맛집을 찾을 수 있습니다.',
                [
                    { text: '취소', style: 'cancel' },
                    { text: '설정으로 이동', onPress: () => Linking.openSettings() }
                ]
            );
        } else {
            // 시스템 팝업을 다시 시도하거나 웹의 경우 브라우저 팝업 유도
            await checkAndFetchStores(true);
        }
    };

    return { stores, loading, error, retry: () => checkAndFetchStores(true), requestPermissionAgain };
}