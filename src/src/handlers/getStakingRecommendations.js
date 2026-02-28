import nearClient from '../nearClient.js';
import { get } from '../cache.js';
import Ajv from 'ajv';

const CACHE_KEY = 'validator_stats:all';
const CACHE_TTL = 300; // 5 minutes

// Initialize Ajv validator
const ajv = new Ajv({ allErrors: true });

// Compile input and output schemas
const inputSchema = {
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
};

const outputSchema = {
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
};

const validateInput = ajv.compile(inputSchema);
const validateOutput = ajv.compile(outputSchema);

const getStakingRecommendations = async (input) => {
  const {
    limit = 10,
    preferred_apy = 0,
    max_commission = 100,
    min_uptime = 0,
    risk_tolerance = 'medium'
  } = input;

  // Validate input schema
  const validInput = validateInput(input);
  if (!validInput) {
    const errors = validateInput.errors?.map(e => `${e.instancePath} ${e.message}`).join('; ');
    throw new Error(`Input validation failed: ${errors}`);
  }

  try {
    // Try to get validator stats from cache first
    const cached = await get(CACHE_KEY);
    if (cached) {
      // Extract validators from cached data
      const validators = cached.validators || [];
      
      // Filter and score validators based on user preferences
      const recommendations = validators
        .filter(validator => {
          // Apply filters
          if (validator.uptime < min_uptime) return false;
          if (validator.commission > max_commission) return false;
          if (validator.apy < preferred_apy) return false;
          return true;
        })
        .map(validator => {
          // Calculate score (0-100) based on alignment with preferences
          let score = 0;
          
          // APY contribution (max 50 points)
          const apyScore = Math.min(50, (validator.apy - preferred_apy) * 2);
          score += apyScore;
          
          // Uptime contribution (max 25 points)
          const uptimeScore = Math.min(25, (validator.uptime - min_uptime) * 0.5);
          score += uptimeScore;
          
          // Commission contribution (max 25 points - lower commission is better)
          const commissionScore = Math.min(25, (max_commission - validator.commission) * 0.25);
          score += commissionScore;
          
          // Risk adjustment based on risk tolerance
          let riskMultiplier = 1;
          switch (risk_tolerance) {
            case 'low':
              riskMultiplier = 0.8;
              break;
            case 'medium':
              riskMultiplier = 1;
              break;
            case 'high':
              riskMultiplier = 1.2;
              break;
          }
          
          score *= riskMultiplier;
          
          // Ensure score is between 0 and 100
          score = Math.max(0, Math.min(100, score));
          
          // Generate reason string
          const reasons = [];
          if (validator.uptime >= min_uptime) {
            reasons.push(`uptime of ${validator.uptime}% meets minimum requirement`);
          }
          if (validator.commission <= max_commission) {
            reasons.push(`commission of ${validator.commission}% is within limit`);
          }
          if (validator.apy >= preferred_apy) {
            reasons.push(`apy of ${validator.apy}% meets preferred threshold`);
          }
          
          return {
            validator_id: validator.account_id,
            score,
            reason: reasons.join(', '),
            apy: validator.apy,
            commission: validator.commission,
            uptime: validator.uptime,
            total_stake: validator.total_stake
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

      if (recommendations.length === 0) {
        const result = {
          recommendations: [],
          summary: {
            total_recommendations: 0,
            average_apy: 0,
            average_commission: 0,
            median_uptime: 0,
            risk_level: 'medium'
          }
        };

        // Validate output schema
        const validOutput = validateOutput(result);
        if (!validOutput) {
          const errors = validateOutput.errors?.map(e => `${e.instancePath} ${e.message}`).join('; ');
          throw new Error(`Output validation failed: ${errors}`);
        }

        return result;
      }

      // Calculate summary metrics
      const totalRecommendations = recommendations.length;
      const totalApy = recommendations.reduce((sum, r) => sum + r.apy, 0);
      const totalCommission = recommendations.reduce((sum, r) => sum + r.commission, 0);
      const uptimeValues = recommendations.map(r => r.uptime).sort((a, b) => a - b);
      const medianUptime = uptimeValues.length % 2 === 0
        ? (uptimeValues[uptimeValues.length / 2 - 1] + uptimeValues[uptimeValues.length / 2]) / 2
        : uptimeValues[Math.floor(uptimeValues.length / 2)];
      
      const averageApy = totalApy / totalRecommendations;
      const averageCommission = totalCommission / totalRecommendations;
      
      // Determine risk level based on average commission and uptime
      let riskLevel = 'medium';
      if (averageCommission < 5 && medianUptime > 98) {
        riskLevel = 'low';
      } else if (averageCommission > 15 || medianUptime < 90) {
        riskLevel = 'high';
      }

      const result = {
        recommendations,
        summary: {
          total_recommendations: totalRecommendations,
          average_apy: averageApy,
          average_commission: averageCommission,
          median_uptime: medianUptime,
          risk_level: riskLevel
        }
      };

      // Validate output schema
      const validOutput = validateOutput(result);
      if (!validOutput) {
        const errors = validateOutput.errors?.map(e => `${e.instancePath} ${e.message}`).join('; ');
        throw new Error(`Output validation failed: ${errors}`);
      }

      return result;
    }

    // If no cache available, return empty array
    const result = {
      recommendations: [],
      summary: {
        total_recommendations: 0,
        average_apy: 0,
        average_commission: 0,
        median_uptime: 0,
        risk_level: 'medium'
      }
    };

    // Validate output schema
    const validOutput = validateOutput(result);
    if (!validOutput) {
      const errors = validateOutput.errors?.map(e => `${e.instancePath} ${e.message}`).join('; ');
      throw new Error(`Output validation failed: ${errors}`);
    }

    return result;
  } catch (error) {
    console.error('Error fetching staking recommendations:', error);
    
    // Fallback: Return empty recommendations if there's an error
    const result = {
      recommendations: [],
      summary: {
        total_recommendations: 0,
        average_apy: 0,
        average_commission: 0,
        median_uptime: 0,
        risk_level: 'medium'
      }
    };

    // Validate output schema
    const validOutput = validateOutput(result);
    if (!validOutput) {
      const errors = validateOutput.errors?.map(e => `${e.instancePath} ${e.message}`).join('; ');
      throw new Error(`Output validation failed: ${errors}`);
    }

    return result;
  }
};

export default getStakingRecommendations;
