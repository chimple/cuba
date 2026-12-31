import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, useLocation } from 'react-router-dom';
import { useFeatureValue } from '@growthbook/growthbook-react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { HOME_SUBJECT_BUTTON_ENABLED, PAGES } from '../common/constants';
import { DisplaySubjectsRoute } from './AppRoutes';
import RouteLoadErrorBoundary from './RouteLoadErrorBoundary';

jest.mock('@growthbook/growthbook-react', () => ({
  useFeatureValue: jest.fn(),
}));

jest.mock('./AppRouteComponents', () => ({
  DisplaySubjects: () => 'Explorer',
}));

describe('DisplaySubjectsRoute', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (useFeatureValue as jest.Mock).mockReturnValue(true);
  });

  const renderRoute = () =>
    render(
      <MemoryRouter initialEntries={[PAGES.DISPLAY_SUBJECTS]}>
        <Route path={PAGES.DISPLAY_SUBJECTS}>
          <DisplaySubjectsRoute />
        </Route>
        <Route path={PAGES.HOME} exact={true}>
          <div>Home screen</div>
        </Route>
      </MemoryRouter>,
    );

  test('renders Subject Explorer when the flag is enabled', () => {
    renderRoute();

    expect(screen.getByText('Explorer')).toBeInTheDocument();
    expect(useFeatureValue).toHaveBeenCalledWith(
      HOME_SUBJECT_BUTTON_ENABLED,
      true,
    );
  });

  test('redirects to Home when the flag is disabled', () => {
    (useFeatureValue as jest.Mock).mockReturnValue(false);
    renderRoute();

    expect(screen.getByText('Home screen')).toBeInTheDocument();
    expect(screen.queryByText('Explorer')).not.toBeInTheDocument();
  });
});

describe('RouteLoadErrorBoundary', () => {
  test('goes Home once when Login fails to load, then offers Retry', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const BrokenLogin = () => {
      if (useLocation().pathname === PAGES.LOGIN) throw new Error('load');
      return <div>Home screen</div>;
    };
    const renderLogin = () =>
      render(
        <MemoryRouter initialEntries={[PAGES.LOGIN]}>
          <RouteLoadErrorBoundary previousLocation={null}>
            <BrokenLogin />
          </RouteLoadErrorBoundary>
        </MemoryRouter>,
      );

    const first = renderLogin();
    expect(screen.getByText('Home screen')).toBeInTheDocument();
    first.unmount();

    renderLogin();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Home screen')).not.toBeInTheDocument();
  });

  test('closes the native app after three reloads instead of Retry', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    (CapacitorApp.exitApp as jest.Mock).mockResolvedValue(undefined);
    sessionStorage.clear();
    const BrokenScreen = (): never => {
      throw new Error('load');
    };
    const renderBroken = () =>
      render(
        <MemoryRouter initialEntries={[PAGES.DISPLAY_SUBJECTS]}>
          <RouteLoadErrorBoundary previousLocation={null}>
            <BrokenScreen />
          </RouteLoadErrorBoundary>
        </MemoryRouter>,
      );

    for (let attempt = 0; attempt < 3; attempt += 1) renderBroken().unmount();
    expect(CapacitorApp.exitApp).not.toHaveBeenCalled();

    renderBroken();

    expect(CapacitorApp.exitApp).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('leaves the error screen when Back is pressed', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const BrokenScreen = () => {
      if (useLocation().pathname === PAGES.DISPLAY_SUBJECTS) {
        throw new Error('load');
      }
      return <div>Home screen</div>;
    };
    render(
      <MemoryRouter initialEntries={[PAGES.DISPLAY_SUBJECTS]}>
        <RouteLoadErrorBoundary
          previousLocation={{
            pathname: PAGES.HOME,
            search: '',
            hash: '',
            state: undefined,
          }}
        >
          <BrokenScreen />
        </RouteLoadErrorBoundary>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByText('Home screen')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
