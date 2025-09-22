const Conf = require('conf');
const path = require('path');

// Configuration schema and migrations
const migrations = {
    '1.0.0': (store) => {
        // Initial version - ensure required fields exist
        const defaults = {
            version: '1.0.0',
            userId: null,
            bearerToken: null,
            channels: [],
            lastUpdated: new Date().toISOString()
        };

        // Merge defaults with existing config
        Object.keys(defaults).forEach(key => {
            if (!store.has(key)) {
                store.set(key, defaults[key]);
            }
        });
    }
};

// Configuration class
class Config {
    constructor() {
        this.store = new Conf({
            projectName: 'tracker-cli',
            projectVersion: '1.0.0',
            migrations,
            schema: {
                version: {
                    type: 'string',
                    default: '1.0.0'
                },
                userId: {
                    type: ['string', 'null'],
                    default: null
                },
                bearerToken: {
                    type: ['string', 'null'],
                    default: null
                },
                channels: {
                    type: 'array',
                    items: {
                        type: 'string'
                    },
                    default: []
                },
                lastUpdated: {
                    type: 'string',
                    default: new Date().toISOString()
                }
            }
        });
    }

    // Authentication methods
    isAuthenticated() {
        return !!(this.store.get('userId') && this.store.get('bearerToken'));
    }

    setCredentials(userId, bearerToken) {
        this.store.set('userId', userId);
        this.store.set('bearerToken', bearerToken);
        this.store.set('lastUpdated', new Date().toISOString());
    }

    getCredentials() {
        return {
            userId: this.store.get('userId'),
            bearerToken: this.store.get('bearerToken')
        };
    }

    clearCredentials() {
        this.store.set('userId', null);
        this.store.set('bearerToken', null);
        this.store.set('channels', []);
        this.store.set('lastUpdated', new Date().toISOString());
    }

    // Channel management methods
    getChannels() {
        return this.store.get('channels', []);
    }

    setChannels(channels) {
        this.store.set('channels', channels);
        this.store.set('lastUpdated', new Date().toISOString());
    }

    addChannel(channelId) {
        const channels = this.getChannels();
        if (!channels.includes(channelId)) {
            channels.push(channelId);
            this.setChannels(channels);
        }
    }

    removeChannel(channelId) {
        const channels = this.getChannels().filter(id => id !== channelId);
        this.setChannels(channels);
    }

    // Utility methods
    getConfigPath() {
        return this.store.path;
    }

    getAllConfig() {
        return this.store.store;
    }

    updateLastModified() {
        this.store.set('lastUpdated', new Date().toISOString());
    }

    // Reset entire configuration
    reset() {
        this.store.clear();
    }
}

// Export singleton instance
module.exports = new Config();
