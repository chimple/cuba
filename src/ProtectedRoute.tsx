import { ReactNode, useEffect, useState } from 'react';
import { Redirect, Route, RouteProps } from 'react-router-dom';

import { PAGES } from './common/constants';
import Loading from './components/Loading';
import { store } from './redux/store';
import { ServiceConfig } from './services/ServiceConfig';
import { wasRespectLessonLaunchReceived } from './services/respect/RespectLessonLaunchService';
import { logAuthDebug } from './utility/authDebug';
import { isRecoverableStorageError } from './utility/recoverableStorageError';
import { getAppPathname } from './utility/routerLocation';

type ProtectedRouteProps = RouteProps & {
  children: ReactNode;
};

export default function ProtectedRoute({
  children,
  ...rest
}: ProtectedRouteProps) {
  const [isAuth, setIsAuth] = useState<boolean | null>(null); // initially undefined
  const bypassesAuthForRespectLesson = (): boolean =>
    rest.path === PAGES.LIDO_PLAYER && wasRespectLessonLaunchReceived();

  useEffect(() => {
    const lifecycle: { cancelled: boolean; timeoutId?: number } = {
      cancelled: false,
    };
    void checkAuth(lifecycle);
    return () => {
      lifecycle.cancelled = true;
      if (lifecycle.timeoutId !== undefined) {
        window.clearTimeout(lifecycle.timeoutId);
      }
    };
  }, []);

  const checkAuth = async (
    lifecycle: { cancelled: boolean; timeoutId?: number },
    attempt = 1,
  ) => {
    if (lifecycle.cancelled) return;
    if (bypassesAuthForRespectLesson()) {
      setIsAuth(true);
      return;
    }

    try {
      const authHandler = ServiceConfig.getI()?.authHandler;
      const isUserLoggedIn = await authHandler?.isUserLoggedIn();
      if (lifecycle.cancelled) return;
      if (bypassesAuthForRespectLesson()) {
        setIsAuth(true);
        return;
      }

      const user = await authHandler?.getCurrentUser();
      if (lifecycle.cancelled) return;
      if (bypassesAuthForRespectLesson()) {
        setIsAuth(true);
        return;
      }

      setIsAuth(!!isUserLoggedIn && !!user);
      if (!isUserLoggedIn || !user) {
        logAuthDebug('ProtectedRoute redirecting to login.', {
          source: 'ProtectedRoute.checkAuth',
          reason: !isUserLoggedIn
            ? 'is_user_logged_in_false'
            : 'current_user_missing',
          from_page: getAppPathname(),
          to_page: PAGES.LOGIN,
        });
      }
    } catch (error) {
      if (
        !lifecycle.cancelled &&
        attempt < 4 &&
        isRecoverableStorageError(error)
      ) {
        // If SQLite is still reopening after screen-on, retry briefly instead
        // of treating that transient storage error as a real logout.
        logAuthDebug(
          'ProtectedRoute retrying after recoverable auth dependency error.',
          {
            source: 'ProtectedRoute.checkAuth',
            reason: 'recoverable_auth_dependency_error',
            attempt,
            from_page: getAppPathname(),
          },
        );
        lifecycle.timeoutId = window.setTimeout(() => {
          void checkAuth(lifecycle, attempt + 1);
        }, 400 * attempt);
        return;
      }
      logAuthDebug('ProtectedRoute auth check failed.', {
        source: 'ProtectedRoute.checkAuth',
        reason: 'auth_check_exception',
        from_page: getAppPathname(),
      });
      if (lifecycle.cancelled) return;
      setIsAuth(Boolean(store.getState().auth?.user?.id));
    }
  };

  // RESPECT launches create a transient learner in their own preparation path.
  // The Lido route must not bounce through Cuba's normal login while that
  // preparation owns navigation.
  if (bypassesAuthForRespectLesson()) {
    return <Route {...rest}>{children}</Route>;
  }

  if (isAuth == null) return <Loading isLoading />;

  return (
    <Route {...rest}>
      {isAuth === true ? (
        children
      ) : (
        <Redirect
          to={{
            pathname: PAGES.LOGIN,
          }}
        />
      )}
    </Route>
  );
}
