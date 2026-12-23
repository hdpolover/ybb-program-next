import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiGetWithEnvelope = vi.fn();
vi.mock('@/lib/api/httpClient', () => ({
  apiGetWithEnvelope: (...args: unknown[]) => apiGetWithEnvelope(...args),
}));

import { getPreviousProgramsArchive } from './programs';

const program = (name: string, status: string, startDate: string, endDate: string, isPublished = true) => ({
  name,
  status,
  startDate,
  endDate,
  isPublished,
});

describe('getPreviousProgramsArchive', () => {
  beforeEach(() => apiGetWithEnvelope.mockReset());

  // The envelope's `data` is the bare array, and the endpoint returns every edition.
  it('keeps finished published editions, newest first', async () => {
    apiGetWithEnvelope.mockResolvedValue([
      program('current', 'published', '2999-01-01', '2999-01-04'),
      program('completed', 'completed', '2024-01-01', '2024-01-04'),
      program('ended but not marked completed', 'published', '2025-01-01', '2025-01-04'),
      program('unpublished', 'completed', '2023-01-01', '2023-01-04', false),
    ]);

    const result = await getPreviousProgramsArchive('middleeastyouthsummit.com');

    expect(result.map(p => p.name)).toEqual(['ended but not marked completed', 'completed']);
  });
});
