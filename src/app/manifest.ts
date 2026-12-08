import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Memo Line',
    short_name: 'MemoLine',
    description: '轻量个人数字藏品柜与时间线',
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F6F2',
    theme_color: '#111113',
    icons: [
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
