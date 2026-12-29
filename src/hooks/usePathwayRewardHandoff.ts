import { RefObject, useEffect, useState } from 'react';
import { PATHWAY_COURSE_CHANGE_STARTED } from '../common/constants';
import { usePathwayReturnLoading } from './usePathwayReturnLoading';

export function usePathwayRewardHandoff(
  contentRef: RefObject<HTMLElement | null>,
  expectedSceneKey: string | null,
) {
  const [rewardHandoff, setRewardHandoff] = useState(0);
  useEffect(() => {
    const start = (event: Event) => {
      if (
        (event as CustomEvent<{ rewardHandoff?: boolean }>).detail
          ?.rewardHandoff
      )
        setRewardHandoff((visit) => visit + 1);
    };
    window.addEventListener(PATHWAY_COURSE_CHANGE_STARTED, start);
    return () =>
      window.removeEventListener(PATHWAY_COURSE_CHANGE_STARTED, start);
  }, []);
  return usePathwayReturnLoading(
    contentRef,
    rewardHandoff > 0,
    false,
    null,
    rewardHandoff,
    expectedSceneKey,
  );
}
