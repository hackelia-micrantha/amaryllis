import type { DownloadTask } from '@kesha-antonov/react-native-background-downloader';
import { useState, useMemo, useEffect } from 'react';
import { Animated, StyleSheet, View, Text } from 'react-native';
import {
  useBackgroundDownloader,
  type BackgroundDownloaderParams,
} from './hooks';

type WelcomeScreenProps = {
  onComplete: () => void;
};

export const WelcomeScreen = ({ onComplete }: WelcomeScreenProps) => {
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | undefined>(undefined);
  const [animatedProgress] = useState(() => new Animated.Value(0));

  const models = useMemo<BackgroundDownloaderParams>(
    () => [
      {
        jobId: 'amaryllis-model',
        filename: 'amaryllis.model',
        url: 'https://download.micrantha.com/model?type=llm&app=amaryllis',
      },
      {
        jobId: 'amaryllis-vision',
        filename: 'amaryllis.vision',
        url: 'https://download.micrantha.com/model?type=vision&app=amaryllis',
      },
    ],
    []
  );

  const { completedDownloads, tasks } = useBackgroundDownloader(models);

  useEffect(() => {
    tasks.forEach((task: DownloadTask) => {
      task
        .progress(({ bytesDownloaded, bytesTotal }) => {
          const ratio = bytesTotal > 0 ? bytesDownloaded / bytesTotal : 0;
          setProgress(
            Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0
          );
        })
        .error(({ error: err }) => {
          setError(err);
        });
    });
  }, [tasks]);

  useEffect(() => {
    const animation = Animated.timing(animatedProgress, {
      toValue: progress,
      duration: 250,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [animatedProgress, progress]);

  useEffect(() => {
    if (completedDownloads === models.length) {
      onComplete();
    }
  }, [completedDownloads, models.length, onComplete]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Downloading AI Model</Text>

      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Model download progress"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(progress * 100),
        }}
        style={styles.progressTrack}
      >
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: animatedProgress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  progressTrack: {
    width: 300,
    height: 8,
    borderWidth: 1,
    borderColor: '#4CAF50',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  error: {
    color: 'red',
  },
  title: {
    fontSize: 18,
    marginBottom: 20,
  },
  success: {
    marginTop: 20,
    fontSize: 16,
    color: 'green',
  },
});
