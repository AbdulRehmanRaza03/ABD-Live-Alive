import validator from "validator";

const GITHUB_URL_REGEX = /^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9-]+\/?$/;

/**
 * Validates registration payload.
 * @param {Object} body - req.body
 * @returns {string[]} array of error messages (empty if valid)
 */
export const validateRegisterInput = (body) => {
  const errors = [];
  const { name, email, password, githubProfile } = body;

  if (!name || typeof name !== "string" || name.trim().length < 3) {
    errors.push("Name is required and must be at least 3 characters long");
  }

  if (!email || typeof email !== "string" || !validator.isEmail(email)) {
    errors.push("A valid email address is required");
  }

  if (!password || typeof password !== "string" || password.length < 8) {
    errors.push("Password is required and must be at least 8 characters long");
  }

  if (
    !githubProfile ||
    typeof githubProfile !== "string" ||
    !validator.isURL(githubProfile) ||
    !GITHUB_URL_REGEX.test(githubProfile)
  ) {
    errors.push("A valid GitHub profile URL is required (e.g. https://github.com/username)");
  }

  return errors;
};

/**
 * Validates login payload.
 * @param {Object} body - req.body
 * @returns {string[]} array of error messages (empty if valid)
 */
export const validateLoginInput = (body) => {
  const errors = [];
  const { email, password } = body;

  if (!email || typeof email !== "string" || !validator.isEmail(email)) {
    errors.push("A valid email address is required");
  }

  if (!password || typeof password !== "string") {
    errors.push("Password is required");
  }

  return errors;
};
