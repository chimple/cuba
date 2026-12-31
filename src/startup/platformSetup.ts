import type { JSX as LocalJSX } from 'lido-standalone/loader';
import {
  SpeechSynthesis as WindowsSpeechSynthesis,
  SpeechSynthesisUtterance as WindowsSpeechSynthesisUtterance,
} from '../utility/WindowsSpeech';
import { initializeFireBase } from '../services/Firebase';
import logger from '../utility/logger';
import { isNativePlatform } from './nativeRuntime';

type NavigatorWithUserAgentData = Navigator & {
  userAgentData?: {
    mobile?: boolean;
  };
};

type SpeechPolyfillWindow = {
  speechSynthesis?: unknown;
  SpeechSynthesisUtterance?: unknown;
};

declare global {
  namespace JSX {
    interface IntrinsicElements extends LocalJSX.IntrinsicElements {}
  }
}

export const initializePlatformSetup = () => {
  [
    applyMobileWebBrowserClass,
    initializeFireBase,
    initializeSpeechPolyfills,
  ].forEach((step) => {
    void (async () => step())().catch((error) =>
      logger.error(`${step.name} failed`, error),
    );
  });
};

const applyMobileWebBrowserClass = () => {
  const userAgent = navigator.userAgent || '';
  const userAgentData = (navigator as NavigatorWithUserAgentData).userAgentData;
  const isMobileBrowser =
    userAgentData?.mobile === true || /\bMobile\b/i.test(userAgent);
  const isSafariMobileBrowser =
    isMobileBrowser &&
    /Safari/i.test(userAgent) &&
    !/CriOS|FxiOS|EdgiOS/i.test(userAgent);

  document.body.classList.toggle(
    'mobile-web-browser',
    !isNativePlatform && isMobileBrowser,
  );
  document.body.classList.toggle(
    'safari-mobile-web-browser',
    !isNativePlatform && isSafariMobileBrowser,
  );
};

const initializeSpeechPolyfills = () => {
  if (typeof window === 'undefined') return;

  const windowWithSpeechPolyfills = window as unknown as SpeechPolyfillWindow;

  if (!windowWithSpeechPolyfills.speechSynthesis) {
    windowWithSpeechPolyfills.speechSynthesis = new WindowsSpeechSynthesis();
  }
  if (!windowWithSpeechPolyfills.SpeechSynthesisUtterance) {
    windowWithSpeechPolyfills.SpeechSynthesisUtterance =
      WindowsSpeechSynthesisUtterance;
  }
};
