const inquirer = require('inquirer');
const chalk = require('chalk');
const config = require('../lib/config');
const apiClient = require('../lib/api-client');
const { ErrorHandler, Validator, AuthenticationError, APIError } = require('../lib/errors');

class AuthCommands {
    async handler(argv) {
        const { action } = argv;

        try {
            switch (action) {
                case 'login':
                    await this.login();
                    break;
                case 'logout':
                    await this.logout();
                    break;
                case 'status':
                    await this.status();
                    break;
                default:
                    console.error(chalk.red('Unknown auth action:'), action);
                    process.exit(1);
            }
        } catch (error) {
            ErrorHandler.handle(error, 'auth');
        }
    }

    async login() {
        console.log(chalk.blue('🔐 Arbitrage Bot CLI Authentication\n'));

        // Check if already logged in
        if (config.isAuthenticated()) {
            const { userId } = config.getCredentials();
            console.log(chalk.yellow('⚠️  You are already logged in as:'), chalk.cyan(userId));

            const { continueLogin } = await inquirer.prompt([{
                type: 'confirm',
                name: 'continueLogin',
                message: 'Do you want to login with a different account?',
                default: false
            }]);

            if (!continueLogin) {
                console.log(chalk.green('✅ Authentication unchanged.'));
                return;
            }

            // Clear existing credentials
            config.clearCredentials();
        }

        // Step 1: Get Discord ID
        const { discordId } = await inquirer.prompt([{
            type: 'input',
            name: 'discordId',
            message: 'Please enter your Discord ID:',
            validate: (input) => {
                try {
                    Validator.validateDiscordId(input);
                    return true;
                } catch (error) {
                    return error.message;
                }
            }
        }]);

        console.log(chalk.blue('\n🔄 Checking user registration...'));

        let userId;

        try {
            // Step 2: Try to register the user
            const registerResponse = await apiClient.registerUser(discordId);
            userId = registerResponse.data.user_id;
            console.log(chalk.green('✅ User registered successfully!'));
            console.log(chalk.gray(`   User ID: ${userId}`));

        } catch (error) {
            if (error instanceof APIError && error.message.includes('already exists')) {
                // User already exists, need to get their User ID
                console.log(chalk.yellow('⚠️  This Discord ID is already registered.'));
                console.log(chalk.blue('📨 Sending User ID to your Discord...'));

                try {
                    await apiClient.forgotUserId(discordId);
                    console.log(chalk.green('✅ A message with your User ID has been sent to your Discord DMs.'));

                    const { userIdInput } = await inquirer.prompt([{
                        type: 'input',
                        name: 'userIdInput',
                        message: 'Please check your Discord DMs and enter your User ID here:',
                        validate: (input) => {
                            if (!input || input.trim().length === 0) {
                                return 'User ID is required';
                            }
                            return true;
                        }
                    }]);

                    userId = userIdInput.trim();

                } catch (forgotError) {
                    throw new APIError('Failed to send User ID to Discord. Please check your Discord ID and try again.');
                }
            } else {
                throw error;
            }
        }

        // Step 3: Create bearer token
        console.log(chalk.blue('\n🔑 Creating authentication token...'));

        try {
            const tokenResponse = await apiClient.createToken(userId, 'tracker-cli-token');
            const { token } = tokenResponse.data;

            // Step 4: Save credentials
            config.setCredentials(userId, token);

            console.log(chalk.green('\n✅ Authentication successful!'));
            console.log(chalk.gray(`   User ID: ${userId}`));
            console.log(chalk.gray(`   Token: ${token.substring(0, 20)}...`));
            console.log(chalk.gray(`   Config saved to: ${config.getConfigPath()}`));

            // Verify the token works
            console.log(chalk.blue('\n🔍 Verifying authentication...'));
            await apiClient.validateToken();
            console.log(chalk.green('✅ Token validated successfully!'));

        } catch (error) {
            // Clean up on token creation failure
            config.clearCredentials();

            if (error instanceof AuthenticationError) {
                throw new APIError('Failed to create authentication token. Please verify your User ID and try again.');
            }
            throw error;
        }
    }

    async logout() {
        console.log(chalk.blue('🔓 Logging out of Arbitrage Bot CLI\n'));

        if (!config.isAuthenticated()) {
            console.log(chalk.yellow('⚠️  You are not currently logged in.'));
            return;
        }

        const { userId } = config.getCredentials();

        const { confirmLogout } = await inquirer.prompt([{
            type: 'confirm',
            name: 'confirmLogout',
            message: `Are you sure you want to logout from account ${userId}?`,
            default: false
        }]);

        if (!confirmLogout) {
            console.log(chalk.gray('Logout cancelled.'));
            return;
        }

        // Clear local configuration
        config.clearCredentials();

        console.log(chalk.green('✅ You have been logged out successfully.'));
        console.log(chalk.gray('   All local credentials and settings have been cleared.'));
        console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to login again.'));
    }

    async status() {
        console.log(chalk.blue('📊 Authentication Status\n'));

        if (!config.isAuthenticated()) {
            console.log(chalk.red('❌ You are not authenticated.'));
            console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to authenticate.'));
            return;
        }

        const { userId, bearerToken } = config.getCredentials();
        const allConfig = config.getAllConfig();

        console.log(chalk.green('✅ You are authenticated'));
        console.log(chalk.gray(`   User ID: ${userId}`));
        console.log(chalk.gray(`   Token: ${bearerToken.substring(0, 20)}...`));
        console.log(chalk.gray(`   Config file: ${config.getConfigPath()}`));
        console.log(chalk.gray(`   Last updated: ${allConfig.lastUpdated}`));

        // Validate token with API
        console.log(chalk.blue('\n🔍 Validating token with server...'));

        try {
            const validation = await apiClient.validateToken();

            if (validation.valid) {
                console.log(chalk.green('✅ Token is valid and active'));

                const user = validation.user;
                console.log(chalk.gray(`   Server user ID: ${user.user_id}`));
                console.log(chalk.gray(`   Discord ID: ${user.discord_id}`));
                console.log(chalk.gray(`   Account created: ${user.created_at}`));

                // Show subscribed channels
                const channels = config.getChannels();
                if (channels.length > 0) {
                    console.log(chalk.blue('\n📡 Subscribed channels:'));
                    channels.forEach(channel => {
                        console.log(chalk.gray(`   • ${channel}`));
                    });
                } else {
                    console.log(chalk.yellow('\n⚠️  No channels subscribed'));
                    console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli track'), chalk.blue('and press'), chalk.cyan('s'), chalk.blue('to subscribe to channels.'));
                }

            } else {
                console.log(chalk.red('❌ Token validation failed'));
                console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
            }

        } catch (error) {
            console.log(chalk.red('❌ Token validation failed'));
            console.log(chalk.gray(`   Error: ${error.message}`));
            console.log(chalk.blue('💡 Run'), chalk.cyan('tracker-cli auth login'), chalk.blue('to re-authenticate.'));
        }
    }
}

// Export the handler function
module.exports = new AuthCommands();
