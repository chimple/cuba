import React from 'react';
import { Fab } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import './AddButton.css';
import { t } from 'i18next';
import { getTrackableProps, type TrackableId } from '../analytics/trackable';

const AddButton: React.FC<{
  onClick: () => void;
  trackableId?: TrackableId;
}> = ({ onClick, trackableId }) => {
  const fabGreenStyle = {
    color: 'white',
    bgcolor: '#7c5db0',
    position: 'fixed',
    bottom: '25px',
    right: '25px',
    zIndex: '1000',
    '&:hover': {
      transform: 'scale(1.1)',
      bgcolor: '#7c5db0',
    },
  };
  return (
    <Fab
      aria-label={String(t('Add'))}
      className={`custom-fab ${trackableId ?? ''}`.trim()}
      onClick={onClick}
      sx={fabGreenStyle}
      id={trackableId ?? 'custom-add-icon'}
      {...(trackableId ? getTrackableProps(trackableId) : {})}
    >
      <AddIcon style={{ fontSize: '5vh' }} />
    </Fab>
  );
};

export default AddButton;
