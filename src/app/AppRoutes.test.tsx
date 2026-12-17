import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { useFeatureValue } from '@growthbook/growthbook-react';
import { HOME_SUBJECT_BUTTON_ENABLED, PAGES } from '../common/constants';
import { DisplaySubjectsRoute } from './AppRoutes';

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
