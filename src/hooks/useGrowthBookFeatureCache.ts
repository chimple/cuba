import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  useFeature,
  useFeatureValue,
  useGrowthBook,
} from '@growthbook/growthbook-react';
import {
  BUNDLE_ZIP_URLS,
  LIDO_BUNDLE_ZIP_URLS,
  PAL_LEARNING_RATES_CONFIG,
} from '../common/constants';
import { setCachedGrowthBookFeatureValue } from '../growthbook/Growthbook';
import {
  DAILY_REWARDS_NOTIFICATIONS_CONFIG,
  DAILY_REWARDS_NOTIFICATIONS_DEFAULT,
  DailyRewardsNotificationsConfig,
} from '../services/notifications/dailyRewardsNotificationsConfig';
import {
  getBundleZipUrlsForEnv,
  getLidoBundleZipUrlsForEnv,
  REMOTE_CONFIG_KEYS,
  REMOTE_CONFIG_DEFAULTS,
} from '../services/RemoteConfig';
import { logger } from '../utility/logger';
import { DailyRewardsNotificationScheduler } from '../services/notifications/dailyRewardsNotificationScheduler';
import {
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG,
  SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT,
} from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';
import type { SchoolEnrollmentHomeworkNotificationsConfigInput } from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';
import { normalizeSchoolEnrollmentHomeworkConfig } from '../services/notifications/schoolEnrollmentHomeworkSchedule';

type GrowthBookJsonConfig = Record<string, unknown>;
type GrowthBookStorageLimitConfig = {
  size: number;
  isEnabled: boolean;
};
type GrowthBookFeatureDebugResult<T> = {
  value: T | null;
  source: string;
};

