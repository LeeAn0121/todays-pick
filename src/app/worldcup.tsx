import { View, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function WorldCupScreen() {
    return (
        <ThemedView style={styles.container}>
            <ThemedText type="title">맛집 월드컵</ThemedText>
            <ThemedText themeColor="textSecondary">곧 준비될 기능입니다! 🏆</ThemedText>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center' }
});
