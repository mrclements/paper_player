"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from "react";

interface AudioContextType {
    isPlaying: boolean;
    isLoading: boolean;
    error: string | null;
    currentPaper: any | null;
    play: (paper: any) => void;
    pause: () => void;
    toggle: () => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export function AudioProvider({ children }: { children: React.ReactNode }) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [currentPaper, setCurrentPaper] = useState<any | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Initialize audio element once
    useEffect(() => {
        const audio = new Audio();
        audioRef.current = audio;

        const handleLoadStart = () => {
            setIsLoading(true);
            setError(null);
        };
        const handleCanPlay = () => setIsLoading(false);
        const handleWaiting = () => setIsLoading(true);
        const handleError = () => {
            setIsLoading(false);
            setIsPlaying(false);
            setError("Failed to load audio. Please try again later.");
        };
        const handleEnded = () => setIsPlaying(false);

        audio.addEventListener("loadstart", handleLoadStart);
        audio.addEventListener("canplay", handleCanPlay);
        audio.addEventListener("waiting", handleWaiting);
        audio.addEventListener("error", handleError);
        audio.addEventListener("ended", handleEnded);

        return () => {
            audio.removeEventListener("loadstart", handleLoadStart);
            audio.removeEventListener("canplay", handleCanPlay);
            audio.removeEventListener("waiting", handleWaiting);
            audio.removeEventListener("error", handleError);
            audio.removeEventListener("ended", handleEnded);
        };
    }, []);

    const play = (paper: any) => {
        if (currentPaper?.id !== paper.id) {
            setCurrentPaper(paper);
            if (paper.audio_url && audioRef.current) {
                audioRef.current.src = paper.audio_url;
                audioRef.current.load();
            }
        }

        setIsPlaying(true);
        if (audioRef.current) {
            audioRef.current.play().catch(err => {
                console.error("Playback failed:", err);
                setIsPlaying(false);
                setError("Playback failed. This usually happens when the audio file is corrupt or missing.");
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
        <AudioContext.Provider value={{ isPlaying, isLoading, error, currentPaper, play, pause, toggle }}>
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
