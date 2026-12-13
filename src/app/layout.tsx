import './globals.css';

export const metadata = {
  title: 'Camino de Dragones | Gestión de permisos',
  description:
    'Panel profesional para gestionar expedientes administrativos y permisos de eventos.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <a href="#main-content" className="skip-link">
          Saltar al contenido principal
        </a>
        {children}
      </body>
    </html>
  );
}
