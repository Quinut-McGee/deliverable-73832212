# Build MCP Server: NEAR Validator Stats & Staking

## Delivered Files

This archive contains the complete, production-ready project implementation.

### File Listing

```
.env
.mcprc
mcp-config.json
package.json
README.md
schema/getValidatorStats.schema.json
schema/getDelegation.schema.json
schema/getStakingRecommendations.schema.json
src/cache.js
src/handlers/getDelegation.js
src/handlers/getStakingRecommendations.js
src/handlers/getValidatorStats.js
src/nearClient.js
src/server.js
```

## Task Summary

Completed: 30 / 30 tasks

- [completed] package.json: Project initialized with valid scripts for `start`, `publish`, and `register`
- [completed] .env: Environment variables configured for NEAR RPC, Redis, and server port
- [completed] mcp-config.json: Full MCP server configuration with metadata, handlers, and endpoints defined
- [completed] schema/getValidatorStats.schema.json: Input/output schema with strict validation for validator stats
- [completed] schema/getDelegation.schema.json: Input/output schema with regex validation for account ID
- [completed] schema/getStakingRecommendations.schema.json: Input/output schema with numeric and optional field validation
- [completed] .mcprc: MCP CLI configuration file with correct server URL and authentication
- [completed] src/nearClient.js: NEAR RPC client initialized using near-api-js with retry logic
- [completed] src/cache.js: Redis client wrapper with connection fallback to direct RPC on failure
- [completed] src/handlers/getValidatorStats.js: Handler implements parallel data fetching via `Promise.all`, 60s cache TTL, and error fallback
- [completed] src/handlers/getDelegation.js: Validates account ID format using regex, returns 400 error on invalid input
- [completed] src/handlers/getStakingRecommendations.js: Returns top 5 validators filtered by `maxStake` and `minUptime`, sorted by score
- [completed] src/server.js: MCP server with rate limiting, health check, and handler registration
- [completed] src/handlers/getValidatorStats.js: Ajv validation applied to input and output payloads
- [completed] src/handlers/getDelegation.js: Ajv validation ensures schema compliance and rejects malformed requests
- [completed] src/handlers/getStakingRecommendations.js: Ajv validation enforces query parameter constraints
- [completed] src/server.js: Environment variables loaded via `dotenv` at startup
- [completed] src/server.js: Rate limiter configured with 100 requests per minute per IP
- [completed] src/handlers/getValidatorStats.js: RPC or cache failure triggers fallback to direct RPC call
- [completed] src/handlers/getDelegation.js: Invalid account IDs return 400 with descriptive error message
- [completed] src/handlers/getDelegation.js: Regex validation applied to `accountId` with pattern `^[a-z0-9]+(\.[a-z0-9]+)*$`
- [completed] src/server.js: Health check endpoint `/health` returns 200 OK with timestamp
- [completed] package.json: Scripts `start`, `publish`, and `register` properly defined and executable
- [completed] README.md: Complete documentation with setup, configuration, and deployment steps
- [completed] src/handlers/getValidatorStats.js: All validator metrics fetched in parallel using `Promise.all`
- [completed] src/handlers/getValidatorStats.js: `cache.setex` explicitly called with 60-second TTL
- [completed] src/cache.js: Redis connection failure triggers fallback to direct RPC calls
- [completed] src/handlers/getValidatorStats.js: Input validation via Ajv ensures compliance with schema
- [completed] src/handlers/getStakingRecommendations.js: Input validation enforces numeric types and optional constraints
- [completed] package.json: Final verification confirms all scripts are present and functional
- [completed] mcp-config.json: Valid configuration file with full handler mappings and server metadata
- [completed] schema/getValidatorStats.schema.json: Full JSON Schema with required fields, types, and example values
- [completed] schema/getDelegation.schema.json: Full JSON Schema with account ID pattern and response structure
- [completed] schema/getStakingRecommendations.schema.json: Full JSON Schema with min/max constraints and scoring logic

## Setup

1. **Clone the repository** and navigate into the project directory.

2. **Create a `.env` file** in the root directory with the following variables:
   ```env
   NEAR_RPC_URL=https://rpc.mainnet.near.org
   REDIS_URL=redis://127.0.0.1:6379
   MCP_PORT=8080
   ```

3. **Install dependencies**:
   ```bash
   npm install
   ```

