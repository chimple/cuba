import { useEffect } from 'react';
import {
  ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
  DOWNLOADED_LESSON_ID,
  DOWNLOAD_BUTTON_LOADING_STATUS,
  TableTypes,
} from '../common/constants';
import { Util } from '../utility/util';
import logger from '../utility/logger';

export const useHomeworkDownloads = (
  lessons: TableTypes<'lesson'>[],
  setShowDownloadHomeworkButton: (show: boolean) => void,
  setDownloadButtonLoading: (loading: boolean) => void,
) => {
  const checkAllHomeworkDownloaded = async () => {
    if (lessons.length === 0) {
      setShowDownloadHomeworkButton(false);
      return;
    }
    const downloadedLessonIds = JSON.parse(
      localStorage.getItem(DOWNLOADED_LESSON_ID) || '[]',
    );
    const allLessonIdPresent = lessons.every((lesson) =>
      downloadedLessonIds.includes(lesson.cocos_lesson_id),
    );
    setShowDownloadHomeworkButton(!allLessonIdPresent);
    setDownloadButtonLoading(
      JSON.parse(
        localStorage.getItem(DOWNLOAD_BUTTON_LOADING_STATUS) || 'false',
      ),
    );
  };

  useEffect(() => {
    void checkAllHomeworkDownloaded();
    window.addEventListener(
      ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
      checkAllHomeworkDownloaded,
    );
    return () => {
      window.removeEventListener(
        ALL_LESSON_DOWNLOAD_SUCCESS_EVENT,
        checkAllHomeworkDownloaded,
      );
    };
  }, [lessons]);

  const downloadAllHomeWork = async (
    homeworkLessons: TableTypes<'lesson'>[],
  ) => {
    setDownloadButtonLoading(true);
    localStorage.setItem(DOWNLOAD_BUTTON_LOADING_STATUS, JSON.stringify(true));
    try {
      const storedLessonIds = Util.getStoredLessonIds();
      const filteredLessons = homeworkLessons.filter((lesson) => {
        const lessonId = Util.getLessonBundleId(lesson);
        return !!lessonId && !storedLessonIds.includes(lessonId);
      });
      const uniqueFilteredLessons = Array.from(
        new Map(
          filteredLessons.map((lesson) => [
            Util.getLessonBundleId(lesson) ?? lesson.id,
            lesson,
          ]),
        ).values(),
      );
      await Util.downloadZipBundle(uniqueFilteredLessons);

      localStorage.setItem(
        DOWNLOAD_BUTTON_LOADING_STATUS,
        JSON.stringify(false),
      );
      setDownloadButtonLoading(false);
      checkAllHomeworkDownloaded();
    } catch (error) {
      logger.error('Error downloading homework:', error);
      localStorage.setItem(
        DOWNLOAD_BUTTON_LOADING_STATUS,
        JSON.stringify(false),
      );
      setDownloadButtonLoading(false);
    }
  };

  return { checkAllHomeworkDownloaded, downloadAllHomeWork };
};
