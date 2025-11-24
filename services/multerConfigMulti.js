const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Ensure uploads folder exists
const ensureDirectoryExistence = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

// Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, "../uploads/");
    ensureDirectoryExistence(uploadPath);
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const safeFilename = Date.now() + "-" + file.originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
    cb(null, safeFilename);
  },
});

// File Filter
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only images and document files (PDF, DOC, DOCX) are allowed!"), false);
  }
};

// Multer instance
const upload = multer({ storage, fileFilter });

// General Middleware to handle single OR multiple file fields
const multerConfig = (req, res, next) => {
  // Define fields you want to accept
  const uploadFields = upload.fields([
    { name: "qrLocation" }, 
    { name: "qrPayment" }, 
    { name: "digitalSignature" }, 

  ]);

  uploadFields(req, res, (err) => {
    if (err) {
      console.error("Multer error:", err);
      return res.status(400).json({ message: err.message || "File upload error." });
    }

    // console.log("\n========= Multer Uploaded Fields =========");
    // console.log("req.body:", req.body);
    // console.log("req.files:", req.files); // Now using req.files for multiple files
    // console.log("===========================================\n");

    // Try parsing JSON strings inside body
    for (const key in req.body) {
      if (typeof req.body[key] === "string") {
        try {
          req.body[key] = JSON.parse(req.body[key]);
        } catch {
          // If not JSON, ignore
        }
      }
    }

    next();
  });
};

module.exports = multerConfig;





// if (req.files && req.files.customerProfile && req.files.customerProfile.length > 0) {
//   const filePath = req.files.customerProfile[0].path;
//   const fileName = path.basename(filePath);
//   const blobName = `${process.env.ENVIRONMENT}/${process.env.PROJECT_NAME}/${organizationId}/${process.env.MODULE_NAME}/CUSTOMER/${fileName}`;

//   const { url } = await addFileBlob(filePath, blobName);
//   cleanedData.customerProfile = url; 
// }
