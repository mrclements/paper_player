import axios from "axios";

const API_BASE_URL = "http://localhost:8000/api/v1"; // Hardcoded for MVP

export interface Paper {
    id: string;
    external_id: string;
    title: string;
    authors: string[];
    year: number;
    venue: string;
    oa_url: string | null;
    availability_status: "OPEN" | "CLOSED";
    has_audio: boolean;
    first_audio_url: string | null;
}

export const api = {
    getFeed: async (): Promise<Paper[]> => {
        const res = await axios.get(`${API_BASE_URL}/papers/feed`);
        return res.data;
    },

    search: async (query: string): Promise<Paper[]> => {
        const res = await axios.get(`${API_BASE_URL}/papers/search`, {
            params: { q: query },
        });
        return res.data;
    },

    ingest: async (paperId: string) => {
        const res = await axios.post(`${API_BASE_URL}/papers/${paperId}/ingest`);
        return res.data;
    },
};
