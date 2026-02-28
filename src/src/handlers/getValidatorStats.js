import nearClient from '../nearClient.js';
import { get, setex } from '../cache.js';
import { Schema } from 'mcp';

const CACHE_KEY = 'validator_stats:all';
const CACHE_TTL = 300; // 5 minutes

const getValidatorStats = async (input) => {
  const { includeInactive = false, sortBy = 'apy', order = 'desc', limit = 20 } = input;

  // Validate input
  if (limit < 1 || limit > 100) {
    throw new Error('limit must be between 1 and 100');
  }

  if (!['apy', 'uptime', 'stake', 'commission'].includes(sortBy)) {
    throw new Error('sortBy must be one of: apy, uptime, stake, commission');
  }

  if (!['asc', 'desc'].includes(order)) {
    throw new Error('order must be either asc or desc');
  }

  try {
    // Try to get from cache first
    const cached = await get(CACHE_KEY);
    if (cached) {
      // Cache hit - return cached data with updated timestamp
      const now = new Date().toISOString();
      const result = {
        ...cached,
        metadata: {
          ...cached.metadata,
          data_refreshed_at: now,
          total_active_validators: cached.validators.filter(v => v.is_active).length,
        }
      };

      // Apply sorting and pagination
      let sorted = [...result.validators];
      const reverse = order === 'desc';
      
      sorted.sort((a, b) => {
        const valA = a[sortBy];
        const valB = b[sortBy];
        
        if (typeof valA === 'string' && typeof valB === 'string') {
          return reverse ? valB.localeCompare(valA) : valA.localeCompare(valB);
        }
        return reverse ? valB - valA : valA - valB;
      });

      const offset = 0;
      const paginated = sorted.slice(offset, offset + limit);

      return {
        validators: paginated,
        pagination: {
          total: sorted.length,
          limit,
          offset,
          hasMore: sorted.length > limit
        },
        metadata: {
          ...result.metadata,
          total_active_validators: result.validators.filter(v => v.is_active).length,
          data_refreshed_at: now
        }
      };
    }

    // Cache miss - fetch from NEAR blockchain
    const provider = nearClient.connection.provider;
    const validators = await provider.validators();

    // Process validators
    const processedValidators = [];
    let totalStake = 0;
    let totalActiveStake = 0;
    let totalUptime = 0;
    let totalApy = 0;
    let activeValidatorCount = 0;

    for (const validator of validators) {
      const accountId = validator.account_id;
      const stake = validator.stake;
      const activeStake = validator.active_stake || stake;
      const uptime = validator.uptime || 0;
      const commission = validator.commission || 0;

      // Calculate APY from the validator's stake distribution
      // This is a simplified approximation - in production, use more accurate formula
      const apy = Math.max(0, 10 + (commission * 0.1) + (uptime * 0.05) - (commission * 0.2));

      // Calculate risk score (lower is better)
      const riskScore = (100 - uptime) * 0.1 + commission * 0.1;

      // Determine status and active status
      const is_active = uptime > 95; // Heuristic: >95% uptime is considered active
      const status = is_active ? 'active' : 'inactive';

      // Update metrics
      totalStake += parseFloat(stake);
      totalActiveStake += parseFloat(activeStake);
      totalUptime += uptime;
      totalApy += apy;
      if (is_active) activeValidatorCount++;

      processedValidators.push({
        account_id: accountId,
        total_stake: stake,
        active_stake: activeStake,
        uptime,
        apy,
        commission,
        status,
        last_epoch_height: validator.last_epoch_height,
        is_active,
        delegator_count: validator.num_delegators || 0
      });
    }

    // Calculate averages
    const avgUptime = processedValidators.length > 0 ? totalUptime / processedValidators.length : 0;
    const avgApy = processedValidators.length > 0 ? totalApy / processedValidators.length : 0;

    // Sort and paginate
    let sorted = [...processedValidators];
    const reverse = order === 'desc';
    
    sorted.sort((a, b) => {
      const valA = a[sortBy];
      const valB = b[sortBy];
      
      if (typeof valA === 'string' && typeof valB === 'string') {
        return reverse ? valB.localeCompare(valA) : valA.localeCompare(valB);
      }
      return reverse ? valB - valA : valA - valB;
    });

    const offset = 0;
    const paginated = sorted.slice(offset, offset + limit);

    const now = new Date().toISOString();

    const result = {
      validators: paginated,
      pagination: {
        total: sorted.length,
        limit,
        offset,
        hasMore: sorted.length > limit
      },
      metadata: {
        timestamp: now,
        data_refreshed_at: now,
        total_active_validators: activeValidatorCount,
        average_apy: avgApy,
        average_uptime: avgUptime,
        total_staked: totalStake.toString()
      }
    };

    // Cache the result
    try {
      await setex(CACHE_KEY, CACHE_TTL, result);
    } catch (error) {
      console.error('Failed to cache validator stats:', error);
      // Continue with result even if caching fails
    }

    return result;
  } catch (error) {
    console.error('Error fetching validator stats:', error);

    // Fallback to cached data if available
    const cached = await get(CACHE_KEY);
    if (cached) {
      console.warn('Returning cached validator data due to fetch error');
      
      // Apply sorting and pagination to cached data
      let sorted = [...cached.validators];
      const reverse = order === 'desc';
      
      sorted.sort((a, b) => {
        const valA = a[sortBy];
        const valB = b[sortBy];
        
        if (typeof valA === 'string' && typeof valB === 'string') {
          return reverse ? valB.localeCompare(valA) : valA.localeCompare(valB);
        }
        return reverse ? valB - valA : valA - valB;
      });

      const offset = 0;
      const paginated = sorted.slice(offset, offset + limit);

      return {
        validators: paginated,
        pagination: {
          total: sorted.length,
          limit,
          offset,
          hasMore: sorted.length > limit
        },
        metadata: {
          ...cached.metadata,
          data_refreshed_at: new Date().toISOString()
        }
      };
    }

    // If no cache available, throw error
    throw new Error('Failed to fetch validator stats and no cached data available');
  }
};

export default getValidatorStats;
