import { useProfileMenu } from '../../hooks/useProfileMenu';
import {
  TRACKABLE_IDS,
  getTrackableProps,
  type TrackableId,
} from '../../analytics/trackable';
import './ProfileMenu.css';

const profileMenuTrackableIds: Partial<Record<string, TrackableId>> = {
  'Sticker Book': TRACKABLE_IDS.PROFILE_MENU_STICKER_BOOK,
  Leaderboard: TRACKABLE_IDS.PROFILE_MENU_LEADERBOARD,
  Rewards: TRACKABLE_IDS.PROFILE_MENU_REWARDS,
  'Edit Profile': TRACKABLE_IDS.PROFILE_MENU_EDIT_PROFILE,
  'Parents Section': TRACKABLE_IDS.PROFILE_MENU_PARENT_SECTION,
  'Switch Profile': TRACKABLE_IDS.PROFILE_MENU_SWITCH_PROFILE,
};

const ProfileMenu = (props: Parameters<typeof useProfileMenu>[0]) => {
  const {
    AVATARS,
    HOMEWORK_PATHWAY,
    ParentalLock,
    className,
    hasDetails,
    hasUnseenBadge,
    hasUnseenCertificate,
    isClosing,
    isSchoolKidsMode,
    localStorage,
    menuItems,
    onClose,
    onEdit,
    schoolName,
    setIsClosing,
    setShowDialogBox,
    shouldShowStickerBookNotification,
    showDialogBox,
    student,
    t,
    window,
  } = useProfileMenu(props);

  return (
    <div
      className={`profile-menu ${
        isClosing ? 'slide-out-right' : 'slide-in-right'
      }`}
      onAnimationEnd={() => {
        if (isClosing) onClose();
      }}
    >
      <div
        className="profile-menu-header"
        style={{
          background:
            'url("/pathwayAssets/pathwayBackground.svg") no-repeat center/cover',
          borderRadius: '20px 0 0 0',
        }}
      >
        <div
          id="edit_profile_header"
          className="profile-header-content profile-header-edit-profile"
        >
          <div
            id="edit_profile_avatar"
            className="profile-image-container edit_profile_avatar"
            {...(!isSchoolKidsMode
              ? getTrackableProps(TRACKABLE_IDS.PROFILE_AVATAR_EDIT_PROFILE)
              : {})}
            onClick={() => {
              if (!isSchoolKidsMode) onEdit();
            }}
          >
            <img
              src={
                student?.image ||
                `/assets/avatars/${student?.avatar ?? AVATARS[0]}.png`
              }
              alt="Profile"
              className="profile-avatar-img"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                const fallback = `/assets/avatars/${student?.avatar ?? AVATARS[0]}.png`;
                if (
                  target.src !== window.location.origin + fallback &&
                  target.src !== fallback
                ) {
                  target.src = fallback;
                }
              }}
            />
          </div>

          <div
            id="edit_profile_content"
            className="profile-details edit_profile_content"
            {...(!isSchoolKidsMode
              ? getTrackableProps(TRACKABLE_IDS.PROFILE_CONTENT_EDIT_PROFILE)
              : {})}
            onClick={() => {
              if (!isSchoolKidsMode) onEdit();
            }}
          >
            <span
              className="profile-header-name text-truncate"
              style={{ marginBottom: hasDetails ? '8px' : '60px' }}
            >
              {student?.name ?? 'Profile'}
            </span>

            {className && (
              <div className="profile-sub-info">
                <img
                  src="/assets/icons/classIcon.svg"
                  alt="class"
                  className="info-icon"
                  onError={(e) => (e.currentTarget.style.display = 'none')}
                />
                <span className="sub-text text-truncate">{className}</span>
              </div>
            )}

            {schoolName && (
              <div className="profile-sub-info">
                <img
                  src="/assets/icons/schoolIcon.svg"
                  alt="school"
                  className="info-icon"
                  onError={(e) => (e.currentTarget.style.display = 'none')}
                />
                <span className="sub-text text-truncate">{schoolName}</span>
              </div>
            )}
          </div>
        </div>

        <img
          src="/assets/icons/CrossIcon.svg"
          alt="Close"
          id="close_profile_menu"
          className="profile-menu-close-icon close_profile_menu"
          {...getTrackableProps(TRACKABLE_IDS.PROFILE_MENU_CLOSE)}
          onClick={() => setIsClosing(true)}
        />
      </div>

      <div className="profile-menu-list">
        {menuItems.map((item, index) => {
          const trackableId = profileMenuTrackableIds[item.label];
          return (
            <div
              key={index}
              id={trackableId}
              className={`profile-menu-item ${trackableId}`}
              onClick={item.onClick}
              {...(trackableId ? getTrackableProps(trackableId) : {})}
            >
              <div className="profile-menu-item-row">
                <img
                  src={item.icon}
                  alt={item.label}
                  className="profile-menu-icon"
                />
                <div className="profile-menu-label-with-dot">
                  <span className="profile-menu-label">{t(item.label)}</span>
                  {item.label === 'Sticker Book' &&
                    shouldShowStickerBookNotification && (
                      <span
                        className="profile-menu-notification-dot"
                        data-testid="sticker-book-notification-dot"
                      />
                    )}
                  {item.label === 'Rewards' &&
                    (hasUnseenBadge || hasUnseenCertificate) && (
                      <span
                        className="profile-menu-notification-dot"
                        data-testid="rewards-notification-dot"
                      />
                    )}
                </div>
              </div>
              <hr className="profile-menu-horizontal-line" />
            </div>
          );
        })}
      </div>

      {showDialogBox && (
        <ParentalLock
          showDialogBox={showDialogBox}
          onHandleClose={() => setShowDialogBox(false)}
          onUnlock={() => {
            localStorage.removeItem(HOMEWORK_PATHWAY);
          }}
        />
      )}
    </div>
  );
};

export default ProfileMenu;
