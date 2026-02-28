import express from 'express';
import { registerHandlers } from '@modelcontextprotocol/sdk';
import rateLimit from 'express-rate-limit';
import { getValidatorStats } from './handlers/getValidatorStats.js';
import { getDelegation } from './handlers/getDelegation.js';
import { getStakingRecommendations } from './handlers/getStakingRecommendations.js';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Apply rate limiting: 100 requests per minute
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  message: { error: 'Too many requests from this IP, please try again later.' }
});

app.use(limiter);
app.use(express.json());

// Register handlers with MCP SDK
registerHandlers([
  {
    name: 'getActiveValidators',
    handler: getValidatorStats,
    inputSchema: {
      type: 'object',
      properties: {
        includeInactive: { type: 'boolean', default: false },
        sortBy: { type: 'string', enum: ['apy', 'uptime', 'stake', 'commission'], default: 'apy' },
        order: { type: 'string', enum: ['asc', 'desc'], default: 'desc' },
        limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 }
      },
      additionalProperties: false
    },
    outputSchema: {
      type: 'object',
      properties: {
        validators: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              account_id: { type: 'string' },
              total_stake: { type: 'string' },
              active_stake: { type: 'string' },
              uptime: { type: 'number' },
              apy: { type: 'number' },
              commission: { type: 'number' },
              status: { type: 'string' },
              last_epoch_height: { type: 'integer' },
              is_active: { type: 'boolean' },
              delegator_count: { type: 'integer' }
            },
            required: ['account_id', 'total_stake', 'uptime', 'apy', 'commission', 'status']
          }
        },
        pagination: {
          type: 'object',
          properties: {
            total: { type: 'integer' },
            limit: { type: 'integer' },
            offset: { type: 'integer' },
            hasMore: { type: 'boolean' }
          }
        },
        metadata: {
          type: 'object',
          properties: {
            timestamp: { type: 'string', format: 'date-time' },
            data_refreshed_at: { type: 'string', format: 'date-time' },
            total_active_validators: { type: 'integer' },
            average_apy: { type: 'number' },
            average_uptime: { type: 'number' },
            total_staked: { type: 'string' }
          }
        }
      },
      required: ['validators', 'pagination', 'metadata']
    }
  },
  {
    name: 'getDelegationInfo',
    handler: getDelegation,
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: 'NEAR account ID to retrieve delegation info for' }
      },
      required: ['accountId'],
      additionalProperties: false
    },
    outputSchema: {
      type: 'object',
      properties: {
        account_id: { type: 'string', description: 'The NEAR account ID being queried' },
        total_staked: { type: 'string', description: 'Total amount of NEAR tokens staked by the account' },
        unbonding: { type: 'string', description: 'Amount of NEAR tokens currently in unbonding period' },
        delegations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              validator_id: { type: 'string', description: 'The account ID of the validator' },
              stake: { type: 'string', description: 'Amount of NEAR tokens delegated to this validator' },
              apy: { type: 'number', description: 'Annual Percentage Yield for this validator' },
              commission: { type: 'number', description: 'Commission rate charged by the validator' }
            },
            required: ['validator_id', 'stake', 'apy', 'commission']
          },
          description: 'List of validators this account is delegating to'
        }
      },
      required: ['account_id', 'total_staked', 'unbonding', 'delegations'],
      additionalProperties: false
    }
  },
  {
    name: 'calculateOptimalStaking',
    handler: getStakingRecommendations,
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 10,
          description: 'Maximum number of recommendations to return'
        },
        preferred_apy: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Preferred minimum APY (percentage)'
        },
        max_commission: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Maximum allowed commission rate (percentage)'
        },
        min_uptime: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Minimum required uptime percentage'
        },
        risk_tolerance: {
          type: 'string',
          enum: ['low', 'medium', 'high'],
          default: 'medium',
          description: 'User\'s risk tolerance level'
        }
      },
      additionalProperties: false
    },
    outputSchema: {
      type: 'object',
      properties: {
        recommendations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              validator_id: { type: 'string', description: 'Account ID of the recommended validator' },
              score: {
                type: 'number',
                minimum: 0,
                maximum: 100,
                description: 'Relevance score (0-100) based on alignment with user preferences'
              },
              reason: {
                type: 'string',
                description: 'Explanation for why this validator is recommended'
              },
              apy: { type: 'number', description: 'Annual Percentage Yield' },
              commission: { type: 'number', description: 'Commission rate' },
              uptime: { type: 'number', description: 'Uptime percentage' },
              total_stake: { type: 'string', description: 'Total stake in the validator' }
            },
            required: ['validator_id', 'score', 'reason', 'apy', 'commission', 'uptime', 'total_stake']
          },
          description: 'List of recommended validators sorted by score'
        },
        summary: {
          type: 'object',
          properties: {
            total_recommendations: { type: 'integer', description: 'Number of validators recommended' },
            average_apy: { type: 'number', description: 'Average APY of recommended validators' },
            average_commission: { type: 'number', description: 'Average commission rate of recommended validators' },
            median_uptime: { type: 'number', description: 'Median uptime of recommended validators' },
            risk_level: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Overall risk level of recommendations' }
          },
          required: ['total_recommendations', 'average_apy', 'average_commission', 'median_uptime', 'risk_level']
        }
      },
      required: ['recommendations', 'summary']
    }
  }
]);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Start the server
app.listen(port, () => {
  console.log(`MCP Server running at http://localhost:${port}`);
});
