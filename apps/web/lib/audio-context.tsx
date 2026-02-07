"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from "react";

interface AudioContextType {
    isPlaying: boolean;
    currentPaper: any | null; // Typed loosely for MVP
    play: (paper: any) => void;
    pause: () => void;
    toggle: () => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export function AudioProvider({ children }: { children: React.ReactNode }) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentPaper, setCurrentPaper] = useState<any | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Initialize audio element once
    useEffect(() => {
        audioRef.current = new Audio();
        // In real app, bind events here (onended, ontimeupdate)
    }, []);

    const play = (paper: any) => {
        if (currentPaper?.id !== paper.id) {
            setCurrentPaper(paper);
            // Check if audio_url exists (mock logic for now)
            if (paper.audio_url) {
                if (audioRef.current) audioRef.current.src = paper.audio_url;
            }
        }

        // Actual playback
        setIsPlaying(true);
        if (audioRef.current) {
            audioRef.current.play().catch(err => {
                console.error("Playback failed:", err);
                setIsPlaying(false);
            });
        }
    };

    const pause = () => {
        setIsPlaying(false);
        if (audioRef.current) audioRef.current.pause();
    };

    const toggle = () => {
        if (isPlaying) pause();
        else if (currentPaper) play(currentPaper);
    }

    return (
        <AudioContext.Provider value={{ isPlaying, currentPaper, play, pause, toggle }}>
            {children}
        </AudioContext.Provider>
    );
}

export function useAudio() {
    const context = useContext(AudioContext);
    if (context === undefined) {
        throw new Error("useAudio must be used within an AudioProvider");
    }
    return context;
}
