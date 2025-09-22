const inquirer = require('inquirer');
const chalk = require('chalk');
const config = require('../lib/config');
const apiClient = require('../lib/api-client');
const { ErrorHandler, Validator, AuthenticationError } = require('../lib/errors');

class AlertsCommands {
    async handler(argv) {
        const { action, alertId } = argv;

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
                case 'create':
                    await this.create();
                    break;
                case 'update':
                    if (!alertId) {
                        console.error(chalk.red('❌ Alert ID is required for update operation.'));
                        console.log(chalk.blue('💡 Usage:'), chalk.cyan('tracker-cli alerts update <alertId>'));
                        process.exit(1);
                    }
                    await this.update(alertId);
                    break;
                case 'delete':
                    if (!alertId) {
                        console.error(chalk.red('❌ Alert ID is required for delete operation.'));
                        console.log(chalk.blue('💡 Usage:'), chalk.cyan('tracker-cli alerts delete <alertId>'));
                        process.exit(1);
                    }
                    await this.delete(alertId);
                    break;
                default:
                    console.error(chalk.red('Unknown alerts action:'), action);
                    process.exit(1);
            }
        } catch (error) {
            ErrorHandler.handle(error, 'alerts');
        }
    }

    async list() {
        console.log(chalk.blue('📋 Your Arbitrage Alerts\n'));

        const { userId } = config.getCredentials();

        try {
            const response = await apiClient.getUserAlerts(userId);
            const { alerts, count } = response.data;

            if (count === 0) {
                console.log(chalk.yellow('⚠️  You have no alerts configured.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli alerts create'), chalk.blue('to create your first alert.'));
                return;
            }

            console.log(chalk.green(`✅ Found ${count} alert${count > 1 ? 's' : ''}\n`));

            // Display alerts in a formatted table
            alerts.forEach((alert, index) => {
                const status = alert.is_active ? chalk.green('Active') : chalk.red('Inactive');
                const lastNotification = alert.last_notification_sent
                    ? new Date(alert.last_notification_sent).toLocaleString()
                    : chalk.gray('Never');

                console.log(chalk.cyan(`Alert #${alert.id}`));
                console.log(`  Channel: ${chalk.white(alert.channel_id)}`);
                console.log(`  Min Spread: ${chalk.white(alert.min_spread_percentage + '%')}`);
                console.log(`  Min Volume: ${chalk.white('$' + alert.min_volume.toLocaleString())}`);
                console.log(`  Frequency: ${chalk.white(alert.frequency_type)}`);
                console.log(`  Status: ${status}`);
                console.log(`  Last Alert: ${lastNotification}`);
                console.log(`  Created: ${chalk.gray(new Date(alert.created_at).toLocaleString())}`);

                if (index < alerts.length - 1) {
                    console.log(''); // Add spacing between alerts
                }
            });

            // Show summary statistics
            console.log(chalk.blue('\n📊 Summary:'));
            const activeCount = alerts.filter(a => a.is_active).length;
            console.log(`  Active alerts: ${chalk.green(activeCount)}`);
            console.log(`  Inactive alerts: ${chalk.red(count - activeCount)}`);

            const totalNotifications = alerts.reduce((sum, alert) => {
                return sum + (alert.last_notification_sent ? 1 : 0);
            }, 0);
            console.log(`  Total notifications sent: ${chalk.white(totalNotifications)}`);

        } catch (error) {
            if (error instanceof AuthenticationError) {
                console.error(chalk.red('❌ Authentication failed. Please login again.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            } else {
                throw error;
            }
        }
    }

    async create() {
        console.log(chalk.blue('🔔 Create New Alert\n'));

        const { userId } = config.getCredentials();

        try {
            // Get available channels
            console.log(chalk.blue('📡 Fetching available channels...'));
            const channelsResponse = await apiClient.getAvailableChannels();
            const { channels } = channelsResponse.data;

            if (channels.length === 0) {
                console.error(chalk.red('❌ No channels available. Please try again later.'));
                return;
            }

            // Interactive prompts for alert configuration
            const answers = await inquirer.prompt([
                {
                    type: 'list',
                    name: 'channelId',
                    message: 'Select a trading channel:',
                    choices: channels.map(channel => {
                        const displayName = channel.name || `${channel.fiat} ${channel.paymentMethod}`;
                        const isActive = channel.status === 'running';
                        const statusIcon = isActive ? '🟢' : '🔴';
                        return {
                            name: `${statusIcon} ${displayName} (${channel.channelId})`,
                            value: channel.channelId,
                            disabled: !isActive ? 'Channel inactive' : false
                        };
                    })
                },
                {
                    type: 'input',
                    name: 'minSpreadPercentage',
                    message: 'Enter minimum spread percentage (e.g., 2.5):',
                    validate: (input) => {
                        try {
                            Validator.validateSpreadPercentage(input);
                            return true;
                        } catch (error) {
                            return error.message;
                        }
                    },
                    filter: (input) => parseFloat(input)
                },
                {
                    type: 'input',
                    name: 'minVolume',
                    message: 'Enter minimum volume in USD (e.g., 1000):',
                    validate: (input) => {
                        try {
                            Validator.validateVolume(input);
                            return true;
                        } catch (error) {
                            return error.message;
                        }
                    },
                    filter: (input) => parseFloat(input)
                },
                {
                    type: 'list',
                    name: 'frequencyType',
                    message: 'Select alert frequency:',
                    choices: [
                        { name: 'Once (single notification)', value: 'once' },
                        { name: 'Every 5 minutes', value: '5min' },
                        { name: 'Every 10 minutes', value: '10min' },
                        { name: 'Every 15 minutes', value: '15min' }
                    ]
                }
            ]);

            // Confirmation
            console.log(chalk.blue('\n📝 Alert Configuration:'));
            console.log(`  Channel: ${chalk.white(answers.channelId)}`);
            console.log(`  Min Spread: ${chalk.white(answers.minSpreadPercentage + '%')}`);
            console.log(`  Min Volume: ${chalk.white('$' + answers.minVolume.toLocaleString())}`);
            console.log(`  Frequency: ${chalk.white(answers.frequencyType)}`);

            const { confirm } = await inquirer.prompt([{
                type: 'confirm',
                name: 'confirm',
                message: 'Create this alert?',
                default: true
            }]);

            if (!confirm) {
                console.log(chalk.gray('Alert creation cancelled.'));
                return;
            }

            // Create the alert
            console.log(chalk.blue('\n🔄 Creating alert...'));

            const response = await apiClient.createAlert(
                userId,
                answers.channelId,
                answers.minSpreadPercentage,
                answers.minVolume,
                answers.frequencyType
            );

            const { alert } = response.data;

            console.log(chalk.green('\n✅ Alert created successfully!'));
            console.log(chalk.gray(`   Alert ID: ${alert.id}`));
            console.log(chalk.gray(`   Status: Active`));
            console.log(chalk.blue('💡 You will receive Discord notifications when this alert triggers.'));

        } catch (error) {
            if (error instanceof AuthenticationError) {
                console.error(chalk.red('❌ Authentication failed. Please login again.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            } else {
                throw error;
            }
        }
    }

    async update(alertId) {
        console.log(chalk.blue(`🔄 Update Alert #${alertId}\n`));

        const { userId } = config.getCredentials();

        try {
            // Validate alert ID
            const validAlertId = Validator.validateAlertId(alertId);

            // Get current alert details
            console.log(chalk.blue('📋 Fetching current alert details...'));
            const alertsResponse = await apiClient.getUserAlerts(userId);
            const currentAlert = alertsResponse.data.alerts.find(a => a.id === validAlertId);

            if (!currentAlert) {
                console.error(chalk.red(`❌ Alert #${validAlertId} not found or doesn't belong to you.`));
                return;
            }

            console.log(chalk.green('✅ Current alert configuration:'));
            console.log(`  Channel: ${chalk.white(currentAlert.channel_id)}`);
            console.log(`  Min Spread: ${chalk.white(currentAlert.min_spread_percentage + '%')}`);
            console.log(`  Min Volume: ${chalk.white('$' + currentAlert.min_volume.toLocaleString())}`);
            console.log(`  Frequency: ${chalk.white(currentAlert.frequency_type)}`);
            console.log(`  Status: ${currentAlert.is_active ? chalk.green('Active') : chalk.red('Inactive')}`);

            // Get available channels
            console.log(chalk.blue('\n📡 Fetching available channels...'));
            const channelsResponse = await apiClient.getAvailableChannels();
            const { channels } = channelsResponse.data;

            // Interactive prompts for updates
            const answers = await inquirer.prompt([
                {
                    type: 'list',
                    name: 'channelId',
                    message: 'Select a trading channel:',
                    default: currentAlert.channel_id,
                    choices: channels.map(channel => {
                        const displayName = channel.name || `${channel.fiat} ${channel.paymentMethod}`;
                        const isActive = channel.status === 'running';
                        const statusIcon = isActive ? '🟢' : '🔴';
                        return {
                            name: `${statusIcon} ${displayName} (${channel.channelId})`,
                            value: channel.channelId,
                            disabled: !isActive ? 'Channel inactive' : false
                        };
                    })
                },
                {
                    type: 'input',
                    name: 'minSpreadPercentage',
                    message: 'Enter minimum spread percentage:',
                    default: currentAlert.min_spread_percentage.toString(),
                    validate: (input) => {
                        try {
                            Validator.validateSpreadPercentage(input);
                            return true;
                        } catch (error) {
                            return error.message;
                        }
                    },
                    filter: (input) => parseFloat(input)
                },
                {
                    type: 'input',
                    name: 'minVolume',
                    message: 'Enter minimum volume in USD:',
                    default: currentAlert.min_volume.toString(),
                    validate: (input) => {
                        try {
                            Validator.validateVolume(input);
                            return true;
                        } catch (error) {
                            return error.message;
                        }
                    },
                    filter: (input) => parseFloat(input)
                },
                {
                    type: 'list',
                    name: 'frequencyType',
                    message: 'Select alert frequency:',
                    default: currentAlert.frequency_type,
                    choices: [
                        { name: 'Once (single notification)', value: 'once' },
                        { name: 'Every 5 minutes', value: '5min' },
                        { name: 'Every 10 minutes', value: '10min' },
                        { name: 'Every 15 minutes', value: '15min' }
                    ]
                }
            ]);

            // Show changes
            console.log(chalk.blue('\n📝 Updated Configuration:'));
            console.log(`  Channel: ${chalk.white(answers.channelId)}`);
            console.log(`  Min Spread: ${chalk.white(answers.minSpreadPercentage + '%')}`);
            console.log(`  Min Volume: ${chalk.white('$' + answers.minVolume.toLocaleString())}`);
            console.log(`  Frequency: ${chalk.white(answers.frequencyType)}`);

            const { confirm } = await inquirer.prompt([{
                type: 'confirm',
                name: 'confirm',
                message: 'Save these changes?',
                default: true
            }]);

            if (!confirm) {
                console.log(chalk.gray('Update cancelled.'));
                return;
            }

            // Update the alert
            console.log(chalk.blue('\n🔄 Updating alert...'));

            await apiClient.updateAlert(
                validAlertId,
                userId,
                answers.channelId,
                answers.minSpreadPercentage,
                answers.minVolume,
                answers.frequencyType
            );

            console.log(chalk.green('\n✅ Alert updated successfully!'));

        } catch (error) {
            if (error instanceof AuthenticationError) {
                console.error(chalk.red('❌ Authentication failed. Please login again.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            } else {
                throw error;
            }
        }
    }

    async delete(alertId) {
        console.log(chalk.red(`🗑️  Delete Alert #${alertId}\n`));

        const { userId } = config.getCredentials();

        try {
            // Validate alert ID
            const validAlertId = Validator.validateAlertId(alertId);

            // Get current alert details for confirmation
            console.log(chalk.blue('📋 Fetching alert details...'));
            const alertsResponse = await apiClient.getUserAlerts(userId);
            const currentAlert = alertsResponse.data.alerts.find(a => a.id === validAlertId);

            if (!currentAlert) {
                console.error(chalk.red(`❌ Alert #${validAlertId} not found or doesn't belong to you.`));
                return;
            }

            console.log(chalk.yellow('⚠️  Alert to be deleted:'));
            console.log(`  Channel: ${chalk.white(currentAlert.channel_id)}`);
            console.log(`  Min Spread: ${chalk.white(currentAlert.min_spread_percentage + '%')}`);
            console.log(`  Min Volume: ${chalk.white('$' + currentAlert.min_volume.toLocaleString())}`);
            console.log(`  Frequency: ${chalk.white(currentAlert.frequency_type)}`);

            const { confirm } = await inquirer.prompt([{
                type: 'confirm',
                name: 'confirm',
                message: chalk.red(`Are you sure you want to delete alert #${validAlertId}?`),
                default: false
            }]);

            if (!confirm) {
                console.log(chalk.gray('Delete cancelled.'));
                return;
            }

            // Delete the alert
            console.log(chalk.blue('\n🔄 Deleting alert...'));

            await apiClient.deleteAlert(validAlertId, userId);

            console.log(chalk.green('\n✅ Alert deleted successfully!'));
            console.log(chalk.gray('   You will no longer receive notifications for this alert.'));

        } catch (error) {
            if (error instanceof AuthenticationError) {
                console.error(chalk.red('❌ Authentication failed. Please login again.'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            } else {
                throw error;
            }
        }
    }
}

// Export the handler function
module.exports = new AlertsCommands();
