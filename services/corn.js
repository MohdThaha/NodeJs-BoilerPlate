const cron = require('node-cron');
const { paymentRequestEmail } = require('../controller/Invoice/salesInvoice');

// This example triggers every day at 8AM
cron.schedule('0 8 * * *', async () => {
    console.log("🕒 Cron job triggered at 8 AM");
    const fakeReq = {};
    const fakeRes = {
      status: (code) => ({ json: (msg) => console.log(`[${code}]`, msg) }),
    };
  
    await paymentRequestEmail(fakeReq, fakeRes);
  });
  
