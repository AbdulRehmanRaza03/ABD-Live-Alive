/**
 * Strict allow-list of supported deployment platforms.
 * Only these exact domain suffixes are accepted — no generic URLs.
 */
const PLATFORM_RULES = [
  { platform: "streamlit", regex: /^https:\/\/[a-zA-Z0-9-]+\.streamlit\.app\/?$/ },
  { platform: "render", regex: /^https:\/\/[a-zA-Z0-9-]+\.onrender\.com\/?$/ },
  { platform: "railway", regex: /^https:\/\/[a-zA-Z0-9-]+\.up\.railway\.app\/?$/ },
];

/**
 * Detects which supported platform a project URL belongs to.
 * @param {string} url
 * @returns {"streamlit"|"render"|"railway"|null}
 */
export const detectPlatform = (url) => {
  if (!url || typeof url !== "string") return null;

  const match = PLATFORM_RULES.find((rule) => rule.regex.test(url.trim()));
  return match ? match.platform : null;
};

const PLATFORM_ERROR_MESSAGE =
  "Only Streamlit (*.streamlit.app), Render (*.onrender.com), and Railway (*.up.railway.app) URLs are supported";

/**
 * Validates a full project creation payload.
 * @param {Object} body - req.body
 * @returns {{ errors: string[], platform: string|null }}
 */
export const validateProjectInput = (body) => {
  const errors = [];
  const { projectName, projectUrl } = body;

  if (!projectName || typeof projectName !== "string" || projectName.trim().length < 3) {
    errors.push("Project name is required and must be at least 3 characters long");
  }

  if (!projectUrl || typeof projectUrl !== "string") {
    errors.push("Project URL is required");
  }

  const platform = projectUrl ? detectPlatform(projectUrl) : null;
  if (projectUrl && !platform) {
    errors.push(PLATFORM_ERROR_MESSAGE);
  }

  return { errors, platform };
};

/**
 * Validates a partial update payload (PATCH). Only fields that are present
 * in the body are validated/returned — omitted fields are left untouched.
 * @param {Object} body - req.body
 * @returns {{ errors: string[], updates: Object }}
 */
export const validateProjectUpdateInput = (body) => {
  const errors = [];
  const updates = {};

  if (body.projectName !== undefined) {
    if (typeof body.projectName !== "string" || body.projectName.trim().length < 3) {
      errors.push("Project name must be at least 3 characters long");
    } else {
      updates.projectName = body.projectName.trim();
    }
  }

  if (body.projectUrl !== undefined) {
    if (typeof body.projectUrl !== "string") {
      errors.push("Project URL must be a string");
    } else {
      const platform = detectPlatform(body.projectUrl);
      if (!platform) {
        errors.push(PLATFORM_ERROR_MESSAGE);
      } else {
        updates.projectUrl = body.projectUrl.trim();
        updates.platform = platform;
      }
    }
  }

  return { errors, updates };
};
