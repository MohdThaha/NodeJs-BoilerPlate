
const axios = require('axios');
const { encrypt, decrypt } = require('../services/cryptoHelper');
const ClientWhatsApp = require('../database/model/clientWhatsapp');
const Settings = require('../database/model/settings');
const WhatsAppMessageHistory = require('../Sewnex/model/whatsappMsgHistory');

const WHATSAPP_BASE_URL = 'https://api.happilee.io/api/v1';

const { getSecretValue } = require("../services/azureKeyVaultService");

async function getTemplateMessages(organizationExists) {
  try {
    let WHATSAPP_API_KEY;
    
    if (organizationExists?.whatsAppProvider === 'Default') {
      // Use ENV/Secrets for Default provider
      if (process.env.ENVIRONMENT === 'PROD') {
        WHATSAPP_API_KEY = await getSecretValue('WHATSAPP-API-KEY');
      } else if (process.env.ENVIRONMENT === 'SBX') {
        WHATSAPP_API_KEY = await getSecretValue('WHATSAPP-API-KEY');
      } else {
        WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY;
      }
    } 
    else {
      // Dynamic case (Happilee or others)
      const clientWhatsapp = await ClientWhatsApp.findOne({
        organizationId: organizationExists.organizationId,
        provider: organizationExists.whatsAppProvider,  // dynamic provider
      });

      if (!clientWhatsapp || !clientWhatsapp.apiKey) {
        throw new Error(
          `WhatsApp API key not found for provider ${organizationExists.whatsAppProvider}`
        );
      };
      // Decrypt API key
      WHATSAPP_API_KEY = await decrypt(clientWhatsapp.apiKey);
      }

    const response = await axios.get(`${WHATSAPP_BASE_URL}/getTemplateMessages`, {
      headers: {
        'x-api-key': WHATSAPP_API_KEY,
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  } catch (error) {
    console.error('Error fetching template messages:', error.response?.data || error.message);
    throw new Error('Failed to fetch template messages');
  }
}


async function sendTemplateMessage({ phoneNumber, templateMessageId, templateParams = [], organizationExists }) {
  try {
    let WHATSAPP_API_KEY;

    if (organizationExists?.whatsAppProvider === 'Default') {
      if (process.env.ENVIRONMENT === 'PROD') {
        WHATSAPP_API_KEY = await getSecretValue('WHATSAPP-API-KEY');
      } else if (process.env.ENVIRONMENT === 'SBX') {
        WHATSAPP_API_KEY = await getSecretValue('WHATSAPP-API-KEY');
      } else {
        WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY;
      }
    } else {
      const clientWhatsapp = await ClientWhatsApp.findOne({
        organizationId: organizationExists.organizationId,
        provider: organizationExists.whatsAppProvider,
      });

      if (!clientWhatsapp || !clientWhatsapp.apiKey) {
        throw new Error(
          `WhatsApp API key not found for provider ${organizationExists.whatsAppProvider}`
        );
      }
      WHATSAPP_API_KEY = await decrypt(clientWhatsapp.apiKey);
    }

    const url = `${WHATSAPP_BASE_URL}/sendTemplateMessage`;
    const headers = {
      'x-api-key': WHATSAPP_API_KEY,
      'Content-Type': 'application/json',
    };
    const payload = {
      candidate_details: { phone_number: phoneNumber },
      template_message_id: templateMessageId,
      template_params: templateParams,
    };

    // Send to primary number
    const response = await axios.post(url, payload, { headers });
// console.log(response.data,"response");

    // If enabled, also send the same message to the user’s WhatsApp number
    const userWhatsappEnabled = !!organizationExists?.userWhatsapp;
    const userWhatsappNo = organizationExists?.userWhatsappNo;

          // console.log(organizationExists.userWhatsapp,"organizationExists?.userWhatsapp");
          // console.log(userWhatsappEnabled,"userWhatsappEnabled");
          // console.log(userWhatsappNo,"userWhatsappNo");

    
    if (userWhatsappEnabled && userWhatsappNo && userWhatsappNo !== phoneNumber) {
      const secondaryPayload = {
        candidate_details: { phone_number: userWhatsappNo },
        template_message_id: templateMessageId,
        template_params: templateParams,
      };
      const responses = await axios.post(url, secondaryPayload, { headers });
      // console.log(responses.data,"responses");

    }


    return response.data;
  } catch (error) {
    console.error('Error sending template message:', error.response?.data || error.message);
    throw new Error('Failed to send template message');
  }
}


async function resolveTemplateId(organizationExists, templateKey) {
  try {
    // Fetch all templates for the given organization/provider
    const response = await getTemplateMessages(organizationExists);
// console.log(response,"response");
// const matchedTemplates = response.data.filter(item => item.template_name === "invoicesale");
// console.log("Matched Templates:", matchedTemplates);


    // Extract list without nested ternary
    let list = [];
    if (Array.isArray(response)) {
      list = response;
    } else if (Array.isArray(response?.data)) {
      list = response.data;
    }

    // Case-insensitive match on template_name
    const wanted = String(templateKey || "").trim().toLowerCase();
    const match = list.find(
      (t) => String(t?.template_name || "").trim().toLowerCase() === wanted
    );

    if (!match?.template_id) {
      throw new Error(`Template not found for key: ${templateKey}`);
    }

    return match.template_id;
  } catch (error) {
    console.error('Error resolving template id:', error?.response?.data || error?.message);
    throw new Error('Failed to resolve template id');
  }
}

function getMonthBounds(d = new Date()) {
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { start, end };
}


async function canSendDefaultWhatsApp(organizationExists, fieldName) {
  try {
    const orgId = String(
      organizationExists?.organizationId ?? organizationExists?._id
    );
    const freeMessageLimit = Number(organizationExists?.freeMessageLimit ?? 0);
    const messageLimit = Number(organizationExists?.messageLimit ?? 0);

    const { start, end } = getMonthBounds();

    
    // Only run toggle check when a valid fieldName is provided
    if (typeof fieldName === "string" && fieldName.trim().length > 0) {
      const projection = { [fieldName]: 1, _id: 0 };
      const whatsappSettings = await Settings.findOne({ organizationId: orgId })
        .select(projection)
        .lean();

      const fieldValue = Boolean(whatsappSettings?.[fieldName]);
      if (!fieldValue) {
        return { ok: false, source: "Disabled" };
      }
    }

    // 2. Run quota checks in parallel
    const [freeUsedThisMonth, paidUsed] = await Promise.all([
      WhatsAppMessageHistory.countDocuments({
        organizationId: orgId,
        type: "Free",
        createdDateTime: { $gte: start, $lt: end },
      }),
      WhatsAppMessageHistory.countDocuments({
        organizationId: orgId,
        type: "Paid",
        // no date filter for paid usage
      }),
    ]);

    console.log("freeUsedThisMonth", freeUsedThisMonth, "paidUsed", paidUsed);
    console.log( "freeMessageLimit", freeMessageLimit, "messageLimit", messageLimit);

    // Free quota first
    if (freeUsedThisMonth < freeMessageLimit) {
      return { ok: true, source: "Free" };
    }

    // Paid quota next
    if (paidUsed < messageLimit) {
      return { ok: true, source: "Paid" };
    }

    // Neither available
    return { ok: false, source: null };
  } catch (err) {
    console.error("Error in canSendDefaultWhatsApp:", err);
    return { ok: false, source: null };
  }
}

module.exports = {
  getTemplateMessages,
  sendTemplateMessage,
  resolveTemplateId,
  canSendDefaultWhatsApp
};