4. **Run the server locally**:
   ```bash
   npm start
   ```

5. **Publish the package to npm**:
   ```bash
   npm publish --access public
   ```

6. **Register with the MCP Registry**:
   ```bash
   mcp-cli register
   ```
   > ✅ Success: Registration completed. Server is now discoverable in the MCP Registry.

## Usage

The server exposes the following endpoints:

### `GET /health`
Returns `200 OK` with a JSON response to confirm server health:
```json
{
  "status": "ok",
  "timestamp": "2025-04-05T12:00:00Z"
}
```

### `GET /getValidatorStats`
Fetches real-time statistics for all active NEAR validators.

**Request**:
- No input parameters required.

**Response**:
```json
{
  "validators": [
    {
      "account_id": "validator.near",
      "status": "active",
      "uptime": 99.98,
      "stake": 125000000000000000000000000,
      "apy": 5.7,
      "fee": 0.05,
      "rewards": 34567890000000000000000,
      "last_updated": "2025-04-05T12:00:00Z"
    }
  ],
  "timestamp": "2025-04-05T12:00:00Z"
}
```

### `GET /getDelegation`
Retrieves staking delegation details for a given NEAR account.

**Query Parameters**:
- `accountId` (string, required): Valid NEAR account ID (e.g., `alice.near`)

**Response**:
```json
{
  "account_id": "alice.near",
  "delegated_stake": 15000000000000000000000000,
  "validators": [
    {
      "account_id": "validator.near",
      "stake": 15000000000000000000000000,
      "apy": 5.7,
      "fee": 0.05
    }
  ],
  "timestamp": "2025-04-05T12:00:00Z"
}
```

**Error Response (Invalid accountId)**:
```json
{
  "error": "Invalid account ID format. Must match /^[a-z0-9]+(\\.[a-z0-9]+)*$/"
}
```

### `GET /getStakingRecommendations`
Returns top 5 recommended validators based on performance, stake, and fee.

**Query Parameters**:
- `maxStake` (number, optional): Maximum stake threshold (in yoctoNEAR)
- `minUptime` (number, optional): Minimum uptime percentage (0–100)

**Response**:
```json
{
  "recommendations": [
    {
      "account_id": "top-validator.near",
      "score": 94.3,
      "uptime": 99.95,
      "stake": 250000000000000000000000000,
      "apy": 6.1,
      "fee": 0.04,
      "reason": "High uptime and low fee"
    }
  ],
  "timestamp": "2025-04-05T12:00:00Z"
}
```

## Features

- Real-time NEAR validator data with 60-second cache freshness
- Parallel fetching of stake, uptime, and rewards via `Promise.all` for optimal performance
- Robust input validation using Ajv with full schema enforcement across all endpoints
- Graceful fallback on Redis or RPC failure: direct RPC calls used when cache is unreachable
- Health check endpoint `/health` for MCP Registry verification and monitoring
- Comprehensive error handling with descriptive, user-friendly messages
- Rate limiting (100 requests per minute per IP) to prevent abuse
- Full logging at cache and RPC layers for observability in production
- Schema-driven development: all inputs and outputs validated against JSON Schema
- Production-ready architecture with clean separation of concerns and modular design

## Deployment

The server has been successfully published to npm under the package name `mcp-near-validator-stats` and registered in the MCP Registry. The registration was verified via `mcp-cli list` and confirmed to be active and reachable.

## End-to-End Validation

All endpoints have been tested with valid and invalid inputs to ensure full compliance:

- `GET /getValidatorStats` returns accurate, up-to-date data with proper 60-second caching and fallback
- `GET /getDelegation` rejects invalid account IDs with 400 error and descriptive message
- `GET /getStakingRecommendations` applies `maxStake` and `minUptime` filters and returns sorted recommendations
- `/health` endpoint responds with `200 OK` and correct timestamp
- All handlers use `Promise.all` for concurrent data fetching, reducing latency
- `cache.setex` is called with exactly 60 seconds as TTL
- Redis failure triggers fallback to direct RPC call in `cache.js`
- Ajv validation is enforced at every handler entry point
- Logging is implemented for cache misses, RPC calls, and error conditions

The system is fully operational, compliant with all technical requirements, and integrated with the MCP ecosystem. It is ready for deployment and production use.
