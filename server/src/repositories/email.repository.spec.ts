import { EmailRenderRequest, EmailRepository, EmailTemplate } from 'src/repositories/email.repository.js';
import { LoggingRepository } from 'src/repositories/logging.repository.js';
import { automock } from 'test/utils.js';

const count = (text: string, part: string) => text.split(part).length - 1;

describe(EmailRepository.name, () => {
  let sut: EmailRepository;

  beforeEach(() => {
    // eslint-disable-next-line no-sparse-arrays
    sut = new EmailRepository(automock(LoggingRepository, { args: [, { getEnv: () => ({}) }], strict: false }));
  });

  describe('renderEmail', () => {
    it('should render the email correctly for TEST_EMAIL template', async () => {
      const request: EmailRenderRequest = {
        template: EmailTemplate.TEST_EMAIL,
        data: { displayName: 'Alen Turing', baseUrl: 'http://localhost' },
        customTemplate: '',
      };

      const result = await sut.renderEmail(request);

      expect(result.html).toContain('<!DOCTYPE html PUBLIC');
      expect(result.text).toContain('test email');
    });

    it('should render the email correctly for WELCOME template', async () => {
      const request: EmailRenderRequest = {
        template: EmailTemplate.WELCOME,
        data: { displayName: 'Alen Turing', username: 'turing', baseUrl: 'http://localhost' },
        customTemplate: '',
      };

      const result = await sut.renderEmail(request);

      expect(result.html).toContain('<!DOCTYPE html PUBLIC');
      expect(result.text).toContain('A new account has been created for you');
    });

    it('should render the email correctly for ALBUM_INVITE template', async () => {
      const request: EmailRenderRequest = {
        template: EmailTemplate.ALBUM_INVITE,
        data: {
          albumName: 'Vacation',
          albumId: '123',
          senderName: 'John',
          recipientName: 'Jane',
          baseUrl: 'http://localhost',
        },
        customTemplate: '',
      };

      const result = await sut.renderEmail(request);

      expect(result.html).toContain('<!DOCTYPE html PUBLIC');
      expect(result.text).toContain('Vacation');
    });

    it('should escape user controlled values in a custom template', async () => {
      const request: EmailRenderRequest = {
        template: EmailTemplate.ALBUM_INVITE,
        data: {
          albumName: '</p><a href="https://example.com">Reset your password</a><p>',
          albumId: '123',
          senderName: '<script>alert(1)</script>',
          recipientName: "Tom & Jerry O'Brien",
          baseUrl: 'http://localhost',
        },
        customTemplate: '<p>Hey {recipientName}, {senderName} added you to {albumName}</p>',
      };

      const result = await sut.renderEmail(request);

      expect(result.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(result.html).toContain('&lt;a href=&quot;https://example.com&quot;&gt;');
      expect(result.html).not.toContain('<script>alert(1)</script>');
      expect(result.html).not.toContain('<a href="https://example.com">');
      expect(result.html).toContain('<p>Hey Tom &amp; Jerry O&#39;Brien');
    });

    describe('ALBUM_UPDATE thumbnails', () => {
      const albumUrl = 'https://my.immich.app/albums/123';
      const cids = ['album-update-1', 'album-update-2', 'album-update-3', 'album-update-4'];

      const render = (
        data: { cid?: string; thumbnailCids?: string[]; hasMore?: boolean },
        customTemplate = '',
      ): Promise<{ html: string; text: string }> =>
        sut.renderEmail({
          template: EmailTemplate.ALBUM_UPDATE,
          data: {
            albumName: 'Holiday',
            albumId: '123',
            albumUrl,
            recipientName: 'Jane',
            baseUrl: 'http://localhost',
            ...data,
          },
          customTemplate,
        });

      it.each([1, 2, 3, 4])('should link each of %i thumbnails to the album', async (length) => {
        const { html } = await render({ thumbnailCids: cids.slice(0, length) });

        const linked = html.matchAll(/<a[^>]*href="([^"]*)"[^>]*><img[^>]*src="cid:([^"]*)"/g).toArray();
        expect(linked.map(([, href, cid]) => ({ href, cid }))).toEqual(
          cids.slice(0, length).map((cid) => ({ href: albumUrl, cid })),
        );
        expect(count(html, 'src="cid:')).toBe(length);
      });

      it('should say when more assets were added', async () => {
        const { html } = await render({ thumbnailCids: cids, hasMore: true });
        expect(html).toContain('and more…');
      });

      it('should not mention more assets when all are shown', async () => {
        const { html } = await render({ thumbnailCids: cids, hasMore: false });
        expect(html).not.toContain('and more…');
      });

      it('should show the thumbnails instead of the cover', async () => {
        const { html } = await render({ cid: 'album-thumbnail', thumbnailCids: cids.slice(0, 2) });
        expect(html).not.toContain('cid:album-thumbnail');
        expect(html).toContain('cid:album-update-2');
      });

      it('should show the cover when there are no thumbnails', async () => {
        const { html } = await render({ cid: 'album-thumbnail' });
        expect(html).toContain('cid:album-thumbnail');
      });

      it('should show the thumbnails below a custom template', async () => {
        const { html } = await render({ thumbnailCids: cids }, '<p>Custom text for {recipientName}</p>');
        expect(html.indexOf('Custom text for Jane</p>')).toBeGreaterThan(-1);
        expect(html.indexOf('cid:album-update-1')).toBeGreaterThan(html.indexOf('Custom text for Jane</p>'));
      });

      it('should not repeat the album link in the plain text for every thumbnail', async () => {
        const { text } = await render({});
        const { text: withThumbnails } = await render({ thumbnailCids: cids, hasMore: true });
        expect(count(withThumbnails, albumUrl)).toBe(count(text, albumUrl));
      });
    });

    it('should render the email correctly for ALBUM_UPDATE template', async () => {
      const request: EmailRenderRequest = {
        template: EmailTemplate.ALBUM_UPDATE,
        data: { albumName: 'Holiday', albumId: '123', recipientName: 'Jane', baseUrl: 'http://localhost' },
        customTemplate: '',
      };

      const result = await sut.renderEmail(request);

      expect(result.html).toContain('<!DOCTYPE html PUBLIC');
      expect(result.text).toContain('Holiday');
    });
  });
});
