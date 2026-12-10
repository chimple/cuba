/*
 * Copyright (C) 2015 Chimple
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { IonApp, setupIonicReact } from '@ionic/react';
import { IonReactHashRouter } from '@ionic/react-router';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Theme variables */
import './theme/variables.css';
import './App.css';

import React, { useEffect } from 'react';

import { useGlobalBrowserEffects } from './hooks/useGlobalBrowserEffects';
import { useGrowthBookFeatureCache } from './hooks/useGrowthBookFeatureCache';
import { useHotUpdate } from './hooks/useHotUpdate';
import { useNativeAppListeners } from './hooks/useNativeAppListeners';
import { useRemoteAssetFlags } from './hooks/useRemoteAssetFlags';
import { useRespectLessonLaunch } from './hooks/useRespectLessonLaunch';
import {
  hideNativeSplashScreen,
  isNativePlatform,
} from './startup/nativeRuntime';
import { wasRespectLessonLaunchReceived } from './services/respect/RespectLessonLaunchService';
import { normalizeInitialHashRouteEntry } from './utility/routerLocation';

import AppContent from './app/AppContent';
import { ensureLidoPlayerRegistered } from './app/AppRouteComponents';
import logger from './utility/logger';
import { BASE_NAME } from './common/constants';
import Loading from './components/Loading';

setupIonicReact();

const AppRouteEffects = () => {
  // RESPECT navigation must run below the router so a native launch can
  // replace the restored route before the normal auth routes mount.
  const isRespectLaunchPreparing = useRespectLessonLaunch();
  useEffect(() => {
    if (
      !isNativePlatform ||
      isRespectLaunchPreparing ||
      wasRespectLessonLaunchReceived()
    ) {
      return;
    }

    // Keep the native artwork up while RESPECT is being classified, then
    // hand off only after the normal application shell has committed.
    const frame = window.requestAnimationFrame(hideNativeSplashScreen);
    return () => window.cancelAnimationFrame(frame);
  }, [isRespectLaunchPreparing]);
  // Keep a loading screen behind the native artwork if RESPECT preparation
  // outlasts the splash fallback.
  if (isRespectLaunchPreparing) {
    return <Loading isLoading />;
  }
  return <AppContent />;
};

const App: React.FC = () => {
  normalizeInitialHashRouteEntry();
  useGrowthBookFeatureCache();
  useRemoteAssetFlags();
  useGlobalBrowserEffects();
  useNativeAppListeners();
  useHotUpdate();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void ensureLidoPlayerRegistered().catch((error) =>
        logger.warn('Delayed lesson player registration failed', error),
      );
    }, 5000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <IonApp>
      <IonReactHashRouter basename={BASE_NAME}>
        <AppRouteEffects />
      </IonReactHashRouter>
    </IonApp>
  );
};

export default App;
