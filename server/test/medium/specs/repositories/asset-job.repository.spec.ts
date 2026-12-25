import { Kysely } from 'kysely';
import { AssetFileType, AssetVisibility } from 'src/enum.js';
import { AssetJobRepository } from 'src/repositories/asset-job.repository.js';
import { LoggingRepository } from 'src/repositories/logging.repository.js';
import { DB } from 'src/schema/index.js';
import { BaseService } from 'src/services/base.service.js';
import { newMediumService } from 'test/medium.factory.js';
import { getKyselyDB } from 'test/utils.js';

const consume = async <T>(generator: AsyncIterableIterator<T>) => {
  const values: T[] = await Array.fromAsync(generator);

  return values;
};

let defaultDatabase: Kysely<DB>;

// eslint-disable-next-line unicorn/no-unnecessary-parameters
const setup = (db?: Kysely<DB>) => {
  const { ctx } = newMediumService(BaseService, {
    database: db || defaultDatabase,
    real: [],
    mock: [LoggingRepository],
  });
  return { ctx, sut: ctx.get(AssetJobRepository) };
};

const oneMinuteAgo = () => new Date(Date.now() - 60_000);

const setupAlbum = async () => {
  const { ctx, sut } = setup();
  const { user } = await ctx.newUser();
  const { album } = await ctx.newAlbum({ ownerId: user.id });
  const addAsset = async (dto: Parameters<typeof ctx.newAsset>[0] = {}, type = AssetFileType.Thumbnail) => {
    const { asset } = await ctx.newAsset({ ownerId: user.id, ...dto });
    await ctx.newAssetFile({ assetId: asset.id, type, path: `${asset.id}.webp` });
    await ctx.newAlbumAsset({ albumId: album.id, assetId: asset.id });
    return asset;
  };
  return { ctx, sut, album, addAsset };
};

beforeAll(async () => {
  defaultDatabase = await getKyselyDB();
});

