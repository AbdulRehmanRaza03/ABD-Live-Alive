import jwt from "jsonwebtoken";

/**
 * Generates a signed JWT for an authenticated user.
 * Payload intentionally contains only non-sensitive identifiers.
 *
 * @param {Object} user - Mongoose user document
 * @param {string} user._id
 * @param {string} user.role
 * @returns {string} Signed JWT
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRE || "7d",
    }
  );
};

export default generateToken;
