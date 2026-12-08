import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};

export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#111113',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        {/* 时间轴竖线 */}
        <div
          style={{
            position: 'absolute',
            left: 64,
            top: 38,
            width: 8,
            height: 104,
            borderRadius: 4,
            background: 'rgba(247, 246, 242, 0.32)',
          }}
        />
        {/* 克莱因蓝锚点 */}
        <div
          style={{
            position: 'absolute',
            left: 50,
            top: 56,
            width: 36,
            height: 36,
            borderRadius: 18,
            background: '#002FA7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              background: '#F7F6F2',
            }}
          />
        </div>
        {/* 右侧极简刻痕 */}
        <div
          style={{
            position: 'absolute',
            left: 100,
            top: 70,
            width: 38,
            height: 8,
            borderRadius: 4,
            background: '#F7F6F2',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 100,
            top: 102,
            width: 26,
            height: 8,
            borderRadius: 4,
            background: 'rgba(247, 246, 242, 0.45)',
          }}
        />
      </div>
    ),
    { ...size }
  );
}
