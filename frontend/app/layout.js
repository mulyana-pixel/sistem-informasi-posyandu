import './globals.css';

export const metadata = { title: 'Sistem Informasi Posyandu' };

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
