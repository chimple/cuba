import { useEffect, useState } from 'react';

const getHomeworkEnrollmentScale = () => {
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(
    Math.min(
      window.innerHeight,
      window.visualViewport?.height ?? window.innerHeight,
    ),
    1,
  );
  const viewportScale = Math.min(width / 800, height / 360);
  return viewportScale > 1
    ? Math.min((width - 16) / 800, (height - 16) / 360)
    : 1;
};

export const useHomeworkEnrollmentScale = () => {
  const [scale, setScale] = useState(getHomeworkEnrollmentScale);

  useEffect(() => {
    const updateScale = () => {
      const visualHeight = window.visualViewport?.height ?? window.innerHeight;
      const keyboardOpen = window.innerHeight - visualHeight > 100;

      // Keep the Homework form at its pre-keyboard scale. The visual viewport
      // becomes shorter when the keyboard opens, but the form must not zoom out.
      if (!keyboardOpen) setScale(getHomeworkEnrollmentScale());
    };
    window.addEventListener('resize', updateScale);
    window.visualViewport?.addEventListener('resize', updateScale);
    return () => {
      window.removeEventListener('resize', updateScale);
      window.visualViewport?.removeEventListener('resize', updateScale);
    };
  }, []);

  return scale;
};
