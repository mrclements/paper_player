'use client'

import React from 'react'
import { useDownloads, DownloadItem } from '@/lib/downloads-context'
import { useAudio } from '@/lib/audio-context'
import { Play, Trash2, Download, AlertCircle, CheckCircle, Clock } from 'lucide-react'

export default function DownloadsPage() {
    const { items, removeDownload } = useDownloads()
    const { play, currentPaper, isPlaying } = useAudio()

    const downloadList = Object.values(items).sort((a, b) => b.addedAt - a.addedAt)

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold">Downloads</h1>
                <span className="text-sm text-slate-400">
                    {downloadList.length} items
                </span>
            </div>

            {downloadList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-slate-800/50 rounded-2xl border border-dashed border-slate-700">
                    <Download className="w-12 h-12 text-slate-600 mb-4" />
                    <p className="text-slate-400">No downloads yet.</p>
                    <a href="/" className="mt-4 text-blue-400 hover:underline">
                        Go browse papers
                    </a>
                </div>
            ) : (
                <div className="grid gap-4">
                    {downloadList.map((item) => (
                        <DownloadCard
                            key={item.id}
                            item={item}
                            isPlaying={isPlaying && currentPaper?.id === item.id}
                            onPlay={() => play({ ...item, audio_url: item.audioUrl })}
                            onDelete={() => removeDownload(item.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

function DownloadCard({
    item,
    isPlaying,
    onPlay,
    onDelete,
}: {
    item: DownloadItem
    isPlaying: boolean
    onPlay: () => void
    onDelete: () => void
}) {
    return (
        <div className="group relative bg-slate-800/50 border border-slate-700 p-4 rounded-xl transition-all hover:bg-slate-800 hover:border-slate-600">
            <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-100 truncate group-hover:text-blue-400 transition-colors">
                        {item.title}
                    </h3>
                    <p className="text-sm text-slate-400 truncate">
                        {item.authors.join(', ')}
                    </p>

                    <div className="mt-3 flex items-center gap-4">
                        <StatusIcon status={item.status} />
                        {item.status === 'downloading' && (
                            <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-blue-500 transition-all duration-300"
                                    style={{ width: `${item.progress}%` }}
                                />
                            </div>
                        )}
                        {item.status === 'completed' && (
                            <span className="text-xs text-slate-500">
                                Ready to play • {new Date(item.addedAt).toLocaleDateString()}
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {item.status === 'completed' && (
                        <button
                            onClick={onPlay}
                            className={`p-2 rounded-full transition-all ${isPlaying
                                    ? 'bg-blue-500 text-white animate-pulse'
                                    : 'bg-slate-700 text-slate-200 hover:bg-blue-500 hover:text-white'
                                }`}
                            title={isPlaying ? 'Now Playing' : 'Play Audio'}
                        >
                            <Play className={`w-5 h-5 ${isPlaying ? 'fill-current' : ''}`} />
                        </button>
                    )}
                    <button
                        onClick={onDelete}
                        className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-full transition-all"
                        title="Delete Download"
                    >
                        <Trash2 className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    )
}

function StatusIcon({ status }: { status: DownloadItem['status'] }) {
    switch (status) {
        case 'downloading':
            return (
                <div className="flex items-center gap-2 text-blue-400">
                    <Clock className="w-4 h-4 animate-spin-slow" />
                    <span className="text-xs font-medium uppercase tracking-wider">Downloading</span>
                </div>
            )
        case 'completed':
            return (
                <div className="flex items-center gap-2 text-teal-400">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wider">Completed</span>
                </div>
            )
        case 'failed':
            return (
                <div className="flex items-center gap-2 text-red-400">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wider">Failed</span>
                </div>
            )
    }
}
