const inquirer = require('inquirer');
const chalk = require('chalk');
const config = require('../lib/config');
const apiClient = require('../lib/api-client');
const { ErrorHandler, AuthenticationError } = require('../lib/errors');

class ChannelsCommands {
    async handler(argv) {
        const { action } = argv;

        // Check authentication first
        if (!config.isAuthenticated()) {
            console.error(chalk.red('❌ Authentication required.'));
            console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to authenticate.'));
            process.exit(1);
        }

        try {
            switch (action) {
                case 'list':
                    await this.list();
                    break;
                case 'available':
                    await this.available();
                    break;
                case 'subscribe':
                    await this.subscribe();
                    break;
                case 'unsubscribe':
                    await this.unsubscribe();
                    break;
                case 'clear':
                    await this.clear();
                    break;
                default:
                    console.error(chalk.red('Unknown channels action:'), action);
                    process.exit(1);
            }
        } catch (error) {
            ErrorHandler.handle(error, 'channels');
        }
    }

    async list() {
        console.log(chalk.blue('📡 Your Subscribed Channels\n'));

        const channels = config.getChannels();

        if (channels.length === 0) {
            console.log(chalk.yellow('⚠️  You are not subscribed to any channels.'));
            console.log(chalk.blue('💡 Use'), chalk.cyan('tracker-cli channels subscribe'), chalk.blue('to add channels.'));
            return;
        }

        console.log(chalk.green(`✅ Subscribed to ${channels.length} channel${channels.length > 1 ? 's' : ''}:\n`));

        try {
            // Validate channels to show their status
            const validation = await apiClient.validateChannels(channels);
            const { validChannels, invalidChannels } = validation;

            validChannels.forEach((channel, index) => {
                console.log(chalk.green(`${(index + 1).toString().padStart(2)}. ${channel} ✅`));
            });

            if (invalidChannels.length > 0) {
                console.log(chalk.red('\n❌ Invalid/Inactive channels:'));
                invalidChannels.forEach((channel, index) => {
                    console.log(chalk.red(`${(index + 1).toString().padStart(2)}. ${channel} ❌`));
                });

                console.log(chalk.yellow('\n⚠️  Some channels are invalid and will be ignored during tracking.'));
                console.log(chalk.blue('💡 Use'), chalk.cyan('tracker-cli channels unsubscribe'), chalk.blue('to remove them.'));
            }

        } catch (error) {
            // If validation fails, just show the local list
            channels.forEach((channel, index) => {
                console.log(chalk.gray(`${(index + 1).toString().padStart(2)}. ${channel} (status unknown)`));
            });
            console.log(chalk.yellow('\n⚠️  Could not validate channel status with server.'));
        }

        console.log(chalk.blue('\n📊 Channel Actions:'));
        console.log(`  Subscribe to more: ${chalk.cyan('tracker-cli channels subscribe')}`);
        console.log(`  Unsubscribe: ${chalk.cyan('tracker-cli channels unsubscribe')}`);
        console.log(`  Clear all: ${chalk.cyan('tracker-cli channels clear')}`);
    }

