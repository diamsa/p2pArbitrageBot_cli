const React = require('react');
const { Box, Text } = require('ink');

const TrackingTable = ({ channelData, subscribedChannels = [] }) => {
    // Format currency values
    const formatCurrency = (value) => {
        if (value === null || value === undefined) return 'N/A';
        return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    // Format percentage values
    const formatPercentage = (value) => {
        if (value === null || value === undefined) return 'N/A';
        return `${value.toFixed(2)}%`;
    };

    // Format volume values
    const formatVolume = (value) => {
        if (value === null || value === undefined) return 'N/A';
        if (value >= 1000000) {
            return `$${(value / 1000000).toFixed(1)}M`;
        } else if (value >= 1000) {
            return `$${(value / 1000).toFixed(1)}K`;
        }
        return formatCurrency(value);
    };

    // Prepare table data
    const tableData = subscribedChannels.map(channel => {
        const data = channelData[channel];

        if (!data) {
            return {
                channel,
                price: 'Waiting...',
                spread: 'N/A',
                volume: 'N/A',
                profit: 'N/A',
                status: '⏳'
            };
        }

        const spreadColor = data.spreadPercentage >= 3 ? '🟢' :
            data.spreadPercentage >= 2 ? '🟡' : '🔴';

        return {
            channel,
            price: formatCurrency(data.buyVWAP || data.sellVWAP),
            spread: formatPercentage(data.spreadPercentage),
            volume: formatVolume(data.maxVolume),
            profit: formatCurrency(data.estimatedProfitMaxVolume),
            status: spreadColor
        };
    });

    if (subscribedChannels.length === 0) {
        return (
            <Box flexDirection="column" alignItems="center" justifyContent="center" height={10}>
                <Text color="yellow">⚠️  You are not subscribed to any channels</Text>
                <Text color="gray" marginTop={1}>Press 's' to subscribe to channels</Text>
            </Box>
        );
    }

    if (tableData.length === 0) {
        return (
            <Box flexDirection="column" alignItems="center" justifyContent="center" height={10}>
                <Text color="blue">📡 Waiting for data...</Text>
                <Text color="gray" marginTop={1}>Establishing connection to channels</Text>
            </Box>
        );
    }

    return (
        <Box flexDirection="column">
            {/* Custom table header */}
            <Box>
                <Text bold color="blue">
                    {'Status'.padEnd(8)} {'Channel'.padEnd(20)} {'Price'.padEnd(12)} {'Spread'.padEnd(10)} {'Volume'.padEnd(12)} {'Est. Profit'.padEnd(12)}
                </Text>
            </Box>

            {/* Separator line */}
            <Box>
                <Text color="gray">
                    {'─'.repeat(76)}
                </Text>
            </Box>

            {/* Table rows */}
            {tableData.map((row, index) => (
                <Box key={index}>
                    <Text>
                        {row.status.padEnd(8)} {row.channel.padEnd(20)} {row.price.padEnd(12)} {row.spread.padEnd(10)} {row.volume.padEnd(12)} {row.profit.padEnd(12)}
                    </Text>
                </Box>
            ))}

            {/* Legend */}
            <Box marginTop={1}>
                <Text color="gray" dimColor>
                    Legend: 🟢 High spread (≥3%) | 🟡 Medium spread (≥2%) | 🔴 Low spread (&lt;2%) | ⏳ Loading
                </Text>
            </Box>
        </Box>
    );
};

module.exports = TrackingTable;
