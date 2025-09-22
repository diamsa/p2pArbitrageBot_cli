const React = require('react');
const { Box, Text } = require('ink');

const StatusBar = ({
    status,
    message,
    lastUpdate,
    reconnectAttempts,
    maxReconnectAttempts,
    channelCount = 0
}) => {
    const getStatusColor = () => {
        switch (status) {
            case 'connected':
                return 'green';
            case 'connecting':
            case 'reconnecting':
                return 'yellow';
            case 'disconnected':
            case 'error':
                return 'red';
            case 'warning':
                return 'yellow';
            default:
                return 'gray';
        }
    };

    const getStatusIcon = () => {
        switch (status) {
            case 'connected':
                return '✅';
            case 'connecting':
                return '🔄';
            case 'reconnecting':
                return '🔄';
            case 'disconnected':
                return '❌';
            case 'error':
                return '⚠️';
            case 'warning':
                return '⚠️';
            default:
                return 'ℹ️';
        }
    };

    const formatLastUpdate = () => {
        if (!lastUpdate) return '';
        const date = new Date(lastUpdate);
        return date.toLocaleTimeString();
    };

    const getReconnectInfo = () => {
        if (status === 'reconnecting' && reconnectAttempts > 0) {
            return ` (Attempt ${reconnectAttempts}/${maxReconnectAttempts})`;
        }
        return '';
    };

    return (
        <Box
            borderStyle="round"
            borderColor={getStatusColor()}
            paddingX={1}
            justifyContent="space-between"
        >
            {/* Left side - Status and message */}
            <Box>
                <Text color={getStatusColor()}>
                    {getStatusIcon()} {message || 'Ready'}
                    {getReconnectInfo()}
                </Text>
            </Box>

            {/* Right side - Stats */}
            <Box>
                {lastUpdate && (
                    <Text color="gray" marginRight={2}>
                        Last update: {formatLastUpdate()}
                    </Text>
                )}
                <Text color="gray">
                    {channelCount} channel{channelCount !== 1 ? 's' : ''}
                </Text>
            </Box>
        </Box>
    );
};

module.exports = StatusBar;
