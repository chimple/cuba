import { useCallback, useEffect, useRef } from 'react';
import { EVENTS } from '../../common/constants';
import { AudioUtil } from '../../utility/AudioUtil';
import { Util } from '../../utility/util';
import { getClassEnrollmentAudioUrl } from './classEnrollmentAudio';

type Options = {
  enabled: boolean;
  autoPlay: boolean;
  prompt?: boolean;
  languageCode: string;
  text: string;
};

export const useClassEnrollmentAudio = ({
  enabled,
  autoPlay,
  prompt,
  languageCode,
  text,
}: Options) => {
  // Keep one autoplay per mounted student view, even when Homework tabs change.
  const autoPlayedRef = useRef(false);
  const textRef = useRef(text);
  textRef.current = text;
  const play = useCallback(
    (trigger: 'autoplay' | 'replay') => {
      void Util.logEvent(
        trigger === 'autoplay'
          ? EVENTS.CLASS_ENROLLMENT_VOICEOVER_AUTOPLAY
          : EVENTS.CLASS_ENROLLMENT_VOICEOVER_REPLAY,
        {
          source: prompt ? 'after_lesson' : 'homework',
          language: languageCode,
          student_id: Util.getCurrentStudent()?.id ?? 'null',
        },
      );
      void AudioUtil.playAudioOrTts({
        audioUrl: getClassEnrollmentAudioUrl(languageCode),
        text: textRef.current,
        languageCode,
      });
    },
    [languageCode, prompt],
  );

  useEffect(() => {
    if (!enabled || !autoPlay) {
      if (autoPlayedRef.current) void AudioUtil.stopAudioUrlOrTtsPlayback();
      return;
    }
    if (autoPlayedRef.current) return;
    const timer = window.setTimeout(() => {
      autoPlayedRef.current = true;
      play('autoplay');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [autoPlay, enabled, play]);

  useEffect(
    () => () => {
      void AudioUtil.stopAudioUrlOrTtsPlayback();
    },
    [],
  );

  return play;
};
