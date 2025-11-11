require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const server = express();
const router = require("./router/router");

require('./database/connection/connection')

server.use(express.json({ limit: '10mb' })); 
server.use(express.urlencoded({ limit: '10mb', extended: true }));
 
server.use(cors({
    origin: "*",
    methods: "GET, POST, PUT, DELETE, OPTIONS",
    allowedHeaders: "Content-Type, Authorization"
}));
// Handle preflight requests
server.options('*', (req, res) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.sendStatus(200);
});

server.use(helmet()); 

// Disable ETag + disable caching
server.set("etag", false);
server.use((req, res, next) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    next();
});

server.use(router)

const PORT = process.env.PORT || 4000

server.get('/', (req, res) => {
    res.status(200).json(`${process.env.ENVIRONMENT} ${process.env.PROJECT_NAME} SERVER STARTED`);
});

server.listen(PORT, () => {
    console.log(`${process.env.ENVIRONMENT} ${process.env.PROJECT_NAME} SERVER  STARTED AT PORT : ${PORT}`);
});


