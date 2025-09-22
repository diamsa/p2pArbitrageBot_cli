const chalk = require('chalk');

/**
 * Base error class for API-related errors
 */
class APIError extends Error {
    constructor(message, statusCode = null) {
        super(message);
        this.name = 'APIError';
        this.statusCode = statusCode;
    }
}

/**
 * Authentication-specific error
 */
class AuthenticationError extends APIError {
    constructor(message = 'Authentication failed') {
        super(message, 401);
        this.name = 'AuthenticationError';
    }
}

/**
 * Network connectivity error
 */
class NetworkError extends APIError {
    constructor(message = 'Network error') {
        super(message);
        this.name = 'NetworkError';
    }
}

/**
 * Configuration-related error
 */
class ConfigError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ConfigError';
    }
}

/**
 * Validation error for user input
 */
class ValidationError extends Error {
    constructor(message, field = null) {
        super(message);
        this.name = 'ValidationError';
        this.field = field;
    }
}

/**
 * SSE connection error
 */
class SSEError extends Error {
    constructor(message) {
        super(message);
        this.name = 'SSEError';
    }
}

/**
 * Error handler utility functions
 */
class ErrorHandler {
    /**
     * Display error message to user with appropriate formatting
     */
    static display(error, context = '') {
        const prefix = context ? `[${context.toUpperCase()}] ` : '';

        if (error instanceof AuthenticationError) {
            console.error(chalk.red(`${prefix}Authentication Error:`), error.message);
            console.error(chalk.yellow('💡 Hint: Run'), chalk.cyan('tracker-cli auth login'), chalk.yellow('to authenticate.'));
        } else if (error instanceof NetworkError) {
            console.error(chalk.red(`${prefix}Network Error:`), error.message);
            console.error(chalk.yellow('💡 Hint: Check your internet connection and API server status.'));
        } else if (error instanceof ValidationError) {
            console.error(chalk.red(`${prefix}Validation Error:`), error.message);
            if (error.field) {
                console.error(chalk.yellow(`💡 Field: ${error.field}`));
            }
        } else if (error instanceof ConfigError) {
            console.error(chalk.red(`${prefix}Configuration Error:`), error.message);
            console.error(chalk.yellow('💡 Hint: Try running'), chalk.cyan('tracker-cli auth logout'), chalk.yellow('and'), chalk.cyan('tracker-cli auth login'), chalk.yellow('again.'));
        } else if (error instanceof SSEError) {
            console.error(chalk.red(`${prefix}Connection Error:`), error.message);
            console.error(chalk.yellow('💡 Hint: Press'), chalk.cyan('r'), chalk.yellow('to reconnect or'), chalk.cyan('q'), chalk.yellow('to quit.'));
        } else if (error instanceof APIError) {
            console.error(chalk.red(`${prefix}API Error:`), error.message);
            if (error.statusCode) {
                console.error(chalk.gray(`Status Code: ${error.statusCode}`));
            }
        } else {
            console.error(chalk.red(`${prefix}Unexpected Error:`), error.message);
            if (process.env.NODE_ENV === 'development') {
                console.error(chalk.gray(error.stack));
            }
        }
    }

    /**
     * Handle errors gracefully and exit if necessary
     */
    static handle(error, context = '', shouldExit = true) {
        this.display(error, context);

        if (shouldExit) {
            process.exit(1);
        }
    }

    /**
     * Wrap async functions with error handling
     */
    static async wrap(fn, context = '') {
        try {
            return await fn();
        } catch (error) {
            this.handle(error, context);
        }
    }

    /**
     * Create user-friendly error messages for common API errors
     */
    static createUserFriendlyMessage(error) {
        if (error.response?.status === 409) {
            return 'This resource already exists. Please use a different value.';
        }

        if (error.response?.status === 404) {
            return 'The requested resource was not found.';
        }

        if (error.response?.status === 429) {
            return 'Too many requests. Please wait a moment and try again.';
        }

        if (error.response?.status >= 500) {
            return 'Server error. Please try again later.';
        }

        return error.message || 'An unexpected error occurred.';
    }
}

/**
 * Input validation utilities
 */
class Validator {
    /**
     * Validate Discord ID format (17-19 digits)
     */
    static validateDiscordId(discordId) {
        if (!discordId || typeof discordId !== 'string') {
            throw new ValidationError('Discord ID is required', 'discord_id');
        }

        if (!/^\d{17,19}$/.test(discordId)) {
            throw new ValidationError('Discord ID must be 17-19 digits', 'discord_id');
        }

        return true;
    }

    /**
     * Validate spread percentage
     */
    static validateSpreadPercentage(spread) {
        const num = parseFloat(spread);

        if (isNaN(num)) {
            throw new ValidationError('Spread percentage must be a number', 'min_spread_percentage');
        }

        if (num < 0 || num > 100) {
            throw new ValidationError('Spread percentage must be between 0 and 100', 'min_spread_percentage');
        }

        return num;
    }

    /**
     * Validate volume
     */
    static validateVolume(volume) {
        const num = parseFloat(volume);

        if (isNaN(num)) {
            throw new ValidationError('Volume must be a number', 'min_volume');
        }

        if (num <= 0) {
            throw new ValidationError('Volume must be greater than 0', 'min_volume');
        }

        return num;
    }

    /**
     * Validate frequency type
     */
    static validateFrequencyType(frequency) {
        const validFrequencies = ['once', '5min', '10min', '15min'];

        if (!validFrequencies.includes(frequency)) {
            throw new ValidationError(
                `Frequency must be one of: ${validFrequencies.join(', ')}`,
                'frequency_type'
            );
        }

        return frequency;
    }

    /**
     * Validate alert ID
     */
    static validateAlertId(alertId) {
        const num = parseInt(alertId);

        if (isNaN(num) || num <= 0) {
            throw new ValidationError('Alert ID must be a positive number', 'alert_id');
        }

        return num;
    }
}

module.exports = {
    APIError,
    AuthenticationError,
    NetworkError,
    ConfigError,
    ValidationError,
    SSEError,
    ErrorHandler,
    Validator
};
