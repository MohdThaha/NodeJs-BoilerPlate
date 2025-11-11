const jwt = require('jsonwebtoken');

async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.sendStatus(403);

  const token = authHeader.split(' ')[1];
  req.token = token;

  let secretKey;

  try {
    secretKey = process.env.JWT_SECRET;
  } catch (err) {
    console.error(`[verifyToken] Failed to fetch JWT secret: ${err.message}`);
    return res.status(500).json({ 
      message: 'Internal server error. Please try again later.', 
      error: err.message 
    });
  }

  jwt.verify(token, secretKey, (err, decoded) => {
    if (err) {
      return res.status(err.name === 'TokenExpiredError' ? 401 : 403).json({
        message: err.name === 'TokenExpiredError' ? 'Token expired' : 'Token invalid'
      });
    }

    const { id, roleId, organizationId, userName, ip: tokenIP, userAgent: tokenUA } = decoded;    

    req.user = { id, organizationId, userName, roleId };
    next();
  });
}

const getClientIP = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = forwarded ? forwarded.split(',')[0] : req.connection.remoteAddress;
  return ip?.replace('::ffff:', '').trim();
};

const getFirstThreeIPBlocks = (ip) => {
  return ip.split('.').slice(0, 3).join('.');
};

module.exports = { verifyToken };