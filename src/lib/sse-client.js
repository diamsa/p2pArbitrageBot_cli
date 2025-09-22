const EventSource = require('eventsource');
const config = require('./config');
const { SSEError, ErrorHandler } = require('./errors');

class SSEClient {
    constructor() {
        this.eventSource = null;
        this.isConnecting = false;
        this.isConnected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 3;
        this.reconnectDelays = [1000, 3000, 5000]; // 1s, 3s, 5s
        this.listeners = new Map();
        this.baseURL = 'http://localhost:3000';
        this.lastKnownData = new Map(); // Store last known state for channels
    }

    /**
     * Set the base URL for SSE connections
     */
    setBaseURL(baseURL) {
        this.baseURL = baseURL;
    }

    /**
     * Connect to SSE stream with specified channels
     */
    async connect(channels = []) {
        if (this.isConnecting || this.isConnected) {
            return;
        }

        const { bearerToken } = config.getCredentials();
        if (!bearerToken) {
            throw new SSEError('Authentication required for SSE connection');
        }

        this.isConnecting = true;
        this.emit('connecting', { channels });

        try {
            // Use axios to create SSE connection since the API requires POST with body
            const axios = require('axios');

            const response = await axios({
                method: 'POST',
                url: `${this.baseURL}/api/sse`,
                headers: {
                    'Authorization': `Bearer ${bearerToken}`,
                    'Content-Type': 'application/json',
                    'Accept': 'text/event-stream',
                    'Cache-Control': 'no-cache'
                },
                data: { channels },
                responseType: 'stream'
            });

            this.stream = response.data;
            this.setupStreamListeners();
            this.subscribedChannels = channels;

        } catch (error) {
            this.isConnecting = false;
            throw new SSEError(`Failed to establish SSE connection: ${error.message}`);
        }
    }

    /**
     * Set up stream event listeners for axios response
     */
    setupStreamListeners() {
        if (!this.stream) return;

        let buffer = '';

        this.stream.on('data', (chunk) => {
            buffer += chunk.toString();

            // Process complete SSE messages
            const lines = buffer.split('\n');
            buffer = lines.pop(); // Keep incomplete line in buffer

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const data = JSON.parse(line.slice(6)); // Remove 'data: ' prefix
                        this.handleMessage(data);
                    } catch (error) {
                        this.emit('error', new SSEError(`Failed to parse SSE message: ${error.message}`));
                    }
                }
            }
        });

        this.stream.on('end', () => {
            this.isConnected = false;
            this.isConnecting = false;
            this.emit('disconnected');
            this.attemptReconnect();
        });

        this.stream.on('error', (error) => {
            this.isConnected = false;
            this.isConnecting = false;
            this.emit('error', new SSEError(`SSE stream error: ${error.message}`));
        });

        // Mark as connected after setting up listeners
        this.isConnecting = false;
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.emit('connected');
    }

    /**
     * Handle incoming SSE messages
     */
    handleMessage(data) {
        const { type, channel, ...payload } = data;

        switch (type) {
            case 'connected':
                this.emit('connected', payload);
                break;

            case 'arbitrage_data':
                // Store last known data for the channel
                if (channel) {
                    this.lastKnownData.set(channel, {
                        ...payload,
                        timestamp: new Date().toISOString()
                    });
                }
                this.emit('arbitrage_opportunity', { channel, data: payload });
                break;

            case 'heartbeat':
                this.emit('heartbeat', payload);
                break;

            case 'error':
                this.emit('error', new SSEError(payload.message || 'Server error'));
                break;

            default:
                this.emit('message', data);
                break;
        }
    }

    /**
     * Subscribe to channels (requires separate API call for SSE)
     */
    async subscribeToChannels(channels) {
        // This would typically be handled by the API client
        // but for SSE we need to maintain the subscription state locally
        this.subscribedChannels = channels;
        this.emit('channels_subscribed', { channels });
    }

    /**
     * Attempt to reconnect with exponential backoff
     */
    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            this.emit('reconnect_failed', {
                attempts: this.reconnectAttempts,
                maxAttempts: this.maxReconnectAttempts
            });
            return;
        }

        const delay = this.reconnectDelays[this.reconnectAttempts] || 5000;
        this.reconnectAttempts++;

        this.emit('reconnecting', {
            attempt: this.reconnectAttempts,
            maxAttempts: this.maxReconnectAttempts,
            delay
        });

        setTimeout(() => {
            const channels = this.subscribedChannels || [];
            this.connect(channels).catch(error => {
                this.emit('error', error);
            });
        }, delay);
    }

    /**
     * Manually trigger reconnection
     */
    async reconnect() {
        this.disconnect();
        this.reconnectAttempts = 0;

        const channels = this.subscribedChannels || config.getChannels();
        await this.connect(channels);
    }

    /**
     * Disconnect from SSE stream
     */
    disconnect() {
        if (this.stream) {
            this.stream.destroy();
            this.stream = null;
        }

        this.isConnected = false;
        this.isConnecting = false;
        this.emit('disconnected');
    }

    /**
     * Get last known data for all channels
     */
    getLastKnownData() {
        const data = {};
        for (const [channel, channelData] of this.lastKnownData) {
            data[channel] = channelData;
        }
        return data;
    }

    /**
     * Get last known data for a specific channel
     */
    getLastKnownDataForChannel(channel) {
        return this.lastKnownData.get(channel) || null;
    }

    /**
     * Clear stored data
     */
    clearStoredData() {
        this.lastKnownData.clear();
    }

    /**
     * Get connection status
     */
    getStatus() {
        return {
            isConnected: this.isConnected,
            isConnecting: this.isConnecting,
            reconnectAttempts: this.reconnectAttempts,
            maxReconnectAttempts: this.maxReconnectAttempts,
            subscribedChannels: this.subscribedChannels || [],
            hasStoredData: this.lastKnownData.size > 0
        };
    }

    /**
     * Event listener management
     */
    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    off(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    emit(event, data = null) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in SSE event listener for '${event}':`, error);
                }
            });
        }
    }

    /**
     * Clean up resources
     */
    destroy() {
        this.disconnect();
        this.listeners.clear();
        this.clearStoredData();
    }
}

// Export singleton instance
module.exports = new SSEClient();
