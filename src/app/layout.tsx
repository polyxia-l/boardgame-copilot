import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI 桌游副官',
  description: '智能桌游规则问答、游戏状态记录、AI策略建议 — 你的随身桌游助手',
  keywords: [
    '桌游',
    'Board Game',
    'AI助手',
    '规则问答',
    '策略建议',
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="zh-CN">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        {children}
      </body>
    </html>
  );
}
