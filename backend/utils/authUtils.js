const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const signToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      session_version: user.session_version || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" },
  );

const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET);

const hashPassword = async (plain) => bcrypt.hash(plain, 10);

const comparePassword = async (plain, hash) => bcrypt.compare(plain, hash);

const sanitizeUser = (user) => {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
};

module.exports = {
  signToken,
  verifyToken,
  hashPassword,
  comparePassword,
  sanitizeUser,
};
