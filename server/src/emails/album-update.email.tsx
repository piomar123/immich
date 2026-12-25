import * as React from 'react';
import { Link, Section, Text } from 'react-email';
import { ImmichButton } from 'src/emails/components/button.component.js';
import ImmichLayout from 'src/emails/components/immich.layout.js';
import { ThumbnailGrid } from 'src/emails/components/thumbnail-grid.component.js';
import { AlbumUpdateEmailProps } from 'src/repositories/email.repository.js';
import { replaceTemplateTags, templatePreview } from 'src/utils/replace-template-tags.js';

export const AlbumUpdateEmail = ({
  baseUrl,
  albumName,
  recipientName,
  albumId,
  albumUrl,
  cid,
  thumbnailCids,
  hasMore,
  customTemplate,
}: AlbumUpdateEmailProps) => {
  const albumLink = albumUrl ?? `${baseUrl}/albums/${albumId}`;
  const images = thumbnailCids ?? (cid ? [cid] : []);

  const usableTemplateVariables = {
    albumName,
    recipientName,
    albumId,
    baseUrl,
  };

  const emailContent = customTemplate ? (
    replaceTemplateTags(customTemplate, usableTemplateVariables)
  ) : (
    <>
      <Text className="m-0">
        Hey <strong>{recipientName}</strong>!
      </Text>

      <Text>
        New media has been added to <strong>{albumName}</strong>.
        <br /> Check it out!
      </Text>
    </>
  );

  return (
    <ImmichLayout
      preview={
        customTemplate
          ? templatePreview(customTemplate, usableTemplateVariables)
          : 'New media has been added to a shared album.'
      }
    >
      {customTemplate && (
        <Text className="m-0">
          <div dangerouslySetInnerHTML={{ __html: emailContent }}></div>
        </Text>
      )}

      {!customTemplate && emailContent}

      {images.length > 0 && <ThumbnailGrid cids={images} href={albumLink} alt={albumName} hasMore={hasMore} />}

      <Section className="flex justify-center my-6">
        <ImmichButton href={albumLink}>View Album</ImmichButton>
      </Section>

      <Text className="text-xs">
        If you cannot click the button use the link below to view the album.
        <br />
        <Link href={albumLink}>{albumLink}</Link>
      </Text>
    </ImmichLayout>
  );
};

AlbumUpdateEmail.PreviewProps = {
  baseUrl: 'https://demo.immich.app',
  albumName: 'Trip to Europe',
  albumId: 'b63f6dae-e1c9-401b-9a85-9dbbf5612539',
  recipientName: 'Alan Turing',
  thumbnailCids: ['album-update-1', 'album-update-2', 'album-update-3', 'album-update-4'],
  hasMore: true,
  customTemplate: '',
} as AlbumUpdateEmailProps;

export default AlbumUpdateEmail;
