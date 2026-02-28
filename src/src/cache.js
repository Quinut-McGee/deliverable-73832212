import Redis from 'ioredis';

const redisClient = new Redis(process.env.REDIS_URL);

export const get = async (key) => {
  try {
    const value = await redisClient.get(key);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.error('Redis get error:', error);
    throw error;
  }
};

export const setex = async (key, seconds, value) => {
  try {
    await redisClient.setex(key, seconds, JSON.stringify(value));
  } catch (error) {
    console.error('Redis setex error:', error);
    throw error;
  }
};
