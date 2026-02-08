"use client";

import React, { createContext, useContext, useState, useRef, useEffect } from "react";

interface AudioContextType {
    isPlaying: boolean;
    isLoading: boolean;
    error: string | null;
    currentPaper: any | null;
    currentTime: number;
    duration: number;
    play: (paper: any) => void;
    pause: () => void;
    toggle: () => void;
    seek: (time: number) => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export function AudioProvider({ children }: { children: React.ReactNode }) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [currentPaper, setCurrentPaper] = useState<any | null>(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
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
        const handleTimeUpdate = () => {
            if (audioRef.current) {
                setCurrentTime(audioRef.current.currentTime);
            }
        };
        const handleDurationChange = () => {
            if (audioRef.current) {
                setDuration(audioRef.current.duration);
            }
        };

        audio.addEventListener("loadstart", handleLoadStart);
        audio.addEventListener("canplay", handleCanPlay);
        audio.addEventListener("waiting", handleWaiting);
        audio.addEventListener("error", handleError);
        audio.addEventListener("ended", handleEnded);
        audio.addEventListener("timeupdate", handleTimeUpdate);
        audio.addEventListener("durationchange", handleDurationChange);

        return () => {
            audio.removeEventListener("loadstart", handleLoadStart);
            audio.removeEventListener("canplay", handleCanPlay);
            audio.removeEventListener("waiting", handleWaiting);
            audio.removeEventListener("error", handleError);
            audio.removeEventListener("ended", handleEnded);
            audio.removeEventListener("timeupdate", handleTimeUpdate);
            audio.removeEventListener("durationchange", handleDurationChange);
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

    const seek = (time: number) => {
        if (audioRef.current) {
            audioRef.current.currentTime = time;
            setCurrentTime(time);
        }
    }

    return (
        <AudioContext.Provider value={{
            isPlaying,
            isLoading,
            error,
            currentPaper,
            currentTime,
            duration,
            play,
            pause,
            toggle,
            seek
        }}>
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
