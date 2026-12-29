import { useEffect, useRef, useState } from 'react';
import {
  fetchStickerBookPopupSvgText,
  fetchStickerBookSvgText,
} from '../utility/stickerBookAssets';
import type { StickerPopupLoadReporter } from './useStickerPreviewRecovery';
import { fallbackStickerBookLayoutUrl } from '../components/learningPathway/StickerBookPreviewModal.types';
import logger from '../utility/logger';

const requireSvg = (text: string) => {
  if (!/<svg(?:\s|>)/i.test(text)) throw new Error('Invalid sticker book SVG');
  return text;
};

export function useStickerBookPopupSvg(
  url: string,
  onStatus?: StickerPopupLoadReporter,
) {
  const [svgMarkup, setSvgMarkup] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const recoveryEnabled = Boolean(onStatus);
  const reporter = useRef(onStatus);
  reporter.current = onStatus;
  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const timeout = recoveryEnabled
      ? setTimeout(() => controller.abort(), 3500)
      : undefined;
    const report: StickerPopupLoadReporter = (stage, details) => {
      if (mounted) reporter.current?.(stage, details);
    };
    report('mounted');
    const load = async () => {
      setIsLoading(true);
      setSvgMarkup('');
      try {
        report('svg_load_started');
        let text: string;
        try {
          text = requireSvg(
            await (recoveryEnabled
              ? fetchStickerBookPopupSvgText(url, controller.signal)
              : fetchStickerBookSvgText(url)),
          );
        } catch (error) {
          if (!mounted || controller.signal.aborted) throw error;
          report('primary_svg_failed', {
            error: error instanceof Error ? error.name : 'unknown',
          });
          logger.warn('Failed to load sticker book SVG. Falling back.', error);
          const response = await fetch(fallbackStickerBookLayoutUrl, {
            signal: controller.signal,
          });
          if (!response.ok) {
            report('fallback_http_failed', { status: response.status });
            throw new Error(`Sticker book fallback failed: ${response.status}`);
          }
          text = requireSvg(await response.text());
        }
        if (!mounted) return;
        setSvgMarkup(text);
        report('svg_text_ready');
      } catch (error) {
        report('svg_load_failed', {
          error: error instanceof Error ? error.name : 'unknown',
        });
        logger.warn('Sticker book popup SVG could not be loaded', error);
      } finally {
        clearTimeout(timeout);
        if (mounted) setIsLoading(false);
      }
    };
    void load();
    return () => {
      report('unmounted');
      mounted = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [recoveryEnabled, url]);
  return { svgMarkup, isLoading };
}
