import { useEffect } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Directory, Filesystem } from '@capacitor/filesystem';
import {
  CACHE_IMAGE,
  DOWNLOADING_CHAPTER_ID,
  DOWNLOAD_BUTTON_LOADING_STATUS,
  IS_CUBA,
  OFFLINE_LESSON_INDEX_UPDATED_EVENT,
  OFFLINE_IMPORT_COMPLETED_EVENT,
  OFFLINE_IMPORT_PROGRESS_EVENT,
  OFFLINE_IMPORT_FAILED_EVENT,
  PortPlugin,
} from '../common/constants';
import { Util } from '../utility/util';
import {
  DAILY_REWARDS_ACTIVITY_CHANGED,
  DailyRewardsNotificationScheduler,
} from '../services/notifications/dailyRewardsNotificationScheduler';
import { logger } from '../utility/logger';
import { DAILY_REWARDS_LOCAL_NOTIFICATION_TYPE } from '../services/notifications/dailyRewardsNotificationsConfig';
import { SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE } from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';

interface ExtraData {
  notificationType?: string;
  notification_id?: string;
  parent_user_id?: string;
  rewardProfileId?: string;
  classId?: string;
  target_student_id?: string;
  deep_link?: string;
  template_id?: string;
  campaign_id?: string;
  language?: string;
  scheduled_at?: string;
}

type PluginListenerHandle = { remove: () => void };

type NotificationPortPlugin = PortPlugin & {
  addListener?: (
    eventName: 'notificationOpened',
    listenerFunc: (data: ExtraData | undefined) => void,
  ) => PluginListenerHandle | Promise<PluginListenerHandle>;
};

type RichLocalNotificationsPlugin = {
  addListener(
    eventName: 'notificationActionPerformed',
    listenerFunc: () => void,
  ): Promise<PluginListenerHandle>;
  getPendingAction(): Promise<ExtraData | undefined>;
};

