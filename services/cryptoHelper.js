const crypto = require("crypto");
const { getSecretValue } = require("../services/azureKeyVaultService");

const IV_LENGTH = 12; 
let ENCRYPTION_KEY = null;

async function getEncryptionKey() {
  if (ENCRYPTION_KEY) return ENCRYPTION_KEY;

  let keyHex;
  if (process.env.ENVIRONMENT === "PROD" || process.env.ENVIRONMENT === "SBX") {
    keyHex = await getSecretValue("ENCRYPTION-KEY"); 
  } else {
    keyHex = process.env.ENCRYPTION_KEY;
  }
  ENCRYPTION_KEY = Buffer.from(keyHex, "hex");
  return ENCRYPTION_KEY;
}

async function encrypt(text) {
  const key = await getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  // Include iv and auth tag for decryption
  return iv.toString("hex") + ":" + authTag + ":" + encrypted;
}

async function decrypt(data) {
  const key = await getEncryptionKey();
  const [ivHex, authTagHex, encrypted] = data.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

module.exports = { encrypt, decrypt };