const React = require('react');
const { Box, Text } = require('ink');

const Header = ({ userId, connectionStatus, subscribedChannels = [] }) => {
    const getConnectionStatusColor = () => {
        switch (connectionStatus) {
            case 'connected':
                return 'green';
            case 'connecting':
                return 'yellow';
            case 'disconnected':
                return 'red';
            case 'reconnecting':
                return 'yellow';
            default:
                return 'gray';
        }
    };

    const getConnectionStatusText = () => {
        switch (connectionStatus) {
            case 'connected':
                return '🟢 Connected';
            case 'connecting':
                return '🟡 Connecting...';
            case 'disconnected':
                return '🔴 Disconnected';
            case 'reconnecting':
                return '🟡 Reconnecting...';
            default:
                return '⚪ Unknown';
        }
    };

    return React.createElement(Box, {
        flexDirection: "column",
        borderStyle: "round",
        borderColor: "blue",
        paddingX: 1
    }, [
        // Title and User Info
        React.createElement(Box, {
            key: "title",
            justifyContent: "space-between"
        }, [
            React.createElement(Text, {
                key: "title-text",
                bold: true,
                color: "blue"
            }, "🤖 Arbitrage Bot Tracker"),
            React.createElement(Text, {
                key: "user-text",
                color: "gray"
            }, `User: ${userId || 'Unknown'}`)
        ]),

        // Connection Status and Channel Count
        React.createElement(Box, {
            key: "status",
            justifyContent: "space-between",
            marginTop: 0
        }, [
            React.createElement(Text, {
                key: "connection-status",
                color: getConnectionStatusColor()
            }, getConnectionStatusText()),
            React.createElement(Text, {
                key: "channel-count",
                color: "gray"
            }, `Channels: ${subscribedChannels.length}`)
        ]),

        // Keybindings
        React.createElement(Box, {
            key: "keybindings",
            marginTop: 1
        }, React.createElement(Text, {
            color: "cyan"
        }, "[s] Subscribe | [u] Unsubscribe | [a] View Alerts | [r] Reconnect | [q] Quit"))
    ]);
};

module.exports = Header;
