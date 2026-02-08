import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AudioProvider } from '@/lib/audio-context'
import { DownloadsProvider } from '@/lib/downloads-context'
import { Player } from '@/components/Player'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
    title: 'Research Audio',
    description: 'Listen to research papers on the go',
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="en">
            <body className={inter.className}>
                <DownloadsProvider>
                    <AudioProvider>
                        <div className="min-h-screen bg-slate-900 text-white">
                            <header className="p-4 border-b border-slate-800 flex justify-between items-center">
                                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-teal-400 bg-clip-text text-transparent">
                                    Research Audio
                                </h1>
                                <nav className="space-x-4 text-sm text-slate-400">
                                    <a href="/" className="hover:text-blue-400">Home</a>
                                    <a href="/library" className="hover:text-blue-400">Library</a>
                                    <a href="/downloads" className="hover:text-blue-400 font-medium text-blue-400">Downloads</a>
                                </nav>
                            </header>
                            <main className="p-4 max-w-2xl mx-auto mb-24">
                                {children}
                            </main>
                            <Player />
                        </div>
                    </AudioProvider>
                </DownloadsProvider>
            </body>
        </html>
    )
}
