import type { CSSProperties } from 'react';
import JoinClass from '../components/assignment/JoinClass';
import './LidoPlayerEnrollment.css';

type LidoPlayerEnrollmentOverlayProps = {
  layout: {
    closeTop: number;
    keyboardOpen: boolean;
    scale: number;
    viewportHeight: number;
    viewportTop: number;
  };
  onClose: () => void;
  onClassJoin: () => void;
};

const LidoPlayerEnrollmentOverlay = ({
  layout,
  onClose,
  onClassJoin,
}: LidoPlayerEnrollmentOverlayProps) => (
  <div
    className={`lido-enrollment-overlay${layout.keyboardOpen ? ' lido-enrollment-overlay--keyboard' : ''}`}
    style={
      {
        '--class-enrollment-scale': layout.scale,
        '--class-enrollment-close-top': `${layout.closeTop}px`,
        '--class-enrollment-visible-height': `${layout.viewportHeight / layout.scale}px`,
        height: `${layout.viewportHeight}px`,
        top: `${layout.viewportTop}px`,
        bottom: 'auto',
      } as CSSProperties
    }
  >
    <JoinClass prompt onClose={onClose} onClassJoin={onClassJoin} />
  </div>
);

export default LidoPlayerEnrollmentOverlay;