describe(AssetJobRepository.name, () => {
  describe('streamForThumbnailJob', () => {
    it('should work', async () => {
      const { sut } = setup();
      const stream = sut.streamForThumbnailJob({ force: false, fullsizeEnabled: false });
      await expect(stream.next()).resolves.toEqual({ done: true, value: undefined });
    });

    it('should queue an asset with missing thumbnails', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({ ownerId: user.id });
      await ctx.newJobStatus({ assetId: asset.id, metadataExtractedAt: new Date() });

      const stream = sut.streamForThumbnailJob({ force: false, fullsizeEnabled: false });
      await expect(consume(stream)).resolves.toEqual([expect.objectContaining({ id: asset.id })]);
    });

    it('should skip assets without missing thumbnails', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({ ownerId: user.id, thumbhash: Buffer.from('fake-thumbhash-buffer') });
      await ctx.newJobStatus({ assetId: asset.id, metadataExtractedAt: new Date() });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Thumbnail, path: 'thumbnail.jpg' });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Preview, path: 'preview.jpg' });

      const stream = sut.streamForThumbnailJob({ force: false, fullsizeEnabled: false });
      await expect(consume(stream)).resolves.not.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: asset.id })]),
      );
    });

    it('should queue assets with a missing full size', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({
        ownerId: user.id,
        thumbhash: Buffer.from('fake-thumbhash-buffer'),
        originalFileName: 'photo.cr2',
      });
      await ctx.newJobStatus({ assetId: asset.id, metadataExtractedAt: new Date() });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Thumbnail, path: 'thumbnail.jpg' });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Preview, path: 'preview.jpg' });

      const stream = sut.streamForThumbnailJob({ force: false, fullsizeEnabled: true });
      await expect(consume(stream)).resolves.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: asset.id })]),
      );
    });

    it('should skip assets with after they have full size previews', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({ ownerId: user.id, thumbhash: Buffer.from('fake-thumbhash-buffer') });
      await ctx.newJobStatus({ assetId: asset.id, metadataExtractedAt: new Date() });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Thumbnail, path: 'thumbnail.jpg' });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Preview, path: 'preview.jpg' });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.FullSize, path: 'fullsize.jpg' });

      const stream = sut.streamForThumbnailJob({ force: false, fullsizeEnabled: true });
      await expect(consume(stream)).resolves.not.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: asset.id })]),
      );
    });

    it('should skip assets with web-compatible originals', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({
        ownerId: user.id,
        thumbhash: Buffer.from('fake-thumbhash-buffer'),
        originalFileName: 'photo.jpg',
      });
      await ctx.newJobStatus({ assetId: asset.id, metadataExtractedAt: new Date() });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Thumbnail, path: 'thumbnail.jpg' });
      await ctx.newAssetFile({ assetId: asset.id, type: AssetFileType.Preview, path: 'preview.jpg' });

      const stream = sut.streamForThumbnailJob({ force: false, fullsizeEnabled: true });
      await expect(consume(stream)).resolves.not.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: asset.id })]),
      );
    });
  });

  describe('getForOcr', () => {
    it('should not return the edited preview file', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({ ownerId: user.id });

      await ctx.newAssetFile({
        assetId: asset.id,
        type: AssetFileType.Preview,
        path: 'preview_edited.jpg',
        isEdited: true,
      });
      await ctx.newAssetFile({
        assetId: asset.id,
        type: AssetFileType.Preview,
        path: 'preview_unedited.jpg',
        isEdited: false,
      });

      const result = await sut.getForOcr(asset.id);

      expect(result).toEqual(
        expect.objectContaining({
          previewFile: 'preview_unedited.jpg',
        }),
      );
    });
  });

  describe('streamForAssetUploadCleanupJob', () => {
    it('should only stream uploads created before the cutoff', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { upload } = await ctx.newUpload({ ownerId: user.id, createdAt: new Date('2020-01-01') });
      await ctx.newUpload({ ownerId: user.id });

      await expect(consume(sut.streamForAssetUploadCleanupJob(new Date('2021-01-01')))).resolves.toEqual([
        { id: upload.id },
      ]);
    });
  });

  describe('getAlbumUpdateThumbnails', () => {
    it('should only return assets added since the given time', async () => {
      const { ctx, sut, album, addAsset } = await setupAlbum();
      const oldAsset = await addAsset();
      const newAsset = await addAsset();
      await ctx.database
        .updateTable('album_asset')
        .set({ createdAt: new Date(Date.now() - 3_600_000) })
        .where('assetId', '=', oldAsset.id)
        .execute();

      await expect(sut.getAlbumUpdateThumbnails(album.id, oneMinuteAgo(), 4)).resolves.toEqual([
        { assetId: newAsset.id, path: `${newAsset.id}.webp`, total: 1 },
      ]);
    });

    it('should not return assets from another album', async () => {
      const { sut, addAsset } = await setupAlbum();
      await addAsset();
      const other = await setupAlbum();

      await expect(sut.getAlbumUpdateThumbnails(other.album.id, oneMinuteAgo(), 4)).resolves.toEqual([]);
    });

    it('should skip trashed, hidden and locked assets', async () => {
      const { sut, album, addAsset } = await setupAlbum();
      await addAsset({ deletedAt: new Date() });
      await addAsset({ visibility: AssetVisibility.Hidden });
      await addAsset({ visibility: AssetVisibility.Locked });

      await expect(sut.getAlbumUpdateThumbnails(album.id, oneMinuteAgo(), 4)).resolves.toEqual([]);
    });

    it('should skip assets without a thumbnail', async () => {
      const { sut, album, addAsset } = await setupAlbum();
      await addAsset({}, AssetFileType.Preview);

      await expect(sut.getAlbumUpdateThumbnails(album.id, oneMinuteAgo(), 4)).resolves.toEqual([]);
    });

    it('should prefer the edited thumbnail', async () => {
      const { ctx, sut, album, addAsset } = await setupAlbum();
      const asset = await addAsset();
      await ctx.newAssetFile({
        assetId: asset.id,
        type: AssetFileType.Thumbnail,
        path: 'edited.webp',
        isEdited: true,
      });

      await expect(sut.getAlbumUpdateThumbnails(album.id, oneMinuteAgo(), 4)).resolves.toEqual([
        { assetId: asset.id, path: 'edited.webp', total: 1 },
      ]);
    });

    it('should spread the picks over the batch', async () => {
      const { sut, album, addAsset } = await setupAlbum();
      const ids: string[] = [];
      for (let i = 0; i < 8; i++) {
        const { id } = await addAsset({ fileCreatedAt: new Date(Date.UTC(2026, 0, 1, 12, i)) });
        ids.push(id);
      }

      const rows = await sut.getAlbumUpdateThumbnails(album.id, oneMinuteAgo(), 4);
      expect(rows.map(({ assetId }) => assetId)).toEqual([ids[0], ids[2], ids[4], ids[6]]);
      expect(rows.map(({ total }) => total)).toEqual([8, 8, 8, 8]);
    });

    it.each([3, 4, 5, 7])('should return up to the limit for %i assets', async (count) => {
      const { sut, album, addAsset } = await setupAlbum();
      for (let i = 0; i < count; i++) {
        await addAsset();
      }

      const rows = await sut.getAlbumUpdateThumbnails(album.id, oneMinuteAgo(), 4);
      expect(rows).toHaveLength(Math.min(count, 4));
      expect(rows[0].total).toBe(count);
    });
  });
});
