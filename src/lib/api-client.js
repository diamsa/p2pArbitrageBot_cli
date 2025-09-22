const axios = require('axios');
const config = require('./config');
const { APIError, AuthenticationError, NetworkError } = require('./errors');

class APIClient {
    constructor(baseURL = 'http://localhost:3000') {
        this.baseURL = baseURL;
        this.timeout = 30000; // 30 seconds

        // Create axios instance
        this.client = axios.create({
            baseURL: `${baseURL}/api`,
            timeout: this.timeout,
            headers: {
                'Content-Type': 'application/json'
            }
        });

        // Add request interceptor for authentication
        this.client.interceptors.request.use((config) => {
            const credentials = this.getAuthHeader();
            if (credentials) {
                config.headers.Authorization = credentials;
            }
            return config;
        });

        // Add response interceptor for error handling
        this.client.interceptors.response.use(
            (response) => response,
            (error) => this.handleError(error)
        );
    }

    getAuthHeader() {
        const { bearerToken } = config.getCredentials();
        return bearerToken ? `Bearer ${bearerToken}` : null;
    }

    handleError(error) {
        if (error.response) {
            // API returned an error response
            const { status, data } = error.response;

            switch (status) {
                case 401:
                    throw new AuthenticationError(
                        data?.message || 'Authentication failed. Please run "tracker-cli auth login".'
                    );
                case 403:
                    throw new AuthenticationError(
                        data?.message || 'Access forbidden. Please check your permissions.'
                    );
                case 404:
                    throw new APIError(data?.message || 'Resource not found.');
                case 409:
                    throw new APIError(data?.message || 'Conflict - resource already exists.');
                case 429:
                    throw new APIError(data?.message || 'Rate limit exceeded. Please try again later.');
                case 500:
                    throw new APIError(data?.message || 'Internal server error. Please try again later.');
                case 503:
                    throw new APIError(data?.message || 'Service unavailable. Please try again later.');
                default:
                    throw new APIError(data?.message || `API error (${status}): ${error.message}`);
            }
        } else if (error.request) {
            // Network error
            throw new NetworkError('Network error. Please check your internet connection and API server status.');
        } else {
            // Other error
            throw new APIError(`Request error: ${error.message}`);
        }
    }

    // Authentication endpoints
    async createToken(userId, tokenName) {
        const response = await this.client.post('/auth/token', {
            user_id: userId,
            token_name: tokenName
        });
        return response.data;
    }

    async validateToken() {
        const response = await this.client.get('/auth/validate');
        return response.data;
    }

    async listTokens() {
        const response = await this.client.get('/auth/tokens');
        return response.data;
    }

    async revokeToken(tokenId) {
        const response = await this.client.delete(`/auth/tokens/${tokenId}`);
        return response.data;
    }

    async revokeAllTokens() {
        const response = await this.client.delete('/auth/tokens');
        return response.data;
    }

    async getTokenStats() {
        const response = await this.client.get('/auth/stats');
        return response.data;
    }

    // User endpoints
    async registerUser(discordId) {
        const response = await this.client.post('/users/register', {
            discord_id: discordId
        });
        return response.data;
    }

    async forgotUserId(discordId) {
        const response = await this.client.post('/users/forgot-id', {
            discord_id: discordId
        });
        return response.data;
    }

    async getUserProfile(userId) {
        const response = await this.client.get(`/users/profile/${userId}`);
        return response.data;
    }

    async updateUserDiscord(userId, discordId) {
        const response = await this.client.put('/users/discord', {
            user_id: userId,
            discord_id: discordId
        });
        return response.data;
    }

    async getUserStats() {
        const response = await this.client.get('/users/stats');
        return response.data;
    }

    async deleteUser(userId) {
        const response = await this.client.delete(`/users/${userId}`);
        return response.data;
    }

    // Alert endpoints
    async createAlert(userId, channelId, minSpreadPercentage, minVolume, frequencyType) {
        const response = await this.client.post('/alerts', {
            user_id: userId,
            channel_id: channelId,
            min_spread_percentage: minSpreadPercentage,
            min_volume: minVolume,
            frequency_type: frequencyType
        });
        return response.data;
    }

    async getUserAlerts(userId) {
        const response = await this.client.get(`/alerts/${userId}`);
        return response.data;
    }

    async updateAlert(alertId, userId, channelId, minSpreadPercentage, minVolume, frequencyType) {
        const response = await this.client.put(`/alerts/${alertId}`, {
            user_id: userId,
            channel_id: channelId,
            min_spread_percentage: minSpreadPercentage,
            min_volume: minVolume,
            frequency_type: frequencyType
        });
        return response.data;
    }

    async deleteAlert(alertId, userId) {
        const response = await this.client.delete(`/alerts/${alertId}`, {
            data: { user_id: userId }
        });
        return response.data;
    }

    async getAvailableChannels() {
        const response = await this.client.get('/alerts/channels/available');
        return response.data;
    }

    async getAlertStats(userId) {
        const response = await this.client.get(`/alerts/stats/${userId}`);
        return response.data;
    }

    // Discord endpoints
    async getDiscordStatus() {
        const response = await this.client.get('/discord/status');
        return response.data;
    }

    async sendDiscordMessage(discordId, message) {
        const response = await this.client.post('/discord/send-message', {
            discordId,
            message
        });
        return response.data;
    }

    async sendDiscordAlert(alertId, forceOverride = false) {
        const response = await this.client.post('/discord/send-alert', {
            alertId,
            forceOverride
        });
        return response.data;
    }

    // SSE endpoints
    async createSSEConnection(channels = []) {
        const response = await this.client.post('/sse', {
            channels
        });
        return response.data;
    }

    async validateChannels(channels) {
        const response = await this.client.post('/sse/validate', {
            channels
        });
        return response.data;
    }

    async broadcastTestMessage(type, data, channel) {
        const response = await this.client.post('/sse/broadcast', {
            type,
            data,
            channel
        });
        return response.data;
    }

    async getSSEStats() {
        const response = await this.client.get('/sse/stats');
        return response.data;
    }

    // Alert processing endpoints
    async getAlertProcessingStats() {
        const response = await this.client.get('/alerts/processing/stats');
        return response.data;
    }

    // Utility methods
    setBaseURL(baseURL) {
        this.baseURL = baseURL;
        this.client.defaults.baseURL = `${baseURL}/api`;
    }

    setTimeout(timeout) {
        this.timeout = timeout;
        this.client.defaults.timeout = timeout;
    }
}

// Export singleton instance
module.exports = new APIClient();
