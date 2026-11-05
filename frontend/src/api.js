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

const portfolioApi = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    headers: { 'X-Portfolio-Request': '1' },
});
let workspaceReady;

export const openWorkspace = () => {
    workspaceReady ??= portfolioApi.post('/api/workspace').catch(error => {
        workspaceReady = undefined;
        throw error;
    });
    return workspaceReady;
};

export const runBacktest = async (request) => {
    if (request.save_run || request.dataset_name) await openWorkspace();
    return (await portfolioApi.post('/api/backtests', request)).data;
};
export const previewRebalance = async (request) => (await api.post('/api/rebalance', request)).data;
export const publishDataset = async (name, request) => {
    await openWorkspace();
    return (await portfolioApi.post(`/api/datasets/${encodeURIComponent(name)}`, request)).data;
};
export const getDataset = async (name) => {
    await openWorkspace();
    return (await portfolioApi.get(`/api/datasets/${encodeURIComponent(name)}`)).data;
};
export const listSavedRuns = async (cursor = null) => {
    await openWorkspace();
    return (await portfolioApi.get('/api/runs', { params: { cursor } })).data;
};
export const getSavedRun = async (id) => (await portfolioApi.get(`/api/runs/${id}`)).data;
export const replaySavedRun = async (id) => (await portfolioApi.post(`/api/runs/${id}/replay`)).data;
export const explainSavedRun = async (id, question) => (await portfolioApi.post(`/api/runs/${id}/explanation`, { question })).data;
export const searchStocks = async (query, signal) => (await api.get('/api/stocks/search', { params: { q: query }, signal })).data;
export const analyzeStock = async (request, includeResearch = true) => (await api.post('/api/stocks/analyze', request, { params: { include_research: includeResearch } })).data;
export const getStockOverview = async (symbol, signal) => (await api.get(`/api/stocks/${encodeURIComponent(symbol)}/overview`, { signal })).data;
export const getStockResearch = async (symbol, signal) => (await api.get(`/api/stocks/${encodeURIComponent(symbol)}/research`, { signal })).data;

export default api;
