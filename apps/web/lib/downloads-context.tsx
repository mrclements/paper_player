'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'

export interface DownloadItem {
    id: string
    title: string
    authors: string[]
    status: 'downloading' | 'completed' | 'failed'
    progress: number // 0 to 100
    addedAt: number // timestamp
    audioUrl?: string
}

interface DownloadsContextType {
    items: Record<string, DownloadItem>
    addDownload: (paper: { id: string, title: string, authors: string[] }) => void
    removeDownload: (id: string) => void
    updateProgress: (id: string, progress: number) => void
    markCompleted: (id: string, audioUrl: string) => void
    markFailed: (id: string) => void
}

const DownloadsContext = createContext<DownloadsContextType | undefined>(undefined)

export function DownloadsProvider({ children }: { children: React.ReactNode }) {
    const [items, setItems] = useState<Record<string, DownloadItem>>({})

    // Load from localStorage on mount
    useEffect(() => {
        const saved = localStorage.getItem('paper_player_downloads')
        if (saved) {
            try {
                setItems(JSON.parse(saved))
            } catch (e) {
                console.error('Failed to parse downloads from localStorage', e)
            }
        }
    }, [])

    // Save to localStorage whenever items change
    useEffect(() => {
        localStorage.setItem('paper_player_downloads', JSON.stringify(items))
    }, [items])

    const addDownload = (paper: { id: string, title: string, authors: string[] }) => {
        setItems((prev) => ({
            ...prev,
            [paper.id]: {
                ...paper,
                status: 'downloading',
                progress: 0,
                addedAt: Date.now(),
            },
        }))
    }

    const removeDownload = async (id: string) => {
        // Call backend to cleanup
        try {
            await fetch(`/api/v1/papers/${id}/audio`, { method: 'DELETE' })
        } catch (e) {
            console.error('Failed to cleanup backend audio', e)
        }

        setItems((prev) => {
            const next = { ...prev }
            delete next[id]
            return next
        })
    }

    const updateProgress = (id: string, progress: number) => {
        setItems((prev) => {
            if (!prev[id]) return prev
            return {
                ...prev,
                [id]: { ...prev[id], progress },
            }
        })
    }

    const markCompleted = (id: string, audioUrl: string) => {
        setItems((prev) => {
            if (!prev[id]) return prev
            return {
                ...prev,
                [id]: { ...prev[id], status: 'completed', progress: 100, audioUrl },
            }
        })
    }

    const markFailed = (id: string) => {
        setItems((prev) => {
            if (!prev[id]) return prev
            return {
                ...prev,
                [id]: { ...prev[id], status: 'failed' },
            }
        })
    }

    return (
        <DownloadsContext.Provider
            value={{
                items,
                addDownload,
                removeDownload,
                updateProgress,
                markCompleted,
                markFailed,
            }}
        >
            {children}
        </DownloadsContext.Provider>
    )
}

export function useDownloads() {
    const context = useContext(DownloadsContext)
    if (context === undefined) {
        throw new Error('useDownloads must be used within a DownloadsProvider')
    }
    return context
}