export const useGrowthBookFeatureCache = () => {
  const growthbook = useGrowthBook();
  useEffect(() => {
    DailyRewardsNotificationScheduler.setGrowthBookClient(
      growthbook ?? undefined,
    );
    return () =>
      DailyRewardsNotificationScheduler.setGrowthBookClient(undefined);
  }, [growthbook]);
  const bundleZipUrlsFallbackRef = useRef(getBundleZipUrlsForEnv());
  const lidoBundleZipUrlsFallbackRef = useRef(getLidoBundleZipUrlsForEnv());

  const palLearningRatesConfig = useFeatureValue<GrowthBookJsonConfig>(
    PAL_LEARNING_RATES_CONFIG,
    {},
  );
  const dailyRewardsNotificationsConfig =
    useFeatureValue<DailyRewardsNotificationsConfig>(
      DAILY_REWARDS_NOTIFICATIONS_CONFIG,
      DAILY_REWARDS_NOTIFICATIONS_DEFAULT,
    );
  const schoolEnrollmentHomeworkFeature =
    useFeature<SchoolEnrollmentHomeworkNotificationsConfigInput>(
      SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG,
    );
  const maxAssetStorageMb = useFeatureValue<GrowthBookStorageLimitConfig>(
    REMOTE_CONFIG_KEYS.MAX_ASSET_STORAGE_MB_NEW,
    REMOTE_CONFIG_DEFAULTS[REMOTE_CONFIG_KEYS.MAX_ASSET_STORAGE_MB_NEW],
  );
  const bundleZipUrls = useFeatureValue<string[]>(
    BUNDLE_ZIP_URLS,
    bundleZipUrlsFallbackRef.current,
  );
  const lidoBundleZipUrls = useFeatureValue<string[]>(
    LIDO_BUNDLE_ZIP_URLS,
    lidoBundleZipUrlsFallbackRef.current,
  );

  useEffect(() => {
    if (
      palLearningRatesConfig &&
      typeof palLearningRatesConfig === 'object' &&
      Object.keys(palLearningRatesConfig).length > 0
    ) {
      setCachedGrowthBookFeatureValue(
        PAL_LEARNING_RATES_CONFIG,
        palLearningRatesConfig,
      );
    }
  }, [palLearningRatesConfig]);

  useEffect(() => {
    if (
      dailyRewardsNotificationsConfig &&
      typeof dailyRewardsNotificationsConfig === 'object'
    ) {
      setCachedGrowthBookFeatureValue(
        DAILY_REWARDS_NOTIFICATIONS_CONFIG,
        dailyRewardsNotificationsConfig,
      );
      const timer = window.setTimeout(() => {
        void DailyRewardsNotificationScheduler.prefetchImages(
          dailyRewardsNotificationsConfig,
        ).catch((error) =>
          logger.warn('[Daily Rewards] image prefetch failed', error),
        );
        if (
          Capacitor.getPlatform() === 'android' &&
          (dailyRewardsNotificationsConfig.global_enable ||
            !!Object.keys(growthbook?.getFeatures() ?? {}).length)
        ) {
          void DailyRewardsNotificationScheduler.schedule();
        }
      }, 2000);
      return () => window.clearTimeout(timer);
    }
  }, [dailyRewardsNotificationsConfig, growthbook]);

  useEffect(() => {
    // Wait for GrowthBook's initial load before deciding the feature is absent.
    const growthBookReady = !growthbook || growthbook.ready;
    const featureIsMissing =
      !growthbook ||
      schoolEnrollmentHomeworkFeature.source === 'unknownFeature';
    const config = !growthBookReady
      ? {
          ...SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT,
          global_enable: false,
        }
      : featureIsMissing
        ? SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_DEFAULT
        : normalizeSchoolEnrollmentHomeworkConfig(
            schoolEnrollmentHomeworkFeature.value,
            false,
          );
    setCachedGrowthBookFeatureValue(
      SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATIONS_CONFIG,
      config,
    );
    const timer = window.setTimeout(() => {
      if (Capacitor.isNativePlatform()) {
        void DailyRewardsNotificationScheduler.schedule();
      }
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [
    growthbook,
    schoolEnrollmentHomeworkFeature.source,
    schoolEnrollmentHomeworkFeature.value,
  ]);

  useEffect(() => {
    if (
      maxAssetStorageMb &&
      typeof maxAssetStorageMb === 'object' &&
      typeof maxAssetStorageMb.size === 'number' &&
      Number.isFinite(maxAssetStorageMb.size)
    ) {
      logger.warn(
        `[GrowthBook] max_asset_storage_mb_new evaluated: featureKey=${REMOTE_CONFIG_KEYS.MAX_ASSET_STORAGE_MB_NEW}, value=${JSON.stringify(maxAssetStorageMb)}`,
      );

      setCachedGrowthBookFeatureValue(
        REMOTE_CONFIG_KEYS.MAX_ASSET_STORAGE_MB_NEW,
        maxAssetStorageMb,
      );
    }
  }, [maxAssetStorageMb]);

  useEffect(() => {
    if (!growthbook) return;

    const getFeatureDebugResult = <T>(
      featureKey: string,
      resolvedValue: T,
      fallbackValue: T,
    ): GrowthBookFeatureDebugResult<T> => {
      if (typeof growthbook?.evalFeature === 'function') {
        const result = growthbook.evalFeature<T>(featureKey);
        return {
          value: result?.value ?? null,
          source: result?.source ?? 'unknown',
        };
      }

      return {
        value: resolvedValue,
        source: resolvedValue === fallbackValue ? 'fallback-or-mock' : 'mocked',
      };
    };

    const bundleZipUrlsResult = getFeatureDebugResult(
      BUNDLE_ZIP_URLS,
      bundleZipUrls,
      bundleZipUrlsFallbackRef.current,
    );
    const lidoBundleZipUrlsResult = getFeatureDebugResult(
      LIDO_BUNDLE_ZIP_URLS,
      lidoBundleZipUrls,
      lidoBundleZipUrlsFallbackRef.current,
    );

    // logger.warn('[GrowthBook] bundle ZIP URLs evaluated', {
    //   featureKey: BUNDLE_ZIP_URLS,
    //   growthBookSource: bundleZipUrlsResult.source,
    //   growthBookValue: bundleZipUrlsResult.value,
    //   fallbackValue: bundleZipUrlsFallbackRef.current,
    //   resolvedValue: bundleZipUrls,
    //   usingGrowthBookValue: bundleZipUrlsResult.value !== null,
    // });

    // logger.warn('[GrowthBook] Lido bundle ZIP URLs evaluated', {
    //   featureKey: LIDO_BUNDLE_ZIP_URLS,
    //   growthBookSource: lidoBundleZipUrlsResult.source,
    //   growthBookValue: lidoBundleZipUrlsResult.value,
    //   fallbackValue: lidoBundleZipUrlsFallbackRef.current,
    //   resolvedValue: lidoBundleZipUrls,
    //   usingGrowthBookValue: lidoBundleZipUrlsResult.value !== null,
    // });

    setCachedGrowthBookFeatureValue(BUNDLE_ZIP_URLS, bundleZipUrls);
    setCachedGrowthBookFeatureValue(LIDO_BUNDLE_ZIP_URLS, lidoBundleZipUrls);
  }, [growthbook, bundleZipUrls, lidoBundleZipUrls]);
};
