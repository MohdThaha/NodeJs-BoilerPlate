const axios = require('axios');


const checkServerHealth = async (url,serverName) => {
  try {
    const response = await axios.get(url);

    if (response.status === 200) {
      console.log(`✅ Server at ${serverName} is healthy. Status: ${response.status}`);
      return {
        healthy: true,
        status: response.status,
        message: `${serverName} server is healthy`,
      };
    } else {
      console.warn(`⚠️ Server at ${url} responded with status: ${response.status}`);
      return {
        healthy: false,
        status: response.status,
        message: `${serverName} server not available`,
      };
    }
  } catch (error) {
    console.error(`❌ Server check failed for ${url}: ${error.message}`);
    return {
      healthy: false,
      status: error.response?.status || 500,
      message: `${serverName} server not available`,
    };
  }
};

module.exports = checkServerHealth;