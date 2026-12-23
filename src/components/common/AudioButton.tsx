import React from 'react';
import './AudioButton.css';

type AudioButtonProps = {
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  backgroundColor?: string;
  size?: number | string;
  type?: 'button' | 'submit' | 'reset';
  id?: string;
  trackableId?: string;
};

const AudioButton: React.FC<AudioButtonProps> = ({
  onClick,
  disabled = false,
  className = '',
  ariaLabel = 'Play audio',
  backgroundColor = 'transparent',
  size = 44,
  type = 'button',
  id,
  trackableId,
}) => {
  const resolvedSize = typeof size === 'number' ? `${size}px` : size;
  const resolvedId = id ?? 'common-audio-button';

  return (
    <button
      type={type}
      id={resolvedId}
      className={`audio-button ${resolvedId} ${className}`}
      data-trackable-id={trackableId}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      style={{
        width: resolvedSize,
        height: resolvedSize,
        background: 'transparent',
      }}
    >
      <img
        id={'common-audio-button-icon'}
        className="audio-button__icon"
        src="/assets/icons/SpeakerIcon.svg"
        alt=""
        aria-hidden="true"
        style={{
          backgroundColor: backgroundColor,
          width: resolvedSize,
          height: resolvedSize,
        }}
      />
    </button>
  );
};

export default AudioButton;
