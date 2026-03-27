export const accessTokenOptions = {
  expiresIn: process.env.ACCESS_TOKEN_EXPIRE || "15m",
};

export const refreshTokenOptions = {
  expiresIn: process.env.REFRESH_TOKEN_EXPIRE || "7d",
};
