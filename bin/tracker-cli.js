#!/usr/bin/env node

const yargs = require('yargs');
const { hideBin } = require('yargs/helpers');
const chalk = require('chalk');

// Import command modules
const authCommands = require('../src/commands/auth');
const alertsCommands = require('../src/commands/alerts');
const channelsCommands = require('../src/commands/channels');
const trackCommand = require('../src/commands/track');

// Main CLI setup
yargs(hideBin(process.argv))
    .scriptName('tracker-cli')
    .usage('$0 <command> [options]')
    .version('1.0.0')
    .alias('v', 'version')
    .alias('h', 'help')

    // Authentication commands
    .command('auth <action>', 'Manage authentication', (yargs) => {
        return yargs
            .positional('action', {
                describe: 'Authentication action',
                choices: ['login', 'logout', 'status'],
                demandOption: true
            });
    }, authCommands.handler.bind(authCommands))

    // Alerts management commands
    .command('alerts [action] [alertId]', 'Manage arbitrage alerts', (yargs) => {
        return yargs
            .positional('action', {
                describe: 'Alert action',
                choices: ['list', 'create', 'update', 'delete'],
                default: 'list'
            })
            .positional('alertId', {
                describe: 'Alert ID (required for update/delete)',
                type: 'number'
            });
    }, alertsCommands.handler.bind(alertsCommands))

    // Channels management commands
    .command('channels [action]', 'Manage channel subscriptions', (yargs) => {
        return yargs
            .positional('action', {
                describe: 'Channel action',
                choices: ['list', 'available', 'subscribe', 'unsubscribe', 'clear'],
                default: 'list'
            });
    }, channelsCommands.handler.bind(channelsCommands))

    // Real-time tracking command
    .command('track', 'Launch real-time arbitrage tracking interface', {}, trackCommand.handler.bind(trackCommand))

    // Default command and help
    .demandCommand(1, chalk.red('You must specify a command. Use --help for available commands.'))
    .help()
    .wrap(yargs.terminalWidth())
    .epilogue('For more information, visit: https://github.com/your-org/arbitrage-bot')
    .fail((msg, err, yargs) => {
        if (err) {
            console.error(chalk.red('Error:'), err.message);
        } else {
            console.error(chalk.red('Error:'), msg);
            console.log('\n' + yargs.help());
        }
        process.exit(1);
    })
    .parse();
