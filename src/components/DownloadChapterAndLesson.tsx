import React, { useState, useEffect } from 'react';
import { Util } from '../utility/util';
import { ServiceConfig } from '../services/ServiceConfig';
import './DownloadChapterAndLesson.css';
import { t } from 'i18next';
import DialogBoxButtons from './parent/DialogBoxButtons';
import { TfiDownload, TfiTrash } from 'react-icons/tfi';
import { Capacitor } from '@capacitor/core';
import { useOnlineOfflineErrorMessageHandler } from '../common/onlineOfflineErrorMessageHandler';
import {
  ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
  DOWNLOADING_CHAPTER_ID,
  LESSON_DOWNLOAD_SUCCESS_EVENT,
  OFFLINE_LESSON_INDEX_UPDATED_EVENT,
  TableTypes,
} from '../common/constants';
import {
  TRACKABLE_IDS,
  getTrackableParentIgnoreProps,
  getTrackableProps,
} from '../analytics/trackable';

const DownloadLesson: React.FC<{
  lesson?: TableTypes<'lesson'>;
  chapter?: TableTypes<'chapter'>;
  downloadButtonLoading?: boolean;
  onDownloadOrDelete?: () => void;
}> = ({
  lesson,
  chapter,
  downloadButtonLoading = false,
  onDownloadOrDelete,
}) => {
  const [showIcon, setShowIcon] = useState(true);
  const [showDialogBox, setShowDialogBox] = useState(false);
  const [loading, setLoading] = useState(false);
  const [storedLessonID, setStoredLessonID] = useState<string[]>([]);
  const api = ServiceConfig.getI().apiHandler;
  const { online, presentToast } = useOnlineOfflineErrorMessageHandler();
  const lessonId = Util.getLessonBundleId(lesson) ?? undefined;
  const isNativePlatform = Capacitor.isNativePlatform();
  useEffect(() => {
    init();
    setLoading(downloadButtonLoading);
  }, [downloadButtonLoading]);

  useEffect(() => {
    const handleLessonDownloaded = (lessonDownloaded: Event) => {
      const lessonEvent = lessonDownloaded as CustomEvent<{ lessonId: string }>;
      const downloadedLessonId = lessonEvent.detail.lessonId;

      if (downloadedLessonId === lessonId) {
        setShowIcon(false);
        setLoading(false);
        if (storedLessonID && lessonId) {
          setStoredLessonID([...storedLessonID, lessonId]);
        }
      }
    };

    const chapterDownloaded = (event: Event) => {
      const chapterEvent = event as CustomEvent<{ chapterId: string }>;
      if (chapter) {
        if (chapter?.id === chapterEvent.detail.chapterId) {
          setLoading(false);
          setShowIcon(false);
        }
      }
    };

    const importedLessonIndexUpdated = () => {
      void init();
    };

    window.addEventListener(
      LESSON_DOWNLOAD_SUCCESS_EVENT,
      handleLessonDownloaded,
    );
    window.addEventListener(
      ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
      chapterDownloaded,
    );
    window.addEventListener(
      OFFLINE_LESSON_INDEX_UPDATED_EVENT,
      importedLessonIndexUpdated,
    );

    return () => {
      window.removeEventListener(
        LESSON_DOWNLOAD_SUCCESS_EVENT,
        handleLessonDownloaded,
      );
      window.removeEventListener(
        ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
        chapterDownloaded,
      );
      window.removeEventListener(
        OFFLINE_LESSON_INDEX_UPDATED_EVENT,
        importedLessonIndexUpdated,
      );
    };
  }, []);

  async function init() {
    const storedLessonIds = Util.getStoredLessonIds();
    setStoredLessonID(storedLessonIds);
    if (lessonId && storedLessonIds.includes(lessonId)) {
      setShowIcon(false);
      downloadButtonLoading = false;
    }
    if (chapter) {
      const isChapterDownloaded = await Util.isChapterDownloaded(chapter.id);
      setShowIcon(isChapterDownloaded);
    }
    const storedItems = JSON.parse(
      localStorage.getItem(DOWNLOADING_CHAPTER_ID) || JSON.stringify([]),
    );
    if (storedItems && storedItems.includes(chapter?.id)) {
      setLoading(true);
    } else {
      setLoading(false);
    }
  }

  const handleDownload = async () => {
    if (loading) return;
    setLoading(true);

    if (!online) {
      presentToast({
        message: t(
          `Device is offline. Cannot download ${chapter ? 'Chapter' : 'Lesson'}`,
        ),
        color: 'danger',
        duration: 3000,
        position: 'bottom',
        buttons: [
          {
            text: 'Dismiss',
            role: 'cancel',
          },
        ],
      });

      setLoading(false);
      return;
    }

    const storeLessonID: string[] = [];

    if (chapter) {
      const lessons: TableTypes<'lesson'>[] = await api.getLessonsForChapter(
        chapter.id,
      );
      const lessonsToDownload: TableTypes<'lesson'>[] = [];
      Util.storeLessonIdToLocalStorage(chapter.id, DOWNLOADING_CHAPTER_ID);
      for (const e of lessons) {
        const bundleLessonId = Util.getLessonBundleId(e);
        if (bundleLessonId && !storedLessonID.includes(bundleLessonId)) {
          storeLessonID.push(bundleLessonId);
          lessonsToDownload.push(e);
        }
      }
      await Util.downloadZipBundle(lessonsToDownload, chapter.id);
    } else {
      if (lesson && lessonId) {
        if (!storedLessonID.includes(lessonId)) {
          await Util.downloadZipBundle([lesson]);
        }
      }
    }
    setShowIcon(false);
    setLoading(false);
    setStoredLessonID([...storedLessonID, ...storeLessonID]);
    if (onDownloadOrDelete) onDownloadOrDelete();
  };

  const handleDelete = async () => {
    if (loading) return;
    setLoading(true);
    if (chapter) {
      const lessons: TableTypes<'lesson'>[] = await api.getLessonsForChapter(
        chapter.id,
      );
      const storeLessonID: string[] = [];
      lessons.forEach((e) => {
        const bundleLessonId = Util.getLessonBundleId(e);
        if (bundleLessonId) {
          storeLessonID.push(bundleLessonId);
          setShowIcon(true);
        }
        if (onDownloadOrDelete) onDownloadOrDelete();
      });

      await Util.deleteDownloadedLesson(storeLessonID);
      // Filter out deleted lesson IDs from storedLessonID
      const updatedStoredLessonIDs = storedLessonID.filter(
        (id) => !storeLessonID.includes(id),
      );
      setStoredLessonID(updatedStoredLessonIDs);
    } else if (lessonId) {
      await Util.deleteDownloadedLesson([lessonId]);
      setShowIcon(true);
      if (onDownloadOrDelete) onDownloadOrDelete();
      // Filter out deleted lesson ID from storedLessonID
      const updatedStoredLessonIDs = storedLessonID.filter(
        (id) => id !== lessonId,
      );
      setStoredLessonID(updatedStoredLessonIDs);
    }
    setLoading(false);
  };
  return isNativePlatform ? (
    <div
      className="download-or-delete-button"
      {...getTrackableParentIgnoreProps()}
      {...(showIcon
        ? getTrackableProps(
            chapter
              ? TRACKABLE_IDS.DOWNLOAD_CHAPTER
              : TRACKABLE_IDS.DOWNLOAD_LESSON,
          )
        : {})}
      onClick={(event) => {
        const mouseEvent = event as React.MouseEvent<HTMLDivElement>;
        mouseEvent.stopPropagation();
        if (loading) return;
        if (showIcon) {
          handleDownload();
        }
      }}
    >
      {showDialogBox && (
        <DialogBoxButtons
          width={'40vw'}
          height={'30vh'}
          message={t(
            `Do you want to Delete this ${chapter ? 'Chapter' : 'Lesson'}`,
          )}
          showDialogBox={showDialogBox}
          yesText={t('Yes')}
          noText={t('No')}
          handleClose={() => {
            setShowDialogBox(false);
          }}
          onNoButtonClicked={(event) => {
            const mouseEvent = event as React.MouseEvent;
            mouseEvent.stopPropagation();
            setShowDialogBox(false);
          }}
          onYesButtonClicked={(event) => {
            const mouseEvent = event as React.MouseEvent;
            mouseEvent.stopPropagation();
            setShowDialogBox(false);
            handleDelete();
          }}
        />
      )}
      {loading ? (
        <div className="loading-button" />
      ) : showIcon ? (
        <TfiDownload className="lesson-or-chapter-download-icon" />
      ) : (
        <div
          onClick={(event) => {
            const mouseEvent = event as React.MouseEvent<HTMLDivElement>;
            mouseEvent.stopPropagation();
            setShowDialogBox(!showDialogBox);
          }}
        >
          <TfiTrash className="lesson-or-chapter-delete-icon" />
        </div>
      )}
    </div>
  ) : null;
};

export default DownloadLesson;
