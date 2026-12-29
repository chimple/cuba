import { hasPackagedLessonZip } from '../utility/packagedLessonBundles';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import {
  BUNDLE_ZIP_URLS,
  LIDO_COMMON_AUDIO_DIR,
  // Points native Lido to ZIP files bundled inside the APK.
  LOCAL_LESSON_BUNDLES_PATH,
} from '../common/constants';
import { Util } from '../utility/util';
import { ServiceConfig } from '../services/ServiceConfig';
import { getCachedGrowthBookFeatureValue } from '../growthbook/Growthbook';
import {
  getBundleZipUrlsForEnv,
  REMOTE_CONFIG_KEYS,
} from '../services/RemoteConfig';
import { getAppSearchParams } from '../utility/routerLocation';
import logger from '../utility/logger';
export async function initializeLidoPlayer(ctx: any) {
  const {
    lessonDetail,
    presentToast,
    push,
    resolveLessonZipUrl,
    resolveLidoPlayerLanguage,
    resolveStudentContext,
    resultsRef,
    setBasePath,
    setCommonAudioPath,
    setIsLoading,
    setIsReady,
    setPlayerLanguage,
    setShowDialogBox,
    setZipUrl,
    state,
  } = ctx;
  resultsRef.current = {};
  setIsLoading(true);
  setIsReady(false);
  setShowDialogBox(false);
  // --- CRITICAL FIX: Clear the global variable pollution ---
  // This ensures that when the new player starts, it doesn't see the
  // path from the PREVIOUS student's language.
  if (typeof window !== 'undefined') {
    window.__LIDO_COMMON_AUDIO_PATH__ = undefined;
  }
  const urlSearchParams = getAppSearchParams();
  const lessonToDownload = lessonDetail;
  const lessonId =
    Util.getLessonBundleId(lessonToDownload) ??
    urlSearchParams.get('lessonid') ??
    state?.lessonId;
  if (!lessonToDownload || !lessonId) {
    presentToast();
    push();
    return;
  }
  const hasPackagedZipForLesson = (
    id: string,
    signal?: AbortSignal,
    forceProbe = false,
  ) =>
    hasPackagedLessonZip(id, () => Util.listPackagedBundleFiles(), {
      signal,
      forceProbe,
    });

  let playableLessonId = lessonId;
  let packagedZipUrl = `${LOCAL_LESSON_BUNDLES_PATH}${encodeURIComponent(
    playableLessonId,
  )}.zip`;
  let hasPackagedZip = false;
  let downloadedLessonPath: string | null = null;
  const reportedOnline =
    typeof navigator === 'undefined' ? 'unknown' : navigator.onLine;
  if (Capacitor.isNativePlatform()) {
    // Keep checks concurrent, but cancel the APK ZIP probe when an extracted copy wins.
    const packagedZipCheckController = new AbortController();
    const packagedZipCheck = hasPackagedZipForLesson(
      playableLessonId,
      packagedZipCheckController.signal,
    );
    downloadedLessonPath = await Util.getLessonPath({
      lessonId: playableLessonId,
    });
    if (downloadedLessonPath) {
      packagedZipCheckController.abort();
      hasPackagedZip = false;
    } else {
      hasPackagedZip = await packagedZipCheck;
    }
  }

  // Online devices must still run the version check when an extracted bundle
  // already exists. Otherwise an older external copy would always win and the
  // lesson would never be refreshed after its database version changes.
  let dow = false;
  if (Capacitor.isNativePlatform() && reportedOnline !== false) {
    dow = await Util.downloadZipBundle(
      [lessonToDownload],
      undefined,
      REMOTE_CONFIG_KEYS.LIDO_BUNDLE_ZIP_URLS,
    );
    if (dow) {
      // downloadZipBundle() returns true both when it downloads/extracts the
      // bundle and when the bundle is already packaged in the APK. Only
      // switch away from the APK ZIP after an extracted external path is
      // actually available.
      const resolvedDownloadedPath =
        downloadedLessonPath ??
        (await Util.getLessonPath({ lessonId: playableLessonId }));
      if (resolvedDownloadedPath) {
        downloadedLessonPath = resolvedDownloadedPath;
        hasPackagedZip = false;
      }
    }
  }

  // Offline devices, or online devices whose update failed, may continue with
  // the existing extracted copy.
  if (!dow && downloadedLessonPath) {
    dow = true;
  }

  // Offline devices, or online devices whose network download failed, use the
  // imported OBB and lazily extract only the requested lesson.
  if (!dow && Capacitor.isNativePlatform()) {
    await Util.ensureOfflineLessonExtracted(playableLessonId);
    downloadedLessonPath = await Util.getLessonPath({
      lessonId: playableLessonId,
    });
    if (downloadedLessonPath) dow = true;
  }

  // Never let an incomplete list hide a playable bundle. After downloaded
  // and imported copies have failed, bypass the index and probe the ZIP itself.
  if (!dow && !hasPackagedZip && Capacitor.isNativePlatform()) {
    hasPackagedZip = await hasPackagedZipForLesson(
      playableLessonId,
      undefined,
      true,
    );
  }
  if (!dow && hasPackagedZip) {
    dow = true;
  }

  if (!dow && Capacitor.isNativePlatform()) {
    const previousLessonId = lessonToDownload.previous_lido_lesson_id;
    const previousPackagedZipFound = previousLessonId
      ? await hasPackagedZipForLesson(previousLessonId, undefined, true)
      : false;
    if (previousLessonId && previousPackagedZipFound) {
      playableLessonId = previousLessonId;
      packagedZipUrl = `${LOCAL_LESSON_BUNDLES_PATH}${encodeURIComponent(
        playableLessonId,
      )}.zip`;
      hasPackagedZip = true;
      dow = true;
    }
  }

  if (Capacitor.isNativePlatform() && !dow) {
    logger.error(
      `[LidoPlayer] No playable bundle found for lesson ${lessonId}`,
    );
    presentToast();
    push();
    return;
  }

  let explicitZipUrl: string | null = null;
  let webZipUrlPromise: Promise<string | null> | undefined;
  if (!Capacitor.isNativePlatform()) {
    explicitZipUrl = urlSearchParams.get('zipUrl') ?? state?.zipUrl ?? null;
    if (!explicitZipUrl) {
      const bundleZipUrls = getCachedGrowthBookFeatureValue<string[]>(
        BUNDLE_ZIP_URLS,
        getBundleZipUrlsForEnv(),
      );
      webZipUrlPromise = resolveLessonZipUrl(bundleZipUrls, lessonId);
    }
  }

  // Reuse one student lookup and overlap language resolution with audio setup.
  const studentContext = await resolveStudentContext();
  const playerLanguagePromise = resolveLidoPlayerLanguage(studentContext);

  if (Capacitor.isNativePlatform()) {
    // Lido accepts the APK ZIP directly, so native extraction is unnecessary.
    if (hasPackagedZip) {
      setZipUrl(packagedZipUrl);
    } else {
      // Remote downloads still produce an extracted external-storage path.
      const path =
        downloadedLessonPath ??
        (await Util.getLessonPath({ lessonId: playableLessonId }));
      if (!path) {
        logger.error(
          `[LidoPlayer] Extracted bundle path missing for lesson ${playableLessonId}`,
        );
        presentToast();
        push();
        return;
      }
      setBasePath(path);
    }
    try {
      const { student } = studentContext;
      const authCurrentUser = ServiceConfig.getI().authHandler
        .currentUser as any;
      const languageId = student?.language_id ?? authCurrentUser?.language_id;
      if (!languageId) {
        throw new Error('[LidoPlayer] Student language_id missing');
      }
      const audioPath = `${LIDO_COMMON_AUDIO_DIR}/${languageId}`;

      let commonAudioUri:
        | Awaited<ReturnType<typeof Filesystem.getUri>>
        | undefined;
      try {
        commonAudioUri = await Filesystem.getUri({
          directory: Directory.Data,
          path: audioPath,
        });
      } catch (firstError) {
        // Imported lesson archives may intentionally omit the shared audio
        // pack. Keep the lesson launch local-first; online sessions can still
        // download the shared pack through the existing fallback.
        if (reportedOnline === false) {
          logger.warn(
            '[LidoPlayer] Shared audio is not imported; using player fallback',
            firstError,
          );
          setCommonAudioPath('/Lido-CommonAudios');
        } else {
          await Util.ensureLidoCommonAudioForStudent(student);
          commonAudioUri = await Filesystem.getUri({
            directory: Directory.Data,
            path: audioPath,
          });
          setCommonAudioPath(Capacitor.convertFileSrc(commonAudioUri.uri));
        }
      }
      if (commonAudioUri) {
        setCommonAudioPath(Capacitor.convertFileSrc(commonAudioUri.uri));
      }
    } catch (e) {
      logger.error('[LidoPlayer] Failed to resolve common audio path', e);
      presentToast();
      push();
      return;
    }
  } else {
    // Extracted folder support used base-url/xml-path here; web now loads the ZIP directly.
    // const pathBase = `${lidoBaseUrl}${lessonId}/`;
    // const pathXml = `${lidoBaseUrl}${lessonId}/index.xml`;
    // setBasePath(pathBase);
    // setXmlPath(pathXml);
    if (explicitZipUrl) {
      setPlayerLanguage(await playerLanguagePromise);
      setZipUrl(explicitZipUrl);
      setIsLoading(false);
      setIsReady(true);
      return;
    }

    const resolvedZipUrl = await webZipUrlPromise;
    if (!resolvedZipUrl) {
      logger.error('[LidoPlayer] No working ZIP URL found for lesson');
      presentToast();
      push();
      return;
    }

    setZipUrl(resolvedZipUrl);
  }
  setPlayerLanguage(await playerLanguagePromise);
  setIsLoading(false);
  setIsReady(true); // ONLY NOW allow the Web Component to mount
}
