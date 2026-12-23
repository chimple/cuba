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
    const updateScale = () => setScale(getHomeworkEnrollmentScale());
    window.addEventListener('resize', updateScale);
    window.visualViewport?.addEventListener('resize', updateScale);
    return () => {
      window.removeEventListener('resize', updateScale);
      window.visualViewport?.removeEventListener('resize', updateScale);
    };
  }, []);

  return scale;
};
