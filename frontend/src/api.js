import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const api = axios.create({
    baseURL: API_BASE_URL,
});

export const searchFunds = async (query, filterType) => {
    try {
        const params = { q: query };
        if (filterType) {
            params.filter = filterType;
        }
        const response = await api.get('/search', { params });
        return response.data;
    } catch (error) {
        console.error("Error searching funds:", error);
        return [];
    }
};

export const getComparison = async (codes, years, benchmark) => {
    try {
        const params = new URLSearchParams();
        codes.forEach(code => params.append('codes', code));
        params.append('years', years);
        params.append('benchmark', benchmark);

        const response = await api.get('/compare', { params });
        return response.data;
    } catch (error) {
        console.error("Error fetching comparison:", error);
        return null;
    }
};

export const verifyGoogleToken = async (credential) => {
    try {
        const response = await api.post('/auth/google', { token: credential });
        return response.data;
    } catch (error) {
        console.error("Authentication Error:", error);
        throw error;
    }
};

export const analyzeFund = async (messages = []) => {
    try {
        const response = await api.post('/api/analyze-fund', {
            messages: messages
        });
        return response.data;
    } catch (error) {
        console.error("Error generating insights:", error);
        throw error;
    }
};

export const runBacktest = async (request) => (await api.post('/api/backtests', request)).data;
export const previewRebalance = async (request) => (await api.post('/api/rebalance', request)).data;

export default api;
