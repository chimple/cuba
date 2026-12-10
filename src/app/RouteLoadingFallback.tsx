import { useHistory, useLocation } from 'react-router-dom';
import { PAGES } from '../common/constants';
import Loading from '../components/Loading';
import { IoIosArrowBack } from 'react-icons/io';
import { t } from 'i18next';
import { TRACKABLE_IDS } from '../analytics/trackable';

export type RouteLocation = ReturnType<typeof useLocation>;

export const RouteLoadingFallback = ({
  previousLocation,
}: {
  previousLocation: RouteLocation | null;
}) => {
  const history = useHistory();
  const currentLocation = useLocation();
  const canCancelNavigation =
    history.action !== 'POP' &&
    previousLocation !== null &&
    previousLocation.pathname !== currentLocation.pathname &&
    currentLocation.pathname !== PAGES.LOGIN &&
    previousLocation.pathname !== PAGES.ROOT &&
    previousLocation.pathname !== PAGES.APP_UPDATE &&
    previousLocation.pathname !== PAGES.LOGIN;

  return (
    <>
      <Loading isLoading />
      {canCancelNavigation && (
        <div
          style={{
            position: 'fixed',
            top: 'max(16px, env(safe-area-inset-top))',
            left: 16,
            zIndex: 10000,
          }}
        >
          <button
            id="route-loading-back-button"
            className="route-loading-back-button"
            data-trackable-id={TRACKABLE_IDS.COMMON_BACK_BUTTON}
            aria-label={String(t('Back'))}
            type="button"
            style={{
              width: 'clamp(30px, 12vh, 44px)',
              height: 'clamp(30px, 12vh, 44px)',
              backgroundColor: 'white',
              color: 'black',
              border: 0,
              borderRadius: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onClick={() => {
              if (history.action === 'PUSH') {
                history.goBack();
              } else if (history.action === 'REPLACE') {
                history.replace({
                  pathname: previousLocation.pathname,
                  search: previousLocation.search,
                  hash: previousLocation.hash,
                  state: previousLocation.state,
                });
              }
            }}
          >
            <IoIosArrowBack aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
};
