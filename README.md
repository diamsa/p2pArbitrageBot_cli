# Arbitrage Bot CLI

A Command Line Interface for managing arbitrage alerts and real-time tracking of cryptocurrency trading opportunities.

## Features

- 🔐 **Authentication Management** - Secure token-based authentication
- 🔔 **Alert Management** - Create, update, delete, and list arbitrage alerts
- 📊 **Real-Time Tracking** - Live monitoring of arbitrage opportunities
- 💾 **Cross-Platform Configuration** - Secure local credential storage
- 🌐 **Discord Integration** - Receive notifications via Discord

## Installation

1. **Install Dependencies**

   ```bash
   npm install
   ```

2. **Make CLI Executable**

   ```bash
   chmod +x bin/tracker-cli.js
   ```

3. **Link Globally (Optional)**
   ```bash
   npm link
   ```

## Quick Start

### 1. Authentication

Before using any features, you need to authenticate:

```bash
# Login with your Discord ID
node bin/tracker-cli.js auth login

# Check authentication status
node bin/tracker-cli.js auth status

# Logout (clears local credentials)
node bin/tracker-cli.js auth logout
```

### 2. Managing Alerts

```bash
# List all your alerts
node bin/tracker-cli.js alerts list

# Create a new alert (interactive)
node bin/tracker-cli.js alerts create

# Update an existing alert
node bin/tracker-cli.js alerts update <alertId>

# Delete an alert
node bin/tracker-cli.js alerts delete <alertId>
```

### 3. Real-Time Tracking

```bash
# Start real-time monitoring
node bin/tracker-cli.js track
```

## Commands Reference

### Authentication Commands

#### `auth login`

Interactive login process that guides you through:

- Discord ID registration
- User ID retrieval (if already registered)
- Bearer token creation
- Local credential storage

#### `auth status`

Displays current authentication status including:

- User ID and token info
- Token validation with server
- Subscribed channels
- Configuration file location

#### `auth logout`

Securely removes all local credentials and settings.

### Alert Management Commands

#### `alerts list` (default)

Shows all your configured alerts with:

- Alert ID and status
- Channel, spread, and volume settings
- Frequency and last notification info
- Summary statistics

#### `alerts create`

Interactive alert creation wizard:

- Channel selection from available options
- Minimum spread percentage (e.g., 2.5)
- Minimum volume in USD (e.g., 1000)
- Frequency selection (once, 5min, 10min, 15min)

#### `alerts update <alertId>`

Update an existing alert with new parameters.

#### `alerts delete <alertId>`

Delete an alert with confirmation prompt.

### Real-Time Tracking

#### `track`

Launches real-time monitoring that:

- Connects to Server-Sent Events stream
- Displays live arbitrage opportunities
- Shows timestamp, channel, spread %, volume, and profit
- Color-codes opportunities by spread percentage
- Handles reconnection automatically (up to 3 attempts)

**Press Ctrl+C to stop tracking**

## Configuration

Configuration is stored in a cross-platform location:

- **Linux/macOS**: `~/.config/tracker-cli/`
- **Windows**: `%APPDATA%/tracker-cli/`

### Configuration Structure

```json
{
  "version": "1.0.0",
  "userId": "user_123456",
  "bearerToken": "bt_1234567890abcdef...",
  "channels": ["binance_btc_usdt", "binance_eth_usdt"],
  "lastUpdated": "2023-10-20T10:30:00.000Z"
}
```

## License

MIT License - see the LICENSE file for details.
