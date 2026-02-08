"use client";

import { Play, Pause, SkipForward, SkipBack, X, Loader2 } from "lucide-react";
import { useAudio } from "@/lib/audio-context";

export function Player() {
    const { isPlaying, isLoading, error, currentPaper, toggle } = useAudio();

    if (!currentPaper) return null;

    return (
        <div className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 p-3 shadow-2xl z-50">
            {error && (
                <div className="absolute -top-12 left-0 right-0 bg-red-900/90 backdrop-blur-sm text-red-200 text-xs py-2 px-4 text-center border-t border-red-800 transition-all animate-in slide-in-from-bottom-2">
                    {error}
                </div>
            )}
            <div className="max-w-2xl mx-auto flex items-center justify-between">

                {/* Track Info */}
                <div className="flex-1 min-w-0 pr-4">
                    <div className="flex items-center gap-2">
                        {isPlaying && !isLoading && (
                            <>
                                <div className="w-1 h-3 bg-blue-500 animate-bounce" style={{ animationDelay: '0s' }} />
                                <div className="w-1 h-4 bg-blue-500 animate-bounce" style={{ animationDelay: '0.2s' }} />
                                <div className="w-1 h-2 bg-blue-500 animate-bounce" style={{ animationDelay: '0.4s' }} />
                            </>
                        )}
                        {isLoading && <Loader2 className="animate-spin text-blue-500" size={14} />}
                        <h4 className="text-white font-medium truncate text-sm">{currentPaper.title}</h4>
                    </div>
                    <p className="text-xs text-slate-400 truncate opacity-80">{currentPaper.authors?.[0] || "Unknown"}</p>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-6">
                    <button className="text-slate-500 hover:text-white transition transform active:scale-90">
                        <SkipBack size={22} fill="currentColor" />
                    </button>

                    <button
                        onClick={toggle}
                        disabled={isLoading}
                        className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-500 transition transform active:scale-95 shadow-lg shadow-blue-900/40 disabled:opacity-50"
                    >
                        {isLoading ? (
                            <Loader2 size={24} className="animate-spin" />
                        ) : isPlaying ? (
                            <Pause size={24} fill="currentColor" />
                        ) : (
                            <Play size={24} fill="currentColor" className="ml-1" />
                        )}
                    </button>

                    <button className="text-slate-500 hover:text-white transition transform active:scale-90">
                        <SkipForward size={22} fill="currentColor" />
                    </button>
                </div>

                {/* Progress bar mock for MVP */}
                <div className="hidden md:flex flex-1 ml-8 flex-col gap-1">
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className={`h-full bg-gradient-to-r from-blue-600 to-indigo-400 ${isPlaying ? 'w-1/3' : 'w-0'} transition-all duration-1000`} />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                        <span>0:00</span>
                        <span>{isPlaying ? '2:45' : isLoading ? 'Loading...' : '--:--'}</span>
                    </div>
                </div>

            </div>
        </div>
    );
}
