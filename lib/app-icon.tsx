import { ImageResponse } from 'next/og';

// Approved icon: background #111629, C in CORE gray-blue #6D7688,
// signal gold #D4B445, square C fitting exactly, flat (no gradient).
// Generated from the approved SVG source because binary icon files
// cannot be pushed through the GitHub connector.
export function appIconResponse(size: number) {
  return new ImageResponse(
    (
      <div
        style={{ width: '100%', height: '100%', display: 'flex', background: '#111629' }}
      >
        <svg width={size} height={size} viewBox="0 0 512 512">
          <rect width="512" height="512" fill="#111629" />
          <path
            d="M 422.2 152.1 A 196 196 0 1 0 422.2 359.9"
            fill="none"
            stroke="#6D7688"
            strokeWidth="79"
            strokeLinecap="round"
          />
          <rect x="200" y="234" width="87" height="44" rx="22" fill="#D4B445" />
        <circle cx="333" cy="256" r="22" fill="#D4B445" />
        </svg>
      </div>
    ),
    { width: size, height: size }
  );
}

// Real ICO container wrapping a PNG (ICO supports embedded PNG).
export async function faviconIcoResponse() {
  const size = 64;
  const png = new Uint8Array(await appIconResponse(size).arrayBuffer());
  const header = new Uint8Array(6 + 16);
  const view = new DataView(header.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, 1, true); // count
  header[6] = size; // width
  header[7] = size; // height
  header[8] = 0; // palette
  header[9] = 0; // reserved
  view.setUint16(10, 1, true); // planes
  view.setUint16(12, 32, true); // bits per pixel
  view.setUint32(14, png.byteLength, true);
  view.setUint32(18, header.byteLength, true);
  const body = new Uint8Array(header.byteLength + png.byteLength);
  body.set(header, 0);
  body.set(png, header.byteLength);
  return new Response(body, {
    headers: {
      'Content-Type': 'image/x-icon',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
