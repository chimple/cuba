import React from 'react';
import { useHistory } from 'react-router-dom';
import { t } from 'i18next';
import Loading from '../components/Loading';
import { TRACKABLE_IDS } from '../analytics/trackable';
import type { RouteLocation } from './RouteLoadingFallback';

type Props = {
  children: React.ReactNode;
  previousLocation: RouteLocation | null;
};

type State = {
  hasError: boolean;
};

class RouteLoadErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <RouteLoadError previousLocation={this.props.previousLocation} />;
    }
    return this.props.children;
  }
}

const RouteLoadError = ({
  previousLocation,
}: {
  previousLocation: RouteLocation | null;
}) => {
  const history = useHistory();
  return (
    <div role="alert">
      <p>{t('This screen could not be loaded. Check your connection.')}</p>
      <button
        type="button"
        id="route-load-recover"
        className="route-load-recover"
        data-trackable-id={TRACKABLE_IDS.COMMON_BACK_BUTTON}
        onClick={() =>
          previousLocation
            ? history.replace(previousLocation)
            : window.location.reload()
        }
      >
        {t(previousLocation ? 'Back' : 'Retry')}
      </button>
    </div>
  );
};

export default RouteLoadErrorBoundary;
