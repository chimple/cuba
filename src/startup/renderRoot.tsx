import { Component, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { GrowthBook, GrowthBookProvider } from '@growthbook/growthbook-react';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import App from '../App';
import Loading from '../components/Loading';
import { GbProvider } from '../growthbook/Growthbook';
import { persistor, store } from '../redux/store';
import { finalizeFirstRenderNativeRuntime } from './nativeRuntime';
import { reactRootErrorHandlers } from './errorReporting';
import { reloadOrCloseApp } from './webChunkRecovery';

export class ReloadOrCloseBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    reloadOrCloseApp();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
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
    <ReloadOrCloseBoundary>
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
    </ReloadOrCloseBoundary>,
  );
  finalizeFirstRenderNativeRuntime();
};
