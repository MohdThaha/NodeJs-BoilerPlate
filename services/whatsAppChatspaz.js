const axios = require('axios');
const qs = require('qs');
const ClientWhatsApp = require('../database/model/clientWhatsapp');
const { encrypt, decrypt } = require('../services/cryptoHelper');

const WHATSAPP_BASE_URL = 'https://chatspaz.com/api/v1';

const { getSecretValue } = require("../services/azureKeyVaultService");


async function sendTemplateMessageChatSpaz(phoneNumber, template, templateParams, organizationExists) {
  try {
     let WHATSAPP_API_KEY_CHATSPAZ;
     let INSTANCE_ID_CHATSPAZ;
        
        if (organizationExists?.whatsAppProvider === 'Default') {
          // Use ENV/Secrets for Default provider
          if (["SBX", "PROD"].includes(process.env.ENVIRONMENT)) {
            WHATSAPP_API_KEY_CHATSPAZ = await getSecretValue('WHATSAPP-API-KEY-CHATSPAZ');
            INSTANCE_ID_CHATSPAZ = await getSecretValue('INSTANCE-ID-CHATSPAZ');
          } else {
            WHATSAPP_API_KEY_CHATSPAZ = process.env.WHATSAPP_API_KEY_CHATSPAZ;
            INSTANCE_ID_CHATSPAZ = process.env.INSTANCE_ID_CHATSPAZ;
          }
        } 
        else {
          // Dynamic case (ChatSpaz or others)
          const organizationId = organizationExists?.organizationId;
           const secret = await resolveWhatsAppConfigFromDb(organizationId);
            [WHATSAPP_API_KEY_CHATSPAZ, INSTANCE_ID_CHATSPAZ] = await Promise.all([
              secret.WHATSAPP_API_KEY,
              secret.INSTANCE_ID,
            ]);
          }

    const vars = {};
    templateParams?.forEach((val, idx) => {
      vars[`var${idx + 1}`] = val;
    });

    const payload = {
      api_key: WHATSAPP_API_KEY_CHATSPAZ,
      instance: INSTANCE_ID_CHATSPAZ,
      to: phoneNumber,
      template,
      ...vars
    };

    const url = `${WHATSAPP_BASE_URL}/send/waba/message`;
    const response = await axios.post(url, qs.stringify(payload), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
console.log(response.data,"response.data");

    return response.data;
  } catch (err) {
    console.error('Error sending template message:', err.response?.data || err.message);
    throw new Error('Failed to send template message');
  }
}

async function resolveWhatsAppConfigFromDb(organizationId) {

  const doc = await ClientWhatsApp
    .findOne({ organizationId, provider: "ChatSpaz" })
    .select({ apiKey: 1, instanceId: 1, _id: 0 })
    .lean();

  if (!doc) {
    throw new Error(`No WhatsApp config found for organizationId=${organizationId}`);
  }

  // Decrypt the API key
  let decryptedApiKey;
  try {
    decryptedApiKey = decrypt(doc.apiKey);
    decryptedInstanceId = decrypt(doc.instanceId);
  } catch (err) {
    console.error("Error decrypting WhatsApp API key:", err.message);
    throw new Error("Invalid encrypted API key in DB");
  }

  return {
    WHATSAPP_API_KEY: decryptedApiKey,
    INSTANCE_ID: decryptedInstanceId,
  };
}


exports.sendTemplateMessageChatSpaz = async (req, res) => {
  try {
    const {  phoneNumber, template, templateParams } = req.body;

    // if (!organizationId || !phoneNumber || !template || !templateParams) {
    //   return res.status(400).json({ message: "Missing required parameters" });
    // }

    const { WHATSAPP_API_KEY, INSTANCE_ID } = await resolveWhatsAppConfigFromDb(organizationId);

    const toValue = Array.isArray(phoneNumber) ? phoneNumber.join(',') : phoneNumber;

    const vars = {};
    templateParams.forEach((val, idx) => {
      vars[`var${idx + 1}`] = val;
    });

    const payload = {
      api_key: WHATSAPP_API_KEY,
      instance: INSTANCE_ID,
      to: toValue,
      template,
      ...vars
    };

    const url = `${process.env.WHATSAPP_BASE_URL}/send/waba/message`;
    const response = await axios.post(url, qs.stringify(payload), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    if (response.data) {
      return res.status(200).json(response.data);
    } else {
      return res.status(500).json({ message: "Failed to send WhatsApp message" });
    }
  } catch (error) {
    console.error("Error sending WhatsApp template message:", error.response?.data || error.message);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
      stack: error.stack
    });
  }
};



module.exports = {
  sendTemplateMessageChatSpaz,
};
