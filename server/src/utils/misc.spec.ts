import { describe, expect, it } from 'vitest';
import { getAlbumEmailLink, getKeysDeep, unsetDeep } from 'src/utils/misc.js';

describe('getKeysDeep', () => {
  it('should handle an empty object', () => {
    expect(getKeysDeep({})).toEqual([]);
  });

  it('should list properties', () => {
    expect(
      getKeysDeep({
        foo: 'bar',
        flag: true,
        count: 42,
        date: new Date(),
      }),
    ).toEqual(['foo', 'flag', 'count', 'date']);
  });

  it('should skip undefined properties', () => {
    expect(getKeysDeep({ foo: 'bar', hello: undefined })).toEqual(['foo']);
  });

  it('should skip array indices', () => {
    expect(getKeysDeep({ foo: 'bar', hello: ['foo', 'bar'] })).toEqual(['foo', 'hello']);
    expect(getKeysDeep({ foo: 'bar', nested: { hello: ['foo', 'bar'] } })).toEqual(['foo', 'nested.hello']);
  });

  it('should list nested properties', () => {
    expect(getKeysDeep({ foo: 'bar', hello: { world: true } })).toEqual(['foo', 'hello.world']);
  });
});

describe('unsetDeep', () => {
  it('should remove a property', () => {
    expect(unsetDeep({ hello: 'world', foo: 'bar' }, 'foo')).toEqual({ hello: 'world' });
  });

  it('should remove the last property', () => {
    expect(unsetDeep({ foo: 'bar' }, 'foo')).toBeUndefined();
  });

  it('should remove a nested property', () => {
    expect(unsetDeep({ foo: 'bar', nested: { enabled: true, count: 42 } }, 'nested.enabled')).toEqual({
      foo: 'bar',
      nested: { count: 42 },
    });
  });

  it('should clean up an empty property', () => {
    expect(unsetDeep({ foo: 'bar', nested: { enabled: true } }, 'nested.enabled')).toEqual({ foo: 'bar' });
  });
});

describe('getAlbumEmailLink', () => {
  const albumId = '5283e99b-0028-44a4-84e1-9f2f892f0cbe';
  const server = {
    emailLinksViaMyImmich: true,
    externalDomain: 'https://photos.example.com',
    loginPageMessage: '',
    publicUsers: true,
  };

  it('should link through my.immich.app with the instance URL when enabled', () => {
    expect(getAlbumEmailLink(server, albumId)).toBe(
      `https://my.immich.app/albums/${albumId}?instanceUrl=https%3A%2F%2Fphotos.example.com`,
    );
  });

  it('should return undefined when disabled', () => {
    expect(getAlbumEmailLink({ ...server, emailLinksViaMyImmich: false }, albumId)).toBeUndefined();
  });

  it('should return undefined when no external domain is set', () => {
    expect(getAlbumEmailLink({ ...server, externalDomain: '' }, albumId)).toBeUndefined();
  });
});
