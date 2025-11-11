const express = require("express")
const router = new express.Router()

const controller = require('../controller/controller');

const { verifyToken } = require('../middleware/middleware');

router.post('/add-data', controller.addData);

module.exports = router