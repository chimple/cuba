import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';

const getVisibleHeight = () =>
  Math.max(
    Math.min(
      window.innerHeight,
      window.visualViewport?.height ?? window.innerHeight,
    ),
    1,
  );

const getHomeworkEnrollmentScale = () => {
  const width = Math.max(window.innerWidth, 1);
  const height = getVisibleHeight();
  const viewportScale = Math.min(width / 800, height / 360);
  return viewportScale > 1
    ? Math.min((width - 16) / 800, (height - 16) / 360)
    : 1;
};

export const useHomeworkEnrollmentScale = () => {
  const [layout, setLayout] = useState(() => ({
    scale: getHomeworkEnrollmentScale(),
    keyboardOpen: false,
    visibleHeight: getVisibleHeight(),
    viewportTop: window.visualViewport?.offsetTop ?? 0,
  }));
  const expandedHeightRef = useRef(window.innerHeight);
  const viewportWidthRef = useRef(window.innerWidth);
  const nativeKeyboardRef = useRef<boolean | null>(null);

  useEffect(() => {
    const updateLayout = () => {
      const visibleHeight = getVisibleHeight();
      // A rotation changes the baseline height; it must not look like an open keyboard.
      if (Math.abs(window.innerWidth - viewportWidthRef.current) > 40) {
        viewportWidthRef.current = window.innerWidth;
        expandedHeightRef.current = window.innerHeight;
        nativeKeyboardRef.current = null;
      }
      const keyboardOpen =
        nativeKeyboardRef.current ??
        expandedHeightRef.current - visibleHeight > 100;
      if (!keyboardOpen) {
        expandedHeightRef.current = Math.max(
          expandedHeightRef.current,
          visibleHeight,
        );
      }
      setLayout((previous) => ({
        scale: keyboardOpen ? previous.scale : getHomeworkEnrollmentScale(),
        keyboardOpen,
        visibleHeight,
        viewportTop: window.visualViewport?.offsetTop ?? 0,
      }));
    };

    window.addEventListener('resize', updateLayout);
    window.visualViewport?.addEventListener('resize', updateLayout);
    window.visualViewport?.addEventListener('scroll', updateLayout);
    const showListener = Capacitor.isNativePlatform()
      ? Keyboard.addListener('keyboardWillShow', () => {
          nativeKeyboardRef.current = true;
          updateLayout();
        })
      : undefined;
    const hideListener = Capacitor.isNativePlatform()
      ? Keyboard.addListener('keyboardWillHide', () => {
          nativeKeyboardRef.current = false;
          updateLayout();
        })
      : undefined;

    return () => {
      window.removeEventListener('resize', updateLayout);
      window.visualViewport?.removeEventListener('resize', updateLayout);
      window.visualViewport?.removeEventListener('scroll', updateLayout);
      void Promise.resolve(showListener).then((listener) => listener?.remove());
      void Promise.resolve(hideListener).then((listener) => listener?.remove());
    };
  }, []);

  return layout;
};
