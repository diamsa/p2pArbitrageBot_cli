const chalk = require('chalk');
const config = require('../lib/config');
const apiClient = require('../lib/api-client');
const sseClient = require('../lib/sse-client');
const { ErrorHandler, AuthenticationError } = require('../lib/errors');

class TrackCommand {
    async handler() {
        try {
            // Check authentication before starting
            if (!config.isAuthenticated()) {
                console.error(chalk.red('❌ Authentication required.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to authenticate.'));
                process.exit(1);
            }

            const { userId } = config.getCredentials();
            console.log(chalk.blue('🤖 Arbitrage Bot Real-Time Tracker'));
            console.log(chalk.gray(`User: ${userId}\n`));

            // Get subscribed channels from config
            const channels = config.getChannels();

            if (channels.length === 0) {
                console.log(chalk.yellow('⚠️  No channels subscribed.'));
                console.log(chalk.blue('💡 First, create some alerts with:'), chalk.cyan('tracker-cli alerts create'));
                console.log(chalk.blue('   Then configure channels in your config file or use the API directly.'));
                return;
            }

            console.log(chalk.blue('📡 Subscribed channels:'));
            channels.forEach(channel => {
                console.log(chalk.gray(`   • ${channel}`));
            });

            console.log(chalk.blue('\n🔄 Starting real-time tracking...'));
            console.log(chalk.gray('Press Ctrl+C to stop\n'));

            // Initialize data storage
            this.channelData = new Map();

            // Set up SSE event listeners
            this.setupSSEListeners();

            // Connect to SSE
            await sseClient.connect(channels);

            // Show initial display
            this.showInitialDisplay(channels);

            // Keep the process running
            await this.keepAlive();

        } catch (error) {
            ErrorHandler.handle(error, 'track');
        }
    }

    setupSSEListeners() {
        sseClient.on('connecting', () => {
            console.log(chalk.yellow('🔄 Connecting to data stream...'));
        });

        sseClient.on('connected', () => {
            // Don't print here as we'll show the dashboard instead
        });

        sseClient.on('disconnected', () => {
            console.log(chalk.red('❌ Disconnected from data stream'));
        });

        sseClient.on('reconnecting', (data) => {
            console.log(chalk.yellow(`🔄 Reconnecting... (${data.attempt}/${data.maxAttempts})`));
        });

        sseClient.on('reconnect_failed', () => {
            console.log(chalk.red('❌ Connection failed after maximum retry attempts'));
            console.log(chalk.blue('💡 Please check your connection and try again'));
        });

        sseClient.on('arbitrage_opportunity', (data) => {
            const { channel, data: opportunityData } = data;
            this.displayOpportunity(channel, opportunityData);
        });

        sseClient.on('error', (error) => {
            console.log(chalk.red('⚠️ Error:'), error.message);
        });
    }

    showInitialDisplay(channels) {
        // Clear the screen and show waiting state
        process.stdout.write('\x1b[2J\x1b[H');

        console.log(chalk.blue.bold('🤖 Arbitrage Bot Real-Time Tracker'));
        console.log(chalk.gray(`Connected at: ${new Date().toLocaleTimeString()}\n`));

        console.log(chalk.yellow('📡 Waiting for data from channels:'));
        channels.forEach(channel => {
            console.log(chalk.gray(`   • ${channel} - waiting for first update...`));
        });

        console.log('\n' + chalk.gray('Press Ctrl+C to stop tracking'));
    }

    displayOpportunity(channel, data) {
        // Store the latest data for this channel
        if (!this.channelData) {
            this.channelData = new Map();
        }

        this.channelData.set(channel, {
            ...data,
            lastUpdate: new Date()
        });

        // Update the display
        this.updateDisplay();
    }

    updateDisplay() {
        if (!this.channelData || this.channelData.size === 0) {
            return;
        }

        // Clear the screen and move cursor to top
        process.stdout.write('\x1b[2J\x1b[H');

        // Display header
        console.log(chalk.blue.bold('🤖 Arbitrage Bot Real-Time Tracker'));
        console.log(chalk.gray(`Last updated: ${new Date().toLocaleTimeString()}\n`));

        // Display table header
        const header = [
            'Channel'.padEnd(18),
            'Buy VWAP'.padEnd(12),
            'Sell VWAP'.padEnd(12),
            'Spread'.padEnd(10),
            'Volume'.padEnd(15),
            'Est. Profit'.padEnd(12),
            'Last Update'.padEnd(12)
        ].join(' | ');

        console.log(chalk.cyan.bold(header));
        console.log(chalk.gray('─'.repeat(header.length)));

        // Display data for each channel
        for (const [channel, data] of this.channelData) {
            const buyVWAP = data.buyVWAP ? `$${data.buyVWAP.toFixed(2)}` : 'N/A';
            const sellVWAP = data.sellVWAP ? `$${data.sellVWAP.toFixed(2)}` : 'N/A';
            const spread = data.spreadPercentage ? `${data.spreadPercentage.toFixed(2)}%` : 'N/A';
            const volume = data.maxVolume ? `$${data.maxVolume.toLocaleString()}` : 'N/A';
            const profit = data.estimatedProfitMaxVolume ? `$${data.estimatedProfitMaxVolume.toFixed(2)}` : 'N/A';
            const lastUpdate = data.lastUpdate ? data.lastUpdate.toLocaleTimeString() : 'N/A';

            // Color code based on spread percentage
            const spreadColor = 'white'

            const row = [
                chalk.white(channel.padEnd(18)),
                chalk.yellow(buyVWAP.padEnd(12)),
                chalk.yellow(sellVWAP.padEnd(12)),
                chalk[spreadColor](spread.padEnd(10)),
                chalk.white(volume.padEnd(15)),
                chalk[spreadColor](profit.padEnd(12)),
                chalk.gray(lastUpdate.padEnd(12))
            ].join(' | ');

            console.log(row);
        }


        // Display controls
        console.log('\n' + chalk.gray('Press Ctrl+C to stop tracking'));
    }

    async keepAlive() {
        return new Promise((resolve) => {
            // Handle graceful shutdown
            const cleanup = () => {
                console.log(chalk.yellow('\n\n👋 Shutting down tracker...'));
                sseClient.disconnect();
                console.log(chalk.green('✅ Goodbye!'));
                process.exit(0);
            };

            process.on('SIGINT', cleanup);
            process.on('SIGTERM', cleanup);
        });
    }
}

module.exports = new TrackCommand();
