import User from "../models/User.js";

/**
 * Ensures exactly one admin account exists, created from ADMIN_* env vars.
 * Idempotent: if a user with ADMIN_EMAIL already exists, this does nothing
 * (never creates a duplicate admin). Intended to run once on server startup,
 * after the database connection is established.
 */
const seedAdminUser = async () => {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_GITHUB } = process.env;

  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_GITHUB) {
    console.warn("⚠️  Admin bootstrap skipped: ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_GITHUB not fully set in .env");
    return;
  }

  const existingAdmin = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (existingAdmin) {
    console.log("ℹ️  Admin account already exists, skipping bootstrap.");
    return;
  }

  // Password is hashed automatically via the User model's pre("save") hook.
  await User.create({
    name: ADMIN_NAME,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    githubProfile: ADMIN_GITHUB,
    role: "admin",
    status: "approved",
  });

  console.log(`✅ Admin account bootstrapped: ${ADMIN_EMAIL}`);
};

export default seedAdminUser;
