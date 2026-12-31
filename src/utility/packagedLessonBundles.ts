import { Capacitor, WebView } from '@capacitor/core';
import {
  LOCAL_BUNDLES_PATH,
  LOCAL_LESSON_BUNDLES_PATH,
} from '../common/constants';
import { PendingRead } from './pendingRead';
import { setGameUrl } from './gameUrl';

type ListFiles = () => Promise<string[]>;
type ProbeOptions = { signal?: AbortSignal; forceProbe?: boolean };
type BundleIndex = { source: string; names: Set<string> };
type BundleVersions = { source: string; versions: Record<string, unknown> };

const pendingSources = new PendingRead<string>();
const pendingIndexes = new PendingRead<BundleIndex | null>();
const pendingVersions = new PendingRead<Record<string, unknown>>();
let bundleIndex: BundleIndex | null = null;
let bundleVersions: BundleVersions | null = null;

async function withDeadline<T>(operation: Promise<T>, milliseconds: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Asset listing timed out')),
          milliseconds,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function currentAssetSource(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    return await pendingSources.run('source', async () => {
      const result = await withDeadline(WebView.getServerBasePath(), 500);
      if (typeof result.path !== 'string' || !result.path) {
        throw new Error('Active asset path is unavailable');
      }
      return result.path;
    });
  } catch {
    return null;
  }
}

async function readBundleIndex(
  listFiles: ListFiles,
): Promise<BundleIndex | null> {
  const source = await currentAssetSource();
  if (!source) return null;
  if (bundleIndex?.source === source) return bundleIndex;
  return pendingIndexes.run(source, async () => {
    try {
      const names = await withDeadline(Promise.resolve().then(listFiles), 1500);
      // Legacy plugins cannot distinguish an empty folder from a failed listing.
      // Unknown is never treated as evidence that a lesson ZIP is missing.
      if (
        !Array.isArray(names) ||
        !names.length ||
        !names.every((name) => typeof name === 'string')
      )
        return null;
      if ((await currentAssetSource()) !== source) return null;
      const index = { source, names: new Set(names) };
      bundleIndex = index;
      return index;
    } catch {
      return null;
    }
  });
}

async function probePackagedZip(lessonId: string, signal?: AbortSignal) {
  if (signal?.aborted) return false;
  try {
    const response = await fetch(
      `${LOCAL_LESSON_BUNDLES_PATH}${encodeURIComponent(lessonId)}.zip`,
      { method: 'HEAD', signal },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function hasPackagedLessonZip(
  lessonId: string,
  listFiles: ListFiles,
  { signal, forceProbe = false }: ProbeOptions = {},
): Promise<boolean> {
  if (signal?.aborted) return false;
  if (!forceProbe && Capacitor.isNativePlatform()) {
    const index = await readBundleIndex(listFiles);
    if (signal?.aborted) return false;
    if (index && !index.names.has(`${lessonId}.zip`)) return false;
  }
  // A positive directory entry does not prove that the ZIP is readable.
  // Uncertain listings and final recovery also use this original HEAD probe.
  return probePackagedZip(lessonId, signal);
}

async function fetchVersions(): Promise<Record<string, unknown>> {
  const response = await fetch(
    `${LOCAL_LESSON_BUNDLES_PATH}lesson-bundle-versions.json`,
    { cache: 'no-store' },
  );
  if (!response.ok) throw new Error('Packaged versions are unavailable');
  const versions: unknown = await response.json();
  if (!versions || typeof versions !== 'object' || Array.isArray(versions)) {
    throw new Error('Packaged versions are invalid');
  }
  return versions as Record<string, unknown>;
}

export async function getPackagedLessonVersion(
  lessonId: string,
): Promise<number> {
  try {
    const source = await currentAssetSource();
    let versions =
      source && bundleVersions?.source === source
        ? bundleVersions.versions
        : null;
    if (!versions) {
      // Do not retain failures or data whose installation cannot be identified.
      versions = await pendingVersions.run(source ?? 'unknown', fetchVersions);
      if (source) {
        if ((await currentAssetSource()) !== source) return 0;
        bundleVersions = { source, versions };
      }
    }
    const version = Number(versions[lessonId] ?? 0);
    return Number.isFinite(version) && version > 0 ? version : 0;
  } catch {
    return 0;
  }
}

export async function usePackagedLessonBundle(
  lessonId: string,
  requiredVersion: number,
  listFiles: ListFiles,
  readVersion: () => Promise<number>,
  forceProbe = false,
): Promise<boolean> {
  try {
    if (!(await hasPackagedLessonZip(lessonId, listFiles, { forceProbe })))
      return false;
    if (!((await readVersion()) >= requiredVersion)) return false;
    setGameUrl(LOCAL_BUNDLES_PATH);
    return true;
  } catch {
    return false;
  }
}