type OfflineContentEventPlugin = {
  getImportStatus(): Promise<{
    active?: boolean;
    completed?: boolean;
    failed?: boolean;
    message?: string;
    percent?: number;
    stage?: string;
  }>;
  addListener(
    eventName: 'offlineImportCompleted',
    listenerFunc: (data: { success?: boolean }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'offlineImportProgress',
    listenerFunc: (data: { percent?: number; stage?: string }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'offlineImportFailed',
    listenerFunc: (data: { message?: string }) => void,
  ): Promise<PluginListenerHandle>;
};

const processNotificationData = (data: ExtraData | undefined) => {
  Util.navigateTabByNotificationData(data);
};

const getNotificationData = async () => {
  if (!Capacitor.isNativePlatform()) return;

  if (!Util.port) Util.port = registerPlugin<PortPlugin>('Port');
  if (Util.port && typeof Util.port.fetchNotificationData === 'function') {
    try {
      const data = await Util.port.fetchNotificationData();
      if (data) {
        processNotificationData(data);
      }
    } catch (error) {
      logger.error('Error retrieving notification data:', error);
    }
  } else {
    logger.warn('Util.port or fetchNotificationData is not available.');
  }
};

const updateAvatarSuggestionJson = async () => {
  try {
  } catch (error) {
    logger.error('Util.migrateLocalJsonFile failed ', error);
  }
};

export const useNativeAppListeners = () => {
  useEffect(() => {
    void Util.syncImportedLessonIds();
    void Util.syncImportedContentMetadata();
    localStorage.setItem(DOWNLOAD_BUTTON_LOADING_STATUS, JSON.stringify(false));
    localStorage.setItem(DOWNLOADING_CHAPTER_ID, JSON.stringify(false));
    localStorage.setItem(IS_CUBA, '1');

    let appStateListener: PluginListenerHandle | undefined;
    let appUrlOpenListener: PluginListenerHandle | undefined;
    let notificationOpenedListener: PluginListenerHandle | undefined;
    let localNotificationActionListener: PluginListenerHandle | undefined;
    let richLocalNotificationActionListener: PluginListenerHandle | undefined;
    let offlineImportListener: PluginListenerHandle | undefined;
    let offlineImportProgressListener: PluginListenerHandle | undefined;
    let offlineImportFailedListener: PluginListenerHandle | undefined;

    void Promise.resolve(
      CapApp.addListener?.('appStateChange', (state) => {
        Util.onAppStateChange(state);
        if (state.isActive) {
          // An installer may still be finishing after the first app launch.
          // Re-checking here makes the metadata merge complete without a reinstall.
          void Util.syncImportedLessonIds();
          void Util.syncImportedContentMetadata();
        }
        if (!state.isActive) void DailyRewardsNotificationScheduler.schedule();
      }),
    ).then((listener) => {
      appStateListener = listener;
    });

    const onPathwayActivityChanged = () => {
      // Android checks SQLite when the alarm fires; iOS still schedules from activity.
      if (Capacitor.getPlatform() !== 'android') {
        void DailyRewardsNotificationScheduler.schedule();
      }
    };
    window.addEventListener(
      DAILY_REWARDS_ACTIVITY_CHANGED,
      onPathwayActivityChanged,
    );

    if (Capacitor.isNativePlatform()) {
      const portPlugin = registerPlugin<NotificationPortPlugin>('Port');
      void Promise.resolve(
        portPlugin.addListener?.('notificationOpened', (data) => {
          if (data) processNotificationData(data);
        }),
      ).then((listener) => {
        notificationOpenedListener = listener;
      });

      void LocalNotifications.addListener(
        'localNotificationActionPerformed',
        (event) => {
          const extraData = event.notification.extra as ExtraData | undefined;
          const data = {
            ...(extraData ?? {}),
            notification_id:
              extraData?.notification_id ?? String(event.notification.id),
          };
          if (
            data?.notificationType === DAILY_REWARDS_LOCAL_NOTIFICATION_TYPE ||
            data?.notificationType ===
              SCHOOL_ENROLLMENT_HOMEWORK_NOTIFICATION_TYPE
          ) {
            processNotificationData(data);
          }
        },
      ).then((listener) => {
        localNotificationActionListener = listener;
      });

      if (Capacitor.getPlatform() === 'android') {
        const richLocalNotifications =
          registerPlugin<RichLocalNotificationsPlugin>(
            'RichLocalNotifications',
          );
        const consumePendingRichLocalNotification = () => {
          void richLocalNotifications
            .getPendingAction()
            .then((data) => {
              if (data) processNotificationData(data);
            })
            .catch((error) =>
              logger.error('Error retrieving rich notification action:', error),
            );
        };
        void richLocalNotifications
          .addListener(
            'notificationActionPerformed',
            consumePendingRichLocalNotification,
          )
          .then((listener) => {
            richLocalNotificationActionListener = listener;
          });
        consumePendingRichLocalNotification();
      }

      void Promise.resolve(
        CapApp.addListener?.('appUrlOpen', Util.onAppUrlOpen),
      ).then((listener) => {
        appUrlOpenListener = listener;
      });

      void Filesystem.mkdir({
        path: CACHE_IMAGE,
        directory: Directory.Cache,
      }).catch((error) => {
        logger.error('Error in creating directory for cache', error);
      });

      if (Capacitor.getPlatform() === 'android') {
        const offlineContentPlugin =
          registerPlugin<OfflineContentEventPlugin>('OfflineContent');
        void offlineContentPlugin
          .addListener('offlineImportProgress', (data) => {
            window.dispatchEvent(
              new CustomEvent(OFFLINE_IMPORT_PROGRESS_EVENT, {
                detail: {
                  percent: Math.max(0, Math.min(100, data?.percent ?? 0)),
                  stage: data?.stage ?? 'Transferring lessons',
                },
              }),
            );
          })
          .then((listener) => {
            offlineImportProgressListener = listener;
          });
        void offlineContentPlugin
          .getImportStatus()
          .then((status) => {
            if (status.failed) {
              window.dispatchEvent(
                new CustomEvent(OFFLINE_IMPORT_FAILED_EVENT, {
                  detail: { message: status.message },
                }),
              );
            } else if (status.completed) {
              window.dispatchEvent(new Event(OFFLINE_IMPORT_COMPLETED_EVENT));
            } else if (status.active) {
              window.dispatchEvent(
                new CustomEvent(OFFLINE_IMPORT_PROGRESS_EVENT, {
                  detail: {
                    percent: status.percent ?? 0,
                    stage: status.stage ?? 'Starting import',
                  },
                }),
              );
            }
          })
          .catch((error) => {
            logger.error('Unable to read offline import status:', error);
          });
        void offlineContentPlugin
          .addListener('offlineImportFailed', (data) => {
            window.dispatchEvent(
              new CustomEvent(OFFLINE_IMPORT_FAILED_EVENT, {
                detail: { message: data?.message ?? 'Lessons import failed.' },
              }),
            );
          })
          .then((listener) => {
            offlineImportFailedListener = listener;
          });
        void offlineContentPlugin
          .addListener('offlineImportCompleted', () => {
            window.dispatchEvent(new Event(OFFLINE_IMPORT_COMPLETED_EVENT));
            void Util.syncImportedLessonIds()
              .then(() => {
                window.dispatchEvent(
                  new Event(OFFLINE_LESSON_INDEX_UPDATED_EVENT),
                );
              })
              .catch((error) => {
                logger.error('Unable to refresh imported lesson index:', error);
              });
            void Util.syncImportedContentMetadata();
          })
          .then((listener) => {
            offlineImportListener = listener;
          });
      }
    }

    void Util.startFlexibleUpdate();
    Util.listenToNetwork();
    void getNotificationData();
    void Util.notificationListener((extraData: ExtraData | undefined) => {
      if (extraData) {
        Util.navigateTabByNotificationData(extraData);
      }
    });
    void updateAvatarSuggestionJson();

    return () => {
      appStateListener?.remove();
      appUrlOpenListener?.remove();
      notificationOpenedListener?.remove();
      localNotificationActionListener?.remove();
      richLocalNotificationActionListener?.remove();
      offlineImportListener?.remove();
      offlineImportProgressListener?.remove();
      offlineImportFailedListener?.remove();
      window.removeEventListener(
        DAILY_REWARDS_ACTIVITY_CHANGED,
        onPathwayActivityChanged,
      );
    };
  }, []);
};
