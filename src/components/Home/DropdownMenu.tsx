import { useDropdownMenu } from '../../hooks/useDropdownMenu';
import {
  TRACKABLE_IDS,
  getTrackableParentIgnoreProps,
  getTrackableProps,
} from '../../analytics/trackable';
import './DropdownMenu.css';

const DropdownMenu = (props: Parameters<typeof useDropdownMenu>[0]) => {
  const {
    SelectIconImage,
    courseDetails,
    disabled,
    expanded,
    getCachedImageUrl,
    getDisplayName,
    handleSelect,
    handleToggleExpand,
    hideArrow,
    itemRefs,
    selected,
    truncateName,
  } = useDropdownMenu(props);

  return (
    <div
      className={`dropdownmenu-dropdown-main ${disabled ? 'dropdownmenu-dropdown-disabled' : ''}`}
    >
      <div
        className={`dropdownmenu-dropdown-container ${expanded ? 'dropdownmenu-expanded' : ''}`}
        onClick={handleToggleExpand}
        {...getTrackableProps(TRACKABLE_IDS.PATHWAY_COURSE_SELECTOR)}
      >
        <div className="dropdownmenu-dropdown-left">
          {selected && (
            <div
              className={`dropdownmenu-menu-selected ${expanded ? 'hide-icon' : ''}`}
            >
              <div className="dropdownmenu-selected-icon">
                <SelectIconImage
                  localSrc={`courses/chapter_icons/${selected.course.id}.webp`}
                  defaultSrc={'assets/icons/DefaultIcon.png'}
                  webSrc={
                    getCachedImageUrl(selected.course) ||
                    'assets/icons/DefaultIcon.png'
                  }
                  enableOfflineDownload={false}
                  disableLoader={true}
                  imageWidth="10vh"
                  imageHeight="10vh"
                />
              </div>
            </div>
          )}
          <div
            className={`dropdownmenu-dropdown-items ${expanded ? 'dropdownmenu-open' : 'dropdownmenu-closed'}`}
            id="dropdownmenu-dropdown-items"
            onClick={(e) => e.stopPropagation()}
            aria-hidden={!expanded}
            {...getTrackableProps(
              TRACKABLE_IDS.PATHWAY_COURSE_OPTIONS_CONTAINER,
            )}
            {...getTrackableParentIgnoreProps()}
          >
            {courseDetails.map((detail) => {
              const itemId = `dropdownmenu-menu-item-${detail.course.id}`;
              return (
                <div
                  ref={(el) => {
                    itemRefs.current[detail.course.id] = el;
                  }}
                  className={`dropdownmenu-menu-item ${itemId} ${
                    selected?.course.id === detail.course.id
                      ? 'dropdownmenu-selected-expanded'
                      : ''
                  }`}
                  id={itemId}
                  key={detail.course.id}
                  onClick={() => handleSelect(detail)}
                  {...getTrackableProps(TRACKABLE_IDS.PATHWAY_COURSE_OPTION)}
                >
                  <div className="dropdownmenu-open-item-icon-autofit">
                    <div className="dropdownmenu-open-item-icon-wrapper">
                      <SelectIconImage
                        key={detail.course.id}
                        localSrc={`courses/chapter_icons/${detail.course.id}.webp`}
                        defaultSrc="assets/icons/DefaultIcon.png"
                        webSrc={
                          getCachedImageUrl(detail.course) ||
                          'assets/icons/DefaultIcon.png'
                        }
                        enableOfflineDownload={false}
                        disableLoader={true}
                        imageWidth="30px"
                        imageHeight="30px"
                      />
                    </div>
                  </div>
                  <div className="dropdownmenu-truncate-style">
                    {truncateName(getDisplayName(detail))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {!hideArrow && (
          <div
            className={`dropdownmenu-dropdown-arrow ${expanded ? 'dropdownmenu-expanded-arrow' : ''}`}
          >
            <SelectIconImage
              defaultSrc={
                expanded
                  ? '/assets/icons/ArrowDropUp.svg'
                  : '/assets/icons/ArrowDropDown.svg'
              }
              imageWidth="100%"
              imageHeight="24px"
            />
          </div>
        )}
      </div>

      <div>
        {!expanded && selected && (
          <div className=" dropdownmenu-dropdown-label">
            {getDisplayName(selected)}
          </div>
        )}
      </div>
    </div>
  );
};

export default DropdownMenu;
