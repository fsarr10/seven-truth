import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default function OpenGraphImage() {
  const logoPath = path.join(
    process.cwd(),
    'public/images/seven-truth-logo.png'
  );
  const logoDataUri = `data:image/png;base64,${fs
    .readFileSync(logoPath)
    .toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FFFFFF',
          color: '#111111',
          padding: '56px 64px',
          border: '14px solid #D7261E',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '2px solid #111111',
            paddingBottom: '20px',
            fontSize: 22,
            fontWeight: 600,
          }}
        >
          <span>STUDIO MÉDIA, LABEL ET PÔLE TECH À THIÈS</span>
          <span style={{ color: '#D7261E' }}>SÉNÉGAL</span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '720px' }}>
            <img
              src={logoDataUri}
              alt="Seven Truth"
              width={360}
              height={210}
              style={{ objectFit: 'contain' }}
            />
            <div style={{ fontSize: 28, marginTop: 18, color: '#2E2E2E' }}>
              Son, vidéo, contenu, sites web, apps mobiles et IA locale à Thiès
            </div>
          </div>

          <div
            style={{
              width: 220,
              height: 220,
              borderRadius: '50%',
              backgroundColor: '#111111',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: 82,
                height: 82,
                borderRadius: '50%',
                backgroundColor: '#D7261E',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '2px solid #111111',
            paddingTop: '18px',
            fontSize: 20,
          }}
        >
          <span>LUNDI AU SAMEDI · 10H00 À 19H00</span>
          <span>SEVEN TRUTH DIGITAL</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
