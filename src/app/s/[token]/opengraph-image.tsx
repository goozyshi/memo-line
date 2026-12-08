import { ImageResponse } from 'next/og';
import { createClient } from '@/lib/supabase/server';
import { RECORD_TYPE_LABEL, type TimelineRecord } from '@/lib/types';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

interface SharedPayload {
  target_type: 'item' | 'collection' | 'timeline';
  filter_type?: string | null;
  item?: TimelineRecord;
  collection?: { id: string; name: string; description?: string | null };
  items?: TimelineRecord[];
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_shared_content', { p_token: token });
  const payload = data as SharedPayload | null;

  if (!payload) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: '#F7F6F2',
            color: '#111111',
            padding: '64px 72px',
            fontFamily: 'Georgia, "Times New Roman", serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '18px',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#5C5B57',
              fontFamily: 'system-ui, -apple-system, sans-serif',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '9999px',
                backgroundColor: '#002FA7',
              }}
            />
            MEMO-LINE ARCHIVE
          </div>
          <div style={{ fontSize: '52px', lineHeight: 1.2 }}>
            Archive Unavailable
          </div>
          <div
            style={{
              fontSize: '20px',
              color: '#5C5B57',
              fontFamily: 'system-ui, -apple-system, sans-serif',
            }}
          >
            该藏品已设为私密或失效
          </div>
        </div>
      ),
      { ...size }
    );
  }

  if (payload.target_type === 'item' && payload.item) {
    const item = payload.item;
    const year = item.completed_at?.slice(0, 4) ?? '';
    const typeLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
    const meta = [year, typeLabel].filter(Boolean).join(' · ');
    const notesExcerpt = item.notes
      ? item.notes.trim().slice(0, 110) + (item.notes.trim().length > 110 ? '…' : '')
      : '';

    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: '#F7F6F2',
            color: '#111111',
            padding: '64px 72px',
            border: '1px solid rgba(17,17,17,0.08)',
            position: 'relative',
          }}
        >
          {/* Top bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(17,17,17,0.12)',
              paddingBottom: '24px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontSize: '18px',
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: '#5C5B57',
                fontFamily: 'system-ui, -apple-system, sans-serif',
              }}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '9999px',
                  backgroundColor: '#002FA7',
                }}
              />
              {meta || 'ARCHIVE ITEM'}
            </div>

            {item.tier && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '8px 18px',
                  border: '1.5px solid #002FA7',
                  color: '#002FA7',
                  fontSize: '20px',
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  fontFamily: 'system-ui, -apple-system, sans-serif',
                }}
              >
                TIER {item.tier}
              </div>
            )}
          </div>

          {/* Center title & notes */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '24px',
              marginTop: '36px',
              marginBottom: '36px',
            }}
          >
            <div
              style={{
                fontSize: '64px',
                lineHeight: 1.12,
                letterSpacing: '-0.02em',
                fontFamily: 'Georgia, "Times New Roman", serif',
                color: '#111111',
              }}
            >
              {item.title.slice(0, 48)}
            </div>
            {notesExcerpt && (
              <div
                style={{
                  fontSize: '26px',
                  lineHeight: 1.5,
                  color: '#4A4945',
                  fontFamily: 'system-ui, -apple-system, sans-serif',
                }}
              >
                {notesExcerpt}
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid rgba(17,17,17,0.12)',
              paddingTop: '24px',
              fontFamily: 'system-ui, -apple-system, sans-serif',
            }}
          >
            <div
              style={{
                fontSize: '18px',
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: '#5C5B57',
              }}
            >
              EDITORIAL DIGITAL ARCHIVE
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '20px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#111111',
              }}
            >
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '9999px',
                  backgroundColor: '#002FA7',
                }}
              />
              memo-line
            </div>
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const items = payload.items ?? [];
  const heading =
    payload.target_type === 'collection'
      ? payload.collection?.name ?? 'COLLECTION'
      : payload.filter_type && RECORD_TYPE_LABEL[payload.filter_type]
        ? `${RECORD_TYPE_LABEL[payload.filter_type]} · ARCHIVE`
        : 'PERSONAL ARCHIVE';
  const topTitles = items.slice(0, 4).map((i) => i.title);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#F7F6F2',
          color: '#111111',
          padding: '64px 72px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(17,17,17,0.12)',
            paddingBottom: '24px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '18px',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#5C5B57',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '9999px',
                backgroundColor: '#002FA7',
              }}
            />
            {payload.target_type === 'collection' ? 'COLLECTION' : 'TIMELINE'}
          </div>
          <div
            style={{
              fontSize: '20px',
              fontWeight: 600,
              letterSpacing: '0.16em',
              color: '#002FA7',
            }}
          >
            {String(items.length).padStart(2, '0')} ITEMS
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          <div
            style={{
              fontSize: '60px',
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              fontFamily: 'Georgia, "Times New Roman", serif',
            }}
          >
            {heading}
          </div>

          {topTitles.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                fontFamily: 'system-ui, -apple-system, sans-serif',
              }}
            >
              {topTitles.map((t, idx) => (
                <div
                  key={`${t}-${idx}`}
                  style={{
                    padding: '10px 18px',
                    border: '1px solid rgba(17,17,17,0.18)',
                    fontSize: '20px',
                    color: '#2A2A28',
                  }}
                >
                  {t.slice(0, 24)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(17,17,17,0.12)',
            paddingTop: '24px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              fontSize: '18px',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#5C5B57',
            }}
          >
            EDITORIAL DIGITAL ARCHIVE
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '20px',
              fontWeight: 700,
              letterSpacing: '0.08em',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '9999px',
                backgroundColor: '#002FA7',
              }}
            />
            memo-line
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
