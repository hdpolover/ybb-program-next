import { beforeEach, expect, it, vi } from 'vitest';

const { prepareImage } = vi.hoisted(() => ({ prepareImage: vi.fn() }));
vi.mock('@/lib/media/prepareImageForUpload', async (original) => ({
  ...(await original<typeof import('@/lib/media/prepareImageForUpload')>()),
  prepareImageForUpload: prepareImage,
}));

import {
  SUPPORT_ATTACHMENT_MAX_FILE_BYTES,
  SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE,
  prepareSupportAttachment,
} from '../supportAttachmentUpload';

const OVER = SUPPORT_ATTACHMENT_MAX_FILE_BYTES + 1;
const makeFile = (name: string, type: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type });
const compressed = makeFile('small.jpg', 'image/jpeg');

beforeEach(() => prepareImage.mockReset().mockResolvedValue(compressed));

it('compresses oversized photos and re-encodes HEIC and untyped ones', async () => {
  for (const file of [
    makeFile('a.jpg', 'image/jpeg', OVER),
    makeFile('a.heic', 'image/heic'),
    makeFile('a.jpg', ''),
    makeFile('a.jpg', 'application/octet-stream'),
  ]) {
    expect(await prepareSupportAttachment(file)).toBe(compressed);
  }
});

it('sends images that fit untouched and refuses an oversized GIF', async () => {
  const png = makeFile('a.png', 'image/png');
  expect(await prepareSupportAttachment(png)).toBe(png);
  await expect(prepareSupportAttachment(makeFile('a.gif', 'image/gif', OVER))).rejects.toThrow(
    SUPPORT_ATTACHMENT_TOO_LARGE_MESSAGE,
  );
  expect(prepareImage).not.toHaveBeenCalled();
});
