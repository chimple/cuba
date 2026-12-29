import { act, renderHook, waitFor } from '@testing-library/react';
import { usePathwayReturnLoading } from './usePathwayReturnLoading';

test('waits for the completed lesson scene instead of accepting the old live SVG', async () => {
  const content = document.createElement('div');
  const pathway = document.createElement('div');
  pathway.dataset.pathwayKind = 'learning';
  pathway.dataset.pathwayUsable = 'true';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('data-pathway-ready', 'true');
  svg.setAttribute('data-pathway-scene-key', 'old-lesson');
  pathway.appendChild(svg);
  content.appendChild(pathway);

  const { result } = renderHook(() =>
    usePathwayReturnLoading({ current: content }, true, false, 'old-lesson'),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  expect(result.current).toBe(true);

  await act(async () => {
    svg.setAttribute('data-pathway-scene-key', 'next-lesson');
  });
  await waitFor(() => expect(result.current).toBe(false));
});

test('releases a settled refresh when the lesson scene key stays the same', async () => {
  const content = document.createElement('div');
  const pathway = document.createElement('div');
  pathway.dataset.pathwayKind = 'learning';
  pathway.dataset.pathwayUsable = 'true';
  pathway.dataset.pathwayRefreshComplete = 'false';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('data-pathway-ready', 'true');
  svg.setAttribute('data-pathway-scene-key', 'same-lesson');
  pathway.appendChild(svg);
  content.appendChild(pathway);

  const { result } = renderHook(() =>
    usePathwayReturnLoading({ current: content }, true, false, 'same-lesson'),
  );
  expect(result.current).toBe(true);

  await act(async () => {
    pathway.dataset.pathwayRefreshComplete = 'true';
  });
  await waitFor(() => expect(result.current).toBe(false));
});

test('waits again when the return visit changes while still enabled', async () => {
  const content = document.createElement('div');
  const pathway = document.createElement('div');
  pathway.dataset.pathwayKind = 'learning';
  pathway.dataset.pathwayUsable = 'true';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('data-pathway-ready', 'true');
  svg.setAttribute('data-pathway-scene-key', 'old-lesson');
  pathway.appendChild(svg);
  content.appendChild(pathway);
  let visit = 'first';
  const { result, rerender } = renderHook(() =>
    usePathwayReturnLoading(
      { current: content },
      true,
      false,
      'old-lesson',
      visit,
    ),
  );
  await act(async () => {
    svg.setAttribute('data-pathway-scene-key', 'next-lesson');
  });
  await waitFor(() => expect(result.current).toBe(false));

  visit = 'second';
  rerender();
  expect(result.current).toBe(true);
});

test('does not reveal a settled old scene when saved progress expects another node', async () => {
  const content = document.createElement('div');
  const pathway = document.createElement('div');
  pathway.dataset.pathwayKind = 'learning';
  pathway.dataset.pathwayUsable = 'true';
  pathway.dataset.pathwayRefreshComplete = 'true';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('data-pathway-ready', 'true');
  svg.setAttribute('data-pathway-scene-key', 'old-lesson');
  pathway.appendChild(svg);
  content.appendChild(pathway);

  const { result } = renderHook(() =>
    usePathwayReturnLoading(
      { current: content },
      true,
      false,
      'old-lesson',
      'return',
      'next-lesson',
    ),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  expect(result.current).toBe(true);

  await act(async () => {
    svg.setAttribute('data-pathway-scene-key', 'next-lesson');
  });
  await waitFor(() => expect(result.current).toBe(false));
});

test('keeps loading beyond ten seconds rather than exposing stale progress', () => {
  jest.useFakeTimers();
  const content = document.createElement('div');
  const { result, unmount } = renderHook(() =>
    usePathwayReturnLoading(
      { current: content },
      true,
      false,
      'old-lesson',
      'return',
      'next-lesson',
    ),
  );
  try {
    act(() => jest.advanceTimersByTime(11000));
    expect(result.current).toBe(true);
  } finally {
    unmount();
    jest.useRealTimers();
  }
});
