import { Analytics } from '@vercel/analytics/next'
import { JetBrains_Mono, Space_Grotesk } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import { SpatialProvider } from '@/components/spatial-ui'
import './globals.css'

const space = Space_Grotesk({ subsets: ['latin'], variable: '--type-space' })
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--type-jetbrains' })

export const metadata: Metadata = {
  title: { default: 'MoveIt — Smart lockers in Nantes', template: '%s | MoveIt' },
  description: 'Drop your bag and pick up the city. Find a MoveIt smart locker in Nantes and book by the hour.',
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#030305' }

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${space.variable} ${jetbrains.variable} bg-background`}>
      <body className="font-sans antialiased">
        <SpatialProvider>{children}</SpatialProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
