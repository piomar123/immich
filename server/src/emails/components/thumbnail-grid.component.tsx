import * as React from 'react';
import { Column, Img, Link, Row, Section, Text } from 'react-email';

interface ThumbnailGridProps {
  cids: string[];
  href: string;
  alt: string;
  hasMore?: boolean;
}

const COLUMNS = 2;

const Thumbnail = ({ cid, href, alt, className }: { cid: string; href: string; alt: string; className: string }) => (
  <Link href={href}>
    <Img
      className={`w-full rounded-lg ${className}`}
      src={`cid:${cid}`}
      alt={alt}
      style={{
        boxShadow: 'rgba(50, 50, 93, 0.25) 0px 13px 27px -5px, rgba(0, 0, 0, 0.3) 0px 8px 16px -8px',
      }}
    />
  </Link>
);

// skipped in the plain text version, where it would only repeat the link
export const ThumbnailGrid = ({ cids, href, alt, hasMore }: ThumbnailGridProps) => {
  const rows = Array.from({ length: Math.ceil(cids.length / COLUMNS) }, (_, row) =>
    cids.slice(row * COLUMNS, (row + 1) * COLUMNS),
  );

  return (
    <div data-skip-in-text={true}>
      {cids.length === 1 ? (
        <Section className="flex justify-center my-0">
          <Thumbnail cid={cids[0]} href={href} alt={alt} className="max-w-[300px]" />
        </Section>
      ) : (
        rows.map((row) => (
          <Row key={row[0]}>
            {row.map((cid) => (
              <Column key={cid} align="center" className="w-1/2 p-2 align-middle">
                <Thumbnail cid={cid} href={href} alt={alt} className="max-w-[150px] mx-auto" />
              </Column>
            ))}
          </Row>
        ))
      )}

      {hasMore && <Text className="m-0 mt-2 text-center">and more…</Text>}
    </div>
  );
};
