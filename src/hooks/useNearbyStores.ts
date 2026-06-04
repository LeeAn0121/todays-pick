import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert, Linking, AppState, AppStateStatus, Platform } from 'react-native';
import * as Location from 'expo-location';
import { getNearbyStoresApi, Store } from '../services/api-service';

export function useNearbyStores(category: string, distance: string = '1000') {
    const [stores, setStores] = useState<Store[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<'permission' | 'fetch' | 'services' | null>(null);
    const [currentLocation, setCurrentLocation] = useState<{ latitude: number, longitude: number } | null>(null);
    const isMounted = useRef(true);
    const watcherSubscription = useRef<Location.LocationSubscription | null>(null);

    const fetchStores = useCallback(async (lat: number, lng: number) => {
        try {
            // 위치 기반 지역명 가져오기 (정확도 향상용)
            const reverseGeo = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
            const region = reverseGeo[0]?.district || reverseGeo[0]?.city || '';

            // API 호출
            const data = await getNearbyStoresApi(lat, lng, category, parseInt(distance), '', region);
            
            // 거리 계산 및 가공
            const processedData = data.map(store => {
                if (store.lat && store.lng && store.lat !== 0) {
                    const dist = calculateDistance(lat, lng, store.lat, store.lng);
                    return { ...store, distance: formatDistance(dist) };
                }
                return store;
            });

            if (isMounted.current) setStores(processedData);
        } catch (err) {
            console.error('Fetch Stores Error:', err);
            if (isMounted.current) setError('fetch');
        } finally {
            if (isMounted.current) setLoading(false);
        }
    }, [category, distance]);

    useEffect(() => {
        isMounted.current = true;

        const startWatching = async () => {
            try {
                const { status } = await Location.getForegroundPermissionsAsync();
                if (status !== 'granted') {
                    // 미결정 상태면 한번 물어봄
                    if (status === 'undetermined') {
                        const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
                        if (newStatus !== 'granted') {
                            setError('permission');
                            setLoading(false);
                            return;
                        }
                    } else {
                        setError('permission');
                        setLoading(false);
                        return;
                    }
                }

                // GPS 활성화 확인
                const isServicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
                if (!isServicesEnabled) {
                    setError('services');
                    setLoading(false);
                    return;
                }

                // 실시간 위치 추적 시작 (주기적 업데이트)
                watcherSubscription.current = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.Balanced,
                        timeInterval: 10000, // 10초마다 체크
                        distanceInterval: 50, // 50미터 이동 시 업데이트
                    },
                    (location) => {
                        const { latitude, longitude } = location.coords;
                        setCurrentLocation({ latitude, longitude });
                        fetchStores(latitude, longitude);
                    }
                );
            } catch (err) {
                console.error('Watch Location Error:', err);
                setError('fetch');
                setLoading(false);
            }
        };

        startWatching();

        return () => {
            isMounted.current = false;
            if (watcherSubscription.current) {
                watcherSubscription.current.remove();
            }
        };
    }, [fetchStores]);

    const requestPermissionAgain = async () => {
        const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
        
        if (status === 'denied' && !canAskAgain && Platform.OS !== 'web') {
            Alert.alert(
                '위치 권한 필요',
                '설정에서 위치 권한을 허용해야 실시간으로 맛집을 찾을 수 있습니다.',
                [
                    { text: '취소', style: 'cancel' },
                    { text: '설정으로 이동', onPress: () => Linking.openSettings() }
                ]
            );
        } else {
            const { status: newStatus } = await Location.requestForegroundPermissionsAsync();
            if (newStatus === 'granted') {
                // watchPosition이 자동으로 트리거되거나 수동 시작 필요할 수 있음
            }
        }
    };

    return { stores, loading, error, requestPermissionAgain, currentLocation };
}

// 하버사인 공식 (Haversine Formula): 위경도 기반 거리 계산 (미터 단위)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371e3; // 지구 반경 (m)
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function formatDistance(meters: number) {
    if (meters < 1000) return `${Math.round(meters)}m`;
    return `${(meters / 1000).toFixed(1)}km`;
}