    async available() {
        console.log(chalk.blue('📡 Available Trading Channels\n'));

        try {
            console.log(chalk.blue('🔄 Fetching available channels...'));
            const response = await apiClient.getAvailableChannels();
            const { channels } = response.data;

            if (channels.length === 0) {
                console.log(chalk.yellow('⚠️  No channels are currently available.'));
                console.log(chalk.blue('💡 Please try again later or contact support.'));
                return;
            }

            const subscribedChannels = config.getChannels();

            console.log(chalk.green(`✅ Found ${channels.length} available channel${channels.length > 1 ? 's' : ''}:\n`));

            channels.forEach((channel, index) => {
                const isSubscribed = subscribedChannels.includes(channel.channelId);
                const isActive = channel.status === 'running';
                const statusIcon = isActive ? '🟢' : '🔴';
                const subscribeIcon = isSubscribed ? '✅ Subscribed' : '➕ Available';
                const statusColor = isSubscribed ? 'green' : isActive ? 'white' : 'gray';
                const displayName = channel.name || `${channel.fiat} ${channel.paymentMethod}`;

                console.log(chalk[statusColor](
                    `${(index + 1).toString().padStart(2)}. ${statusIcon} ${displayName} (${channel.channelId}) - ${subscribeIcon}`
                ));
            });

            console.log(chalk.blue('\n📊 Next Steps:'));
            console.log(`  Subscribe to channels: ${chalk.cyan('tracker-cli channels subscribe')}`);
            console.log(`  View your subscriptions: ${chalk.cyan('tracker-cli channels list')}`);

        } catch (error) {
            if (error instanceof AuthenticationError) {
                console.error(chalk.red('❌ Authentication failed. Please login again.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            } else {
                throw error;
            }
        }
    }

    async subscribe() {
        console.log(chalk.blue('📡 Subscribe to Channels\n'));

        try {
            // Get available channels
            console.log(chalk.blue('🔄 Fetching available channels...'));
            const response = await apiClient.getAvailableChannels();
            const { channels: availableChannels } = response.data;

            if (availableChannels.length === 0) {
                console.log(chalk.yellow('⚠️  No channels are currently available.'));
                return;
            }

            const subscribedChannels = config.getChannels();

            // Filter out already subscribed channels (allow inactive channels with warning)
            const unsubscribedChannels = availableChannels.filter(
                channel => !subscribedChannels.includes(channel.channelId)
            );

            if (unsubscribedChannels.length === 0) {
                console.log(chalk.yellow('⚠️  You are already subscribed to all available active channels.'));
                console.log(chalk.blue('💡 Use'), chalk.cyan('tracker-cli channels available'), chalk.blue('to see all channels.'));
                return;
            }

            // Interactive channel selection
            const { selectedChannels } = await inquirer.prompt([{
                type: 'checkbox',
                name: 'selectedChannels',
                message: 'Select channels to subscribe to:',
                choices: unsubscribedChannels.map(channel => {
                    const displayName = channel.name || `${channel.fiat} ${channel.paymentMethod}`;
                    const isActive = channel.status === 'running';
                    const statusIcon = isActive ? '🟢' : '🔴 (inactive)';
                    return {
                        name: `${statusIcon} ${displayName} (${channel.channelId})`,
                        value: channel.channelId,
                        checked: false
                    };
                }),
                validate: (choices) => {
                    if (choices.length === 0) {
                        return 'Please select at least one channel.';
                    }
                    return true;
                }
            }]);

            // Confirm subscription
            console.log(chalk.blue('\n📝 Selected channels:'));
            selectedChannels.forEach(channelId => {
                const channel = unsubscribedChannels.find(c => c.channelId === channelId);
                const displayName = channel.name || `${channel.fiat} ${channel.paymentMethod}`;
                const isActive = channel.status === 'running';
                const statusText = isActive ? '' : chalk.yellow(' (inactive)');
                console.log(chalk.white(`  • ${displayName} (${channelId})${statusText}`));
            });

            const { confirm } = await inquirer.prompt([{
                type: 'confirm',
                name: 'confirm',
                message: `Subscribe to ${selectedChannels.length} channel${selectedChannels.length > 1 ? 's' : ''}?`,
                default: true
            }]);

            if (!confirm) {
                console.log(chalk.gray('Subscription cancelled.'));
                return;
            }

            // Add channels to config
            selectedChannels.forEach(channelId => {
                config.addChannel(channelId);
            });

            console.log(chalk.green(`\n✅ Successfully subscribed to ${selectedChannels.length} channel${selectedChannels.length > 1 ? 's' : ''}!`));
            console.log(chalk.blue('💡 Use'), chalk.cyan('tracker-cli track'), chalk.blue('to start monitoring these channels.'));

        } catch (error) {
            if (error instanceof AuthenticationError) {
                console.error(chalk.red('❌ Authentication failed. Please login again.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            } else {
                throw error;
            }
        }
    }

    async unsubscribe() {
        console.log(chalk.yellow('📡 Unsubscribe from Channels\n'));

        const subscribedChannels = config.getChannels();

        if (subscribedChannels.length === 0) {
            console.log(chalk.yellow('⚠️  You are not subscribed to any channels.'));
            console.log(chalk.blue('💡 Use'), chalk.cyan('tracker-cli channels subscribe'), chalk.blue('to add channels.'));
            return;
        }

        // Interactive channel selection for removal
        const { selectedChannels } = await inquirer.prompt([{
            type: 'checkbox',
            name: 'selectedChannels',
            message: 'Select channels to unsubscribe from:',
            choices: subscribedChannels.map(channelId => ({
                name: channelId,
                value: channelId,
                checked: false
            })),
            validate: (choices) => {
                if (choices.length === 0) {
                    return 'Please select at least one channel.';
                }
                return true;
            }
        }]);

        // Confirm unsubscription
        console.log(chalk.yellow('\n📝 Channels to unsubscribe:'));
        selectedChannels.forEach(channelId => {
            console.log(chalk.white(`  • ${channelId}`));
        });

        const { confirm } = await inquirer.prompt([{
            type: 'confirm',
            name: 'confirm',
            message: `Unsubscribe from ${selectedChannels.length} channel${selectedChannels.length > 1 ? 's' : ''}?`,
            default: false
        }]);

        if (!confirm) {
            console.log(chalk.gray('Unsubscription cancelled.'));
            return;
        }

        // Remove channels from config
        selectedChannels.forEach(channelId => {
            config.removeChannel(channelId);
        });

        console.log(chalk.green(`\n✅ Successfully unsubscribed from ${selectedChannels.length} channel${selectedChannels.length > 1 ? 's' : ''}!`));

        const remainingChannels = config.getChannels();
        if (remainingChannels.length > 0) {
            console.log(chalk.blue(`💡 You are still subscribed to ${remainingChannels.length} channel${remainingChannels.length > 1 ? 's' : ''}.`));
        } else {
            console.log(chalk.blue('💡 You are no longer subscribed to any channels.'));
        }
    }

    async clear() {
        console.log(chalk.red('🗑️  Clear All Channel Subscriptions\n'));

        const subscribedChannels = config.getChannels();

        if (subscribedChannels.length === 0) {
            console.log(chalk.yellow('⚠️  You are not subscribed to any channels.'));
            return;
        }

        console.log(chalk.yellow(`⚠️  This will remove all ${subscribedChannels.length} channel subscription${subscribedChannels.length > 1 ? 's' : ''}:`));
        subscribedChannels.forEach(channelId => {
            console.log(chalk.gray(`  • ${channelId}`));
        });

        const { confirm } = await inquirer.prompt([{
            type: 'confirm',
            name: 'confirm',
            message: chalk.red('Are you sure you want to clear ALL channel subscriptions?'),
            default: false
        }]);

        if (!confirm) {
            console.log(chalk.gray('Clear operation cancelled.'));
            return;
        }

        // Clear all channels
        config.setChannels([]);

        console.log(chalk.green('\n✅ All channel subscriptions have been cleared.'));
        console.log(chalk.blue('💡 Use'), chalk.cyan('tracker-cli channels subscribe'), chalk.blue('to add new channels.'));
    }
}

module.exports = new ChannelsCommands();
