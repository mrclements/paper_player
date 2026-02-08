"use client";

import { useAudio } from "@/lib/audio-context";
import { useDownloads } from "@/lib/downloads-context";
import { api, Paper } from "@/lib/api";
import useSWR from "swr";
import { useState, useEffect } from "react";
import { Download, Sparkles, Loader2, Search, Clock, PlayCircle } from "lucide-react";

export default function Home() {
    const { play, currentPaper, isPlaying } = useAudio();
    const { items: downloads, addDownload, markCompleted, markFailed } = useDownloads();
    const [query, setQuery] = useState("");
    const [searchTrigger, setSearchTrigger] = useState("");

    const [ingestingId, setIngestingId] = useState<string | null>(null);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        setSearchTrigger(query);
    };

    // Re-fetch papers when searchTrigger changes
    const { data: papers, error, isLoading, mutate } = useSWR<Paper[]>(
        searchTrigger ? `/search/${searchTrigger}` : "/feed",
        () => (searchTrigger ? api.search(searchTrigger) : api.getFeed()),
        { refreshInterval: 2000 } // Poll every 2 seconds
    );

    // Sync download status with paper audio status
    useEffect(() => {
        if (!papers) return;
        papers.forEach(paper => {
            const download = downloads[paper.id];
            if (download && download.status === 'downloading' && paper.has_audio) {
                markCompleted(paper.id, paper.first_audio_url!);
            }
        });
    }, [papers, downloads, markCompleted]);

    const handlePlayOrIngest = async (paper: Paper) => {
        if (paper.has_audio && paper.first_audio_url) {
            play({
                ...paper,
                audio_url: `${paper.first_audio_url}`
            });
        } else {
            handleDownload(paper);
        }
    };

    const handleDownload = async (paper: Paper) => {
        if (downloads[paper.id]) {
            // Already in downloads, ignore or alert
            return;
        }

        if (!paper.oa_url && !paper.has_audio) {
            alert("No PDF available for this paper (Closed Access).");
            return;
        }

        addDownload({
            id: paper.id,
            title: paper.title,
            authors: paper.authors
        });

        if (!paper.has_audio) {
            setIngestingId(paper.id);
            try {
                await api.ingest(paper.id);
                mutate();
            } catch (e) {
                markFailed(paper.id);
                alert("Failed to start ingestion");
            } finally {
                setIngestingId(null);
            }
        }
    };

    return (
        <div className="space-y-8 pb-32">
            {/* Header Mesh Gradient Background (Subtle) */}
            <div className="fixed inset-0 -z-10 bg-slate-950 pointer-events-none overflow-hidden">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/10 blur-[120px] rounded-full" />
                <div className="absolute bottom-[20%] right-[-5%] w-[30%] h-[30%] bg-indigo-900/10 blur-[100px] rounded-full" />
            </div>

            <header className="flex flex-col gap-4">
                <div className="flex items-center gap-2">
                    <Sparkles className="text-blue-500" size={24} />
                    <h1 className="text-2xl font-bold text-white tracking-tight">Discover</h1>
                </div>

                <form onSubmit={handleSearch} className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500 group-focus-within:text-blue-500 transition-colors">
                        <Search size={18} />
                    </div>
                    <input
                        type="text"
                        placeholder="Search research papers, topics, authors..."
                        className="w-full bg-slate-900/50 backdrop-blur-md text-white pl-10 pr-4 py-3 rounded-xl border border-slate-800 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all shadow-lg"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </form>
            </header>

            <section>
                <h2 className="text-lg font-semibold mb-3 text-slate-200">
                    {searchTrigger ? `Results for "${searchTrigger}"` : "New For You"}
                </h2>

                {isLoading && (
                    <div className="flex justify-center py-10">
                        <Loader2 className="animate-spin text-blue-500" size={32} />
                    </div>
                )}

                <div className="space-y-3">
                    {papers?.map((paper: Paper) => (
                        <div key={paper.id} className="bg-slate-800 p-4 rounded-lg flex items-center justify-between group hover:bg-slate-750 transition border border-transparent hover:border-slate-700">
                            <div className="flex-1 min-w-0 pr-4">
                                <h3 className="font-medium text-white group-hover:text-blue-400 transition truncate">{paper.title}</h3>
                                <p className="text-sm text-slate-400 mt-1 truncate">
                                    {paper.authors?.[0]} • {paper.year} • {paper.venue || "Unknown Venue"}
                                </p>
                                <div className="flex gap-2 mt-2">
                                    {paper.availability_status === "OPEN" || paper.oa_url ?
                                        <span className="text-[10px] bg-green-900/50 text-green-300 px-1.5 py-0.5 rounded border border-green-800">Open Access</span> :
                                        <span className="text-[10px] bg-red-900/50 text-red-300 px-1.5 py-0.5 rounded border border-red-800">Paywalled</span>
                                    }
                                    {paper.has_audio &&
                                        <span className="text-[10px] bg-blue-900/50 text-blue-300 px-1.5 py-0.5 rounded border border-blue-800 flex items-center gap-1">
                                            <Sparkles size={10} /> Audio Ready
                                        </span>
                                    }
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => handleDownload(paper)}
                                    disabled={!!downloads[paper.id] || ingestingId === paper.id}
                                    className={`p-2 rounded-full transition-all ${downloads[paper.id]
                                            ? "text-teal-400"
                                            : "text-slate-400 hover:text-white hover:bg-slate-700"
                                        }`}
                                    title={downloads[paper.id] ? "Downloaded" : "Download"}
                                >
                                    <Download size={20} className={downloads[paper.id] ? "fill-current" : ""} />
                                </button>
                                <button
                                    onClick={() => handlePlayOrIngest(paper)}
                                    disabled={ingestingId === paper.id}
                                    className={`p-3 rounded-full text-white shadow-lg transition transform active:scale-95 ml-1 flex-shrink-0
                        ${paper.has_audio
                                            ? "bg-blue-600 hover:bg-blue-500"
                                            : "bg-slate-700 hover:bg-slate-600"
                                        }
                    `}
                                >
                                    {ingestingId === paper.id ? (
                                        <Loader2 size={24} className="animate-spin" />
                                    ) : paper.has_audio ? (
                                        <PlayCircle size={24} fill="currentColor" className="text-white" />
                                    ) : (
                                        <Sparkles size={24} className="text-yellow-400" />
                                    )}
                                </button>
                            </div>
                        </div>
                    ))}

                    {!isLoading && papers?.length === 0 && (
                        <p className="text-slate-500 text-center py-10">No papers found. Try searching for something interesting!</p>
                    )}
                </div>
            </section>
        </div>
    );
}
