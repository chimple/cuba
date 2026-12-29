import { Component, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { t } from 'i18next';
import { TRACKABLE_IDS } from '../analytics/trackable';
import { GrowthBook, GrowthBookProvider } from '@growthbook/growthbook-react';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import App from '../App';
import Loading from '../components/Loading';
import { GbProvider } from '../growthbook/Growthbook';
import { persistor, store } from '../redux/store';
import { finalizeFirstRenderNativeRuntime } from './nativeRuntime';
import { reactRootErrorHandlers } from './errorReporting';

const RELOADED_KEY = 'reloaded_after_crash';

export class ReloadOnceBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    if (sessionStorage.getItem(RELOADED_KEY)) return;
    sessionStorage.setItem(RELOADED_KEY, 'true');
    window.location.reload();
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <button
        type="button"
        id="app-reload"
        className="route-load-recover"
        data-trackable-id={TRACKABLE_IDS.COMMON_BACK_BUTTON}
        onClick={() => window.location.reload()}
      >
        {t('Retry')}
      </button>
    );
  }
}

export const createAppRoot = () => {
  const container = document.getElementById('root');
  return createRoot(container!, reactRootErrorHandlers);
};

export const renderRoot = (
  root: ReturnType<typeof createRoot>,
  growthbook: GrowthBook,
) => {
  root.render(
    <ReloadOnceBoundary>
      <Provider store={store}>
        <PersistGate
          loading={<Loading isLoading={true} />}
          persistor={persistor}
        >
          <GrowthBookProvider growthbook={growthbook}>
            <GbProvider>
              <App />
            </GbProvider>
          </GrowthBookProvider>
        </PersistGate>
      </Provider>
    </ReloadOnceBoundary>,
  );
  finalizeFirstRenderNativeRuntime();
};